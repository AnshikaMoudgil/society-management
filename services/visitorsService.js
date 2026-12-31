import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { buildFlatKey } from './membersService';

export const VISITOR_STATUS = {
  PRE_REGISTERED: 'pre_registered',
  AWAITING_ARRIVAL: 'awaiting_arrival',
  PENDING_APPROVAL: 'pending_approval',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CHECKED_IN: 'checked_in',
  CHECKED_OUT: 'checked_out',
  EXPIRED: 'expired',
};

export const VISITOR_STATUS_META = {
  pre_registered: { label: 'Pre-Registered', color: '#6f42c1', bg: '#f3e8ff' },
  awaiting_arrival: { label: 'Awaiting Arrival', color: '#6f42c1', bg: '#f3e8ff' },
  pending_approval: { label: 'Pending Approval', color: '#d97706', bg: '#fef3c7' },
  approved: { label: 'Approved', color: '#15803d', bg: '#dcfce7' },
  rejected: { label: 'Rejected', color: '#b91c1c', bg: '#fee2e2' },
  checked_in: { label: 'Checked In', color: '#1d4ed8', bg: '#dbeafe' },
  checked_out: { label: 'Checked Out', color: '#4b5563', bg: '#e5e7eb' },
  expired: { label: 'Expired', color: '#6b7280', bg: '#f3f4f6' },
};

export function maskIdNumber(idProofType, rawNumber) {
  const cleaned = String(rawNumber || '').trim();
  if (!cleaned) return '';
  if (idProofType === 'aadhar') {
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length <= 4) return digits;
    return `XXXX-XXXX-${digits.slice(-4)}`;
  }
  if (cleaned.length <= 4) return cleaned;
  return `${'X'.repeat(Math.max(0, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

function getUserDisplayName(user, fallback = 'System') {
  if (!user) return fallback;
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return full || user.userName || user.name || user.email || fallback;
}

async function createNotification(payload) {
  try {
    await addDoc(collection(db, 'visitorNotifications'), {
      ...payload,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error creating visitor notification:', error);
  }
}

export const visitorsService = {
  /**
   * Resolve destination flat details, resident contacts (up to 2), and registered resident UIDs.
   */
  async getFlatDestinationDetails(tower, flatNumber) {
    try {
      const flatKey = buildFlatKey(tower, flatNumber);
      if (!flatKey) {
        return { success: false, error: 'Tower and flat number are required' };
      }

      const { membersService } = await import('./membersService');
      const membersResult = await membersService.getActiveMembers();
      if (!membersResult.success) {
        return { success: false, error: 'Could not verify flat information' };
      }

      const matchingMembers = membersResult.data.filter(
        (m) => buildFlatKey(m.tower, m.flatNumber) === flatKey
      );

      if (matchingMembers.length === 0) {
        return { success: false, error: 'Selected flat is not registered or is inactive' };
      }

      const primaryMember = matchingMembers[0];
      const phonesSet = new Set();
      matchingMembers.forEach((m) => {
        if (m.phone) phonesSet.add(String(m.phone).trim());
        if (m.secondaryPhone) phonesSet.add(String(m.secondaryPhone).trim());
      });

      let residentAccountIds = [];
      try {
        const contactSnap = await getDoc(doc(db, 'residentContacts', flatKey));
        if (contactSnap.exists()) {
          const contactData = contactSnap.data();
          (contactData.contactPhones || []).forEach((p) => phonesSet.add(String(p).trim()));
          residentAccountIds = Array.isArray(contactData.residentAccountIds)
            ? contactData.residentAccountIds
            : [];
        }
      } catch (_contactErr) {
        // Non-fatal if residentContacts does not exist yet
      }

      // Also discover any secondary resident user accounts linked to this flatKey or tower+flatNumber
      try {
        const uidSet = new Set(residentAccountIds);
        const byFlatKeySnap = await getDocs(
          query(
            collection(db, 'users'),
            where('userType', '==', 'secondary'),
            where('flatKey', '==', flatKey)
          )
        );
        byFlatKeySnap.forEach((uDoc) => {
          uidSet.add(uDoc.id);
          const uData = uDoc.data();
          if (uData.phone) phonesSet.add(String(uData.phone).trim());
        });

        const byTowerFlatSnap = await getDocs(
          query(
            collection(db, 'users'),
            where('userType', '==', 'secondary'),
            where('tower', '==', primaryMember.tower),
            where('flatNumber', '==', primaryMember.flatNumber)
          )
        );
        byTowerFlatSnap.forEach((uDoc) => {
          uidSet.add(uDoc.id);
          const uData = uDoc.data();
          if (uData.phone) phonesSet.add(String(uData.phone).trim());
        });

        residentAccountIds = Array.from(uidSet);
      } catch (_usersErr) {
        // Non-fatal if rules restrict users query
      }

      return {
        success: true,
        data: {
          flatKey,
          tower: primaryMember.tower,
          flatNumber: primaryMember.flatNumber,
          ownerName: primaryMember.name,
          contactPhones: Array.from(phonesSet).slice(0, 2),
          residentAccountIds,
        },
      };
    } catch (error) {
      console.error('Error getting flat destination details:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Register a walk-in visitor by Admin/Security.
   * Requires resident approval before check-in is allowed.
   */
  async addVisitor(visitorData) {
    try {
      const flatKey = buildFlatKey(visitorData.tower, visitorData.flatNumber);
      if (!flatKey) {
        return { success: false, error: 'Valid destination tower and flat number are required' };
      }

      const destResult = await this.getFlatDestinationDetails(visitorData.tower, visitorData.flatNumber);
      if (!destResult.success) {
        return { success: false, error: destResult.error };
      }

      const maskedId = maskIdNumber(visitorData.idProofType, visitorData.idProofNumber);
      const hasIdDoc = Boolean(visitorData.idProofFrontPath || visitorData.idProofBackPath);
      const hasPhoto = Boolean(visitorData.visitorPhotoPath);

      const visitorRef = doc(collection(db, 'visitors'));
      const visitorId = visitorRef.id;

      const visitorWithTimestamp = {
        ...visitorData,
        id: visitorId,
        flatKey,
        ownerName: destResult.data.ownerName || visitorData.ownerName || '',
        ownerPhone: destResult.data.contactPhones[0] || visitorData.ownerPhone || '',
        residentPhones: destResult.data.contactPhones,
        residentAccountIds: destResult.data.residentAccountIds,
        idProofNumber: maskedId,
        registrationSource: 'security_walkin',
        status: VISITOR_STATUS.PENDING_APPROVAL,
        approvalStatus: 'pending',
        idVerificationStatus: hasIdDoc || maskedId ? 'verified' : 'pending',
        hasVisitorPhoto: hasPhoto,
        actualArrivalTime: serverTimestamp(),
        lastApprovalRequestedAt: serverTimestamp(),
        checkInTime: null,
        checkOutTime: null,
        approvedByUid: null,
        approvedByName: null,
        approvalTimestamp: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(visitorRef, visitorWithTimestamp);

      await setDoc(doc(db, 'visitorApprovals', visitorId), {
        visitorId,
        flatKey,
        tower: destResult.data.tower,
        flatNumber: destResult.data.flatNumber,
        residentAccountIds: destResult.data.residentAccountIds,
        residentPhones: destResult.data.contactPhones,
        status: 'pending',
        requestedByUid: visitorData.addedById || null,
        requestedByName: visitorData.addedBy || 'Security',
        requestedAt: serverTimestamp(),
        decidedByUid: null,
        decidedByName: null,
        decidedAt: null,
      });

      await this.logVisitorActivity(visitorId, 'approval_requested', {
        ...visitorWithTimestamp,
        idProofNumber: maskedId,
      });

      await createNotification({
        targetType: 'resident',
        flatKey,
        targetUids: destResult.data.residentAccountIds,
        visitorId,
        visitorName: visitorData.name,
        visitorPhone: visitorData.phone,
        purpose: visitorData.purpose,
        tower: destResult.data.tower,
        flatNumber: destResult.data.flatNumber,
        registrationSource: 'security_walkin',
        type: 'approval_request',
        title: 'Visitor Approval Required',
        message: `${visitorData.name} is at the gate for ${destResult.data.tower}-${destResult.data.flatNumber} (${visitorData.purpose}).`,
      });

      return { success: true, id: visitorId };
    } catch (error) {
      console.error('Error adding visitor:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Pre-register a visitor in advance (no photo or ID required upfront).
   */
  async preRegisterVisitor(formData, currentUser) {
    try {
      const tower = formData.tower || currentUser?.tower;
      const flatNumber = formData.flatNumber || currentUser?.flatNumber;
      const flatKey = buildFlatKey(tower, flatNumber);
      if (!flatKey || !currentUser?.uid) {
        return { success: false, error: 'A registered destination tower and flat are required' };
      }

      const destResult = await this.getFlatDestinationDetails(tower, flatNumber);
      if (!destResult.success) {
        return { success: false, error: destResult.error };
      }

      const residentName = getUserDisplayName(currentUser, destResult.data.ownerName || 'Resident');
      const visitorRef = doc(collection(db, 'visitors'));
      const visitorId = visitorRef.id;

      const record = {
        id: visitorId,
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        purpose: formData.purpose.trim(),
        vehicleNumber: (formData.vehicleNumber || '').trim(),
        numberOfVisitors: String(formData.numberOfVisitors || '1'),
        notes: (formData.notes || '').trim(),
        expectedArrivalDate: formData.expectedArrivalDate.trim(),
        expectedArrivalTime: formData.expectedArrivalTime.trim(),
        tower: destResult.data.tower,
        flatNumber: destResult.data.flatNumber,
        flatKey,
        ownerName: destResult.data.ownerName || residentName,
        ownerPhone: destResult.data.contactPhones[0] || currentUser.phone || '',
        residentPhones: destResult.data.contactPhones,
        residentAccountIds: Array.from(new Set([...(destResult.data.residentAccountIds || []), currentUser.uid])),
        registeredByUid: currentUser.uid,
        registeredByName: residentName,
        registrationSource: 'resident_preregistration',
        status: VISITOR_STATUS.PRE_REGISTERED,
        approvalStatus: 'awaiting_arrival',
        idVerificationStatus: 'pending',
        hasVisitorPhoto: false,
        visitorPhotoPath: null,
        idProofType: formData.idProofType || null,
        idProofNumber: '',
        idProofFrontPath: null,
        idProofBackPath: null,
        actualArrivalTime: null,
        checkInTime: null,
        checkOutTime: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(visitorRef, record);
      await this.logVisitorActivity(visitorId, 'pre_registered', record);

      await createNotification({
        targetType: 'security_admin',
        flatKey,
        visitorId,
        visitorName: record.name,
        visitorPhone: record.phone,
        purpose: record.purpose,
        tower: destResult.data.tower,
        flatNumber: destResult.data.flatNumber,
        registrationSource: 'resident_preregistration',
        type: 'pre_registered',
        title: 'New Pre-Registered Visitor',
        message: `${residentName} (${destResult.data.tower}-${destResult.data.flatNumber}) pre-registered ${record.name}.`,
      });

      return { success: true, id: visitorId };
    } catch (error) {
      console.error('Error pre-registering visitor:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Security processes arrival of an existing pre-registered visitor:
   * updates the existing visitor record (never duplicates) and requests resident approval.
   */
  async markPreRegisteredArrival(visitorId, arrivalData, securityUser) {
    try {
      const visitorRef = doc(db, 'visitors', visitorId);
      const snap = await getDoc(visitorRef);
      if (!snap.exists()) {
        return { success: false, error: 'Pre-registered visitor record not found' };
      }

      const existing = snap.data();
      if (
        existing.status !== VISITOR_STATUS.PRE_REGISTERED &&
        existing.status !== VISITOR_STATUS.AWAITING_ARRIVAL
      ) {
        return { success: false, error: 'This visitor arrival has already been processed' };
      }

      const destResult = await this.getFlatDestinationDetails(existing.tower, existing.flatNumber);
      const residentAccountIds = destResult.success
        ? Array.from(new Set([...(existing.residentAccountIds || []), ...destResult.data.residentAccountIds]))
        : existing.residentAccountIds || [];
      const residentPhones = destResult.success
        ? destResult.data.contactPhones
        : existing.residentPhones || [];

      const maskedId = maskIdNumber(arrivalData.idProofType, arrivalData.idProofNumber);
      const securityName = getUserDisplayName(securityUser, 'Security');

      await updateDoc(visitorRef, {
        visitorPhotoPath: arrivalData.visitorPhotoPath || null,
        hasVisitorPhoto: Boolean(arrivalData.visitorPhotoPath),
        idProofType: arrivalData.idProofType || existing.idProofType || null,
        idProofNumber: maskedId,
        idProofFrontPath: arrivalData.idProofFrontPath || null,
        idProofBackPath: arrivalData.idProofBackPath || null,
        idVerificationStatus:
          arrivalData.idProofFrontPath || maskedId ? 'verified' : 'pending',
        residentAccountIds,
        residentPhones,
        status: VISITOR_STATUS.PENDING_APPROVAL,
        approvalStatus: 'pending',
        actualArrivalTime: serverTimestamp(),
        lastApprovalRequestedAt: serverTimestamp(),
        processedArrivalByUid: securityUser?.uid || null,
        processedArrivalByName: securityName,
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'visitorApprovals', visitorId), {
        visitorId,
        flatKey: existing.flatKey,
        tower: existing.tower,
        flatNumber: existing.flatNumber,
        residentAccountIds,
        residentPhones,
        status: 'pending',
        requestedByUid: securityUser?.uid || null,
        requestedByName: securityName,
        requestedAt: serverTimestamp(),
        decidedByUid: null,
        decidedByName: null,
        decidedAt: null,
      });

      await this.logVisitorActivity(visitorId, 'arrival_verified_approval_requested', {
        ...existing,
        idProofNumber: maskedId,
        processedBy: securityName,
      });

      await createNotification({
        targetType: 'resident',
        flatKey: existing.flatKey,
        targetUids: residentAccountIds,
        visitorId,
        visitorName: existing.name,
        visitorPhone: existing.phone,
        purpose: existing.purpose,
        tower: existing.tower,
        flatNumber: existing.flatNumber,
        registrationSource: existing.registrationSource,
        type: 'approval_request',
        title: 'Pre-Registered Visitor Arrived',
        message: `${existing.name} has arrived at the gate for ${existing.tower}-${existing.flatNumber}. Please approve or reject entry.`,
      });

      return { success: true };
    } catch (error) {
      console.error('Error processing pre-registered arrival:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Atomic resident approval or rejection using Firestore transaction.
   * Only the Secondary (Resident) account for the destination flat can decide.
   * Gatekeeper cannot approve on behalf of residents.
   */
  async respondToVisitorApproval(visitorId, decision, actingUser) {
    if (!['approved', 'rejected'].includes(decision)) {
      return { success: false, error: 'Invalid approval decision' };
    }

    if (!actingUser?.uid || actingUser?.userType !== 'secondary') {
      return {
        success: false,
        error: 'Only an authorized Resident (Secondary) for the destination flat can approve or reject entry',
      };
    }

    const actorFlatKey = actingUser?.flatKey || buildFlatKey(actingUser?.tower, actingUser?.flatNumber);
    if (!actorFlatKey) {
      return { success: false, error: 'Your resident profile is missing Tower/Flat details' };
    }

    const actorName = getUserDisplayName(actingUser, 'Resident');
    const visitorRef = doc(db, 'visitors', visitorId);
    const approvalRef = doc(db, 'visitorApprovals', visitorId);

    try {
      let visitorSnapshotData = null;

      await runTransaction(db, async (transaction) => {
        const visitorSnap = await transaction.get(visitorRef);
        if (!visitorSnap.exists()) {
          throw new Error('Visitor record not found');
        }

        const data = visitorSnap.data();
        if (data.flatKey !== actorFlatKey) {
          throw new Error('You are not authorized to respond to requests for another flat');
        }

        if (data.approvalStatus !== 'pending' || data.status !== VISITOR_STATUS.PENDING_APPROVAL) {
          throw new Error(`This request has already been ${data.approvalStatus || 'processed'}`);
        }

        visitorSnapshotData = data;
        const nextStatus =
          decision === 'approved' ? VISITOR_STATUS.APPROVED : VISITOR_STATUS.REJECTED;

        transaction.update(visitorRef, {
          status: nextStatus,
          approvalStatus: decision,
          approvedByUid: actingUser.uid,
          approvedByName: actorName,
          approvalTimestamp: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        transaction.set(
          approvalRef,
          {
            visitorId,
            flatKey: data.flatKey,
            status: decision,
            decidedByUid: actingUser.uid,
            decidedByName: actorName,
            decidedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });

      await this.logVisitorActivity(
        visitorId,
        decision === 'approved' ? 'resident_approved' : 'resident_rejected',
        {
          ...visitorSnapshotData,
          decidedByUid: actingUser.uid,
          decidedByName: actorName,
        }
      );

      await createNotification({
        targetType: 'security_admin',
        flatKey: visitorSnapshotData.flatKey,
        visitorId,
        visitorName: visitorSnapshotData.name,
        visitorPhone: visitorSnapshotData.phone,
        tower: visitorSnapshotData.tower,
        flatNumber: visitorSnapshotData.flatNumber,
        type: decision === 'approved' ? 'visitor_approved' : 'visitor_rejected',
        title: decision === 'approved' ? 'Visitor Entry Approved' : 'Visitor Entry Rejected',
        message: `${actorName} (${visitorSnapshotData.tower}-${visitorSnapshotData.flatNumber}) ${decision} entry for ${visitorSnapshotData.name}.`,
      });

      return { success: true };
    } catch (error) {
      console.error('Error responding to visitor approval:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Resend approval notification while request is still pending.
   * Never allowed after rejection.
   */
  async resendApprovalRequest(visitorId, securityUser) {
    try {
      const visitorRef = doc(db, 'visitors', visitorId);
      const snap = await getDoc(visitorRef);
      if (!snap.exists()) {
        return { success: false, error: 'Visitor not found' };
      }

      const data = snap.data();
      if (data.approvalStatus !== 'pending' || data.status !== VISITOR_STATUS.PENDING_APPROVAL) {
        return {
          success: false,
          error: 'Approval request can only be resent while status is Pending Approval',
        };
      }

      await updateDoc(visitorRef, {
        lastApprovalRequestedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await this.logVisitorActivity(visitorId, 'approval_resent', {
        ...data,
        resentBy: getUserDisplayName(securityUser, 'Security'),
      });

      await createNotification({
        targetType: 'resident',
        flatKey: data.flatKey,
        targetUids: data.residentAccountIds || [],
        visitorId,
        visitorName: data.name,
        visitorPhone: data.phone,
        purpose: data.purpose,
        tower: data.tower,
        flatNumber: data.flatNumber,
        type: 'approval_request',
        title: 'Reminder: Visitor Waiting at Gate',
        message: `${data.name} is waiting at the gate for ${data.tower}-${data.flatNumber}. Please approve or reject entry.`,
      });

      return { success: true };
    } catch (error) {
      console.error('Error resending approval request:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Check in an APPROVED visitor atomically.
   * Blocks pending, rejected, or already checked-in visitors.
   */
  async checkInVisitor(visitorId, securityUser) {
    const visitorRef = doc(db, 'visitors', visitorId);
    const securityName = getUserDisplayName(securityUser, 'Security');

    try {
      let visitorData = null;

      await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(visitorRef);
        if (!snap.exists()) {
          throw new Error('Visitor not found');
        }

        const data = snap.data();
        if (data.status === VISITOR_STATUS.CHECKED_IN) {
          throw new Error('Visitor is already checked in');
        }
        if (data.status === VISITOR_STATUS.REJECTED || data.approvalStatus === 'rejected') {
          throw new Error('Cannot check in a visitor whose entry was rejected by the resident');
        }
        if (data.status !== VISITOR_STATUS.APPROVED || data.approvalStatus !== 'approved') {
          throw new Error('Resident approval is required before checking in');
        }

        visitorData = data;
        transaction.update(visitorRef, {
          status: VISITOR_STATUS.CHECKED_IN,
          checkInTime: serverTimestamp(),
          checkInBy: securityName,
          securityStaffId: securityUser?.uid || null,
          updatedAt: serverTimestamp(),
        });
      });

      await this.logVisitorActivity(visitorId, 'check_in', {
        ...visitorData,
        checkInBy: securityName,
      });

      await createNotification({
        targetType: 'resident',
        flatKey: visitorData.flatKey,
        targetUids: visitorData.residentAccountIds || [],
        visitorId,
        visitorName: visitorData.name,
        tower: visitorData.tower,
        flatNumber: visitorData.flatNumber,
        type: 'visitor_checked_in',
        title: 'Visitor Checked In',
        message: `${visitorData.name} has entered the society for ${visitorData.tower}-${visitorData.flatNumber}.`,
      });

      return { success: true };
    } catch (error) {
      console.error('Error checking in visitor:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Check out a currently checked-in visitor atomically.
   * Preserves original registration and approval details.
   */
  async checkOutVisitor(visitorId, checkOutData) {
    const visitorRef = doc(db, 'visitors', visitorId);
    const checkOutBy = checkOutData?.checkOutBy || 'Security';

    try {
      let visitorData = null;

      await runTransaction(db, async (transaction) => {
        const visitorDoc = await transaction.get(visitorRef);
        if (!visitorDoc.exists()) {
          throw new Error('Visitor not found');
        }

        const data = visitorDoc.data();
        if (data.status !== VISITOR_STATUS.CHECKED_IN) {
          throw new Error('Only currently checked-in visitors can be checked out');
        }

        visitorData = data;
        transaction.update(visitorRef, {
          status: VISITOR_STATUS.CHECKED_OUT,
          checkOutTime: serverTimestamp(),
          checkOutBy,
          checkoutSecurityStaffId: checkOutData?.securityStaffId || null,
          updatedAt: serverTimestamp(),
        });
      });

      await this.logVisitorActivity(visitorId, 'check_out', {
        ...visitorData,
        checkOutBy,
      });

      await createNotification({
        targetType: 'resident',
        flatKey: visitorData.flatKey,
        targetUids: visitorData.residentAccountIds || [],
        visitorId,
        visitorName: visitorData.name,
        tower: visitorData.tower,
        flatNumber: visitorData.flatNumber,
        type: 'visitor_checked_out',
        title: 'Visitor Checked Out',
        message: `${visitorData.name} has exited the society.`,
      });

      return { success: true };
    } catch (error) {
      console.error('Error checking out visitor:', error);
      return { success: false, error: error.message };
    }
  },

  // Real-time subscription for Admin/Security dashboard
  subscribeToVisitors(onUpdate, onError) {
    const q = query(collection(db, 'visitors'), orderBy('createdAt', 'desc'), limit(200));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = [];
        snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
        onUpdate(list);
      },
      (error) => {
        console.error('Error subscribing to visitors:', error);
        if (onError) onError(error);
      }
    );
  },

  // Real-time subscription scoped to a single flat for Resident dashboard
  subscribeToFlatVisitors(flatKey, onUpdate, onError) {
    if (!flatKey) {
      onUpdate([]);
      return () => {};
    }

    const q = query(
      collection(db, 'visitors'),
      where('flatKey', '==', flatKey),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const list = [];
        snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
        onUpdate(list);
      },
      (error) => {
        console.error('Error subscribing to flat visitors:', error);
        if (onError) onError(error);
      }
    );
  },

  // Real-time in-app notifications subscription
  subscribeToNotifications({ targetType, flatKey }, onUpdate, onError) {
    let q;
    if (targetType === 'resident' && flatKey) {
      q = query(
        collection(db, 'visitorNotifications'),
        where('targetType', '==', 'resident'),
        where('flatKey', '==', flatKey),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
    } else {
      q = query(
        collection(db, 'visitorNotifications'),
        where('targetType', '==', 'security_admin'),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
    }

    return onSnapshot(
      q,
      (snapshot) => {
        const items = [];
        snapshot.forEach((d) => items.push({ id: d.id, ...d.data() }));
        onUpdate(items);
      },
      (error) => {
        console.error('Error subscribing to notifications:', error);
        if (onError) onError(error);
      }
    );
  },

  async markNotificationRead(notificationId) {
    try {
      await updateDoc(doc(db, 'visitorNotifications', notificationId), { read: true });
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // Get all visitors
  async getAllVisitors() {
    try {
      const q = query(collection(db, 'visitors'), orderBy('createdAt', 'desc'));
      const querySnapshot = await getDocs(q);
      const visitors = [];
      querySnapshot.forEach((d) => {
        visitors.push({ id: d.id, ...d.data() });
      });
      return { success: true, data: visitors };
    } catch (error) {
      console.error('Error getting all visitors:', error);
      return { success: false, error: error.message };
    }
  },

  // Get checked-in visitors
  async getCheckedInVisitors() {
    try {
      const q = query(
        collection(db, 'visitors'),
        where('status', '==', 'checked_in'),
        orderBy('checkInTime', 'desc')
      );
      const querySnapshot = await getDocs(q);
      const visitors = [];
      querySnapshot.forEach((d) => {
        visitors.push({ id: d.id, ...d.data() });
      });
      return { success: true, data: visitors };
    } catch (error) {
      console.error('Error getting checked-in visitors:', error);
      return { success: false, error: error.message };
    }
  },

  // Get visitors history
  async getVisitorsHistory() {
    try {
      const q = query(collection(db, 'visitors'), orderBy('createdAt', 'desc'), limit(100));
      const querySnapshot = await getDocs(q);
      const visitors = [];
      querySnapshot.forEach((d) => {
        visitors.push({ id: d.id, ...d.data() });
      });
      return { success: true, data: visitors };
    } catch (error) {
      console.error('Error getting visitors history:', error);
      return { success: false, error: error.message };
    }
  },

  // Search visitors
  async searchVisitors(searchTerm) {
    try {
      const allVisitorsResult = await this.getAllVisitors();
      if (!allVisitorsResult.success) return allVisitorsResult;

      const q = searchTerm.toLowerCase();
      const filteredVisitors = allVisitorsResult.data.filter(
        (visitor) =>
          visitor.name?.toLowerCase().includes(q) ||
          visitor.phone?.includes(searchTerm) ||
          visitor.flatNumber?.toLowerCase().includes(q) ||
          visitor.tower?.toLowerCase().includes(q) ||
          visitor.purpose?.toLowerCase().includes(q)
      );

      return { success: true, data: filteredVisitors };
    } catch (error) {
      console.error('Error searching visitors:', error);
      return { success: false, error: error.message };
    }
  },

  // Get visitor by ID
  async getVisitorById(visitorId) {
    try {
      const visitorSnap = await getDoc(doc(db, 'visitors', visitorId));
      if (visitorSnap.exists()) {
        return { success: true, data: { id: visitorSnap.id, ...visitorSnap.data() } };
      }
      return { success: false, error: 'Visitor not found' };
    } catch (error) {
      console.error('Error getting visitor by ID:', error);
      return { success: false, error: error.message };
    }
  },

  // Get flats by tower for selection
  async getFlatsByTower(tower) {
    try {
      const { membersService } = await import('./membersService');
      const membersResult = await membersService.getAllMembers();
      if (!membersResult.success) {
        return { success: false, error: 'Could not fetch member data' };
      }

      const flats = membersResult.data
        .filter((member) => member.tower?.toLowerCase() === tower.toLowerCase())
        .map((member) => ({
          flatKey: buildFlatKey(member.tower, member.flatNumber),
          flatNumber: member.flatNumber,
          tower: member.tower,
          ownerName: member.name,
          phone: member.phone,
          secondaryPhone: member.secondaryPhone || '',
          status: member.status,
        }));

      return { success: true, data: flats };
    } catch (error) {
      console.error('Error getting flats by tower:', error);
      return { success: false, error: error.message };
    }
  },

  // Get all towers
  async getAllTowers() {
    try {
      const { membersService } = await import('./membersService');
      const membersResult = await membersService.getAllMembers();
      if (!membersResult.success) {
        return { success: false, error: 'Could not fetch member data' };
      }
      const towers = [...new Set(membersResult.data.map((m) => m.tower).filter(Boolean))];
      return { success: true, data: towers.sort() };
    } catch (error) {
      console.error('Error getting all towers:', error);
      return { success: false, error: error.message };
    }
  },

  // Get all flats for selection
  async getAllFlats() {
    try {
      const { membersService } = await import('./membersService');
      const membersResult = await membersService.getAllMembers();
      if (!membersResult.success) {
        return { success: false, error: 'Could not fetch member data' };
      }

      const flats = membersResult.data
        .map((member) => ({
          flatKey: buildFlatKey(member.tower, member.flatNumber),
          flatNumber: member.flatNumber,
          tower: member.tower,
          ownerName: member.name,
          phone: member.phone,
          secondaryPhone: member.secondaryPhone || '',
          status: member.status,
        }))
        .sort((a, b) => {
          if (a.tower !== b.tower) return String(a.tower).localeCompare(String(b.tower));
          return String(a.flatNumber).localeCompare(String(b.flatNumber));
        });

      return { success: true, data: flats };
    } catch (error) {
      console.error('Error getting all flats:', error);
      return { success: false, error: error.message };
    }
  },

  // Log visitor activity
  async logVisitorActivity(visitorId, activityType, data) {
    try {
      const activityData = {
        visitorId,
        activityType,
        timestamp: serverTimestamp(),
        data,
        createdAt: serverTimestamp(),
      };
      await addDoc(collection(db, 'visitorActivities'), activityData);
      return { success: true };
    } catch (error) {
      console.error('Error logging visitor activity:', error);
      return { success: false, error: error.message };
    }
  },

  // Get visitor activities/logs
  async getVisitorLogs(visitorId = null) {
    try {
      const q = visitorId
        ? query(
            collection(db, 'visitorActivities'),
            where('visitorId', '==', visitorId),
            orderBy('timestamp', 'desc')
          )
        : query(
            collection(db, 'visitorActivities'),
            orderBy('timestamp', 'desc'),
            limit(100)
          );

      const querySnapshot = await getDocs(q);
      const activities = [];
      querySnapshot.forEach((d) => {
        activities.push({ id: d.id, ...d.data() });
      });

      return { success: true, data: activities };
    } catch (error) {
      console.error('Error getting visitor logs:', error);
      return { success: false, error: error.message };
    }
  },

  // Get visitor statistics
  async getVisitorStats() {
    try {
      const [allVisitors, checkedInVisitors] = await Promise.all([
        this.getAllVisitors(),
        this.getCheckedInVisitors(),
      ]);

      const stats = {
        totalVisitors: allVisitors.success ? allVisitors.data.length : 0,
        currentlyCheckedIn: checkedInVisitors.success ? checkedInVisitors.data.length : 0,
        todayVisitors: 0,
        thisWeekVisitors: 0,
      };

      if (allVisitors.success) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        oneWeekAgo.setHours(0, 0, 0, 0);

        stats.todayVisitors = allVisitors.data.filter((visitor) => {
          const ts = visitor.checkInTime || visitor.createdAt;
          if (!ts?.seconds) return false;
          return new Date(ts.seconds * 1000) >= today;
        }).length;

        stats.thisWeekVisitors = allVisitors.data.filter((visitor) => {
          const ts = visitor.checkInTime || visitor.createdAt;
          if (!ts?.seconds) return false;
          return new Date(ts.seconds * 1000) >= oneWeekAgo;
        }).length;
      }

      return { success: true, data: stats };
    } catch (error) {
      console.error('Error getting visitor stats:', error);
      return { success: false, error: error.message };
    }
  },
};
