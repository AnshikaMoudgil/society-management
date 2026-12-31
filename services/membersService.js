import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

const BACKEND_URL =
  process.env.EXPO_PUBLIC_CLOUDINARY_BACKEND_URL ||
  process.env.EXPO_PUBLIC_RENDER_BACKEND_URL ||
  '';

export function buildFlatKey(tower, flatNumber) {
  const t = String(tower || '').trim().toUpperCase();
  const f = String(flatNumber || '').trim().toUpperCase();
  if (!t || !f) return '';
  return `${t}__${f}`;
}

async function syncResidentContact(memberData) {
  const flatKey = buildFlatKey(memberData?.tower, memberData?.flatNumber);
  if (!flatKey) return;

  const phones = [memberData?.phone, memberData?.secondaryPhone]
    .map((p) => String(p || '').trim())
    .filter(Boolean);

  try {
    const contactRef = doc(db, 'residentContacts', flatKey);
    const existing = await getDoc(contactRef);
    const existingData = existing.exists() ? existing.data() : {};

    const mergedPhones = Array.from(
      new Set([...(existingData.contactPhones || []), ...phones])
    ).slice(0, 2);

    await setDoc(
      contactRef,
      {
        flatKey,
        tower: String(memberData.tower || '').trim(),
        flatNumber: String(memberData.flatNumber || '').trim(),
        residentName: existingData.residentName || memberData.name || '',
        contactPhones: mergedPhones,
        residentAccountIds: existingData.residentAccountIds || [],
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    const flatRef = doc(db, 'flats', flatKey);
    const flatSnap = await getDoc(flatRef);
    const flatExisting = flatSnap.exists() ? flatSnap.data() : {};
    const memberIds = Array.from(
      new Set([...(flatExisting.memberIds || []), ...(memberData.id ? [memberData.id] : [])])
    );
    const residentUids = Array.from(
      new Set([...(flatExisting.residentUids || []), ...(memberData.residentUid ? [memberData.residentUid] : [])])
    );

    await setDoc(
      flatRef,
      {
        id: flatKey,
        flatKey,
        tower: String(memberData.tower || '').trim(),
        flatNumber: String(memberData.flatNumber || '').trim(),
        occupancyStatus:
          memberIds.length > 0 || residentUids.length > 0
            ? 'occupied'
            : flatExisting.occupancyStatus || 'vacant',
        memberIds,
        residentUids,
        ownerName: flatExisting.ownerName || memberData.name || '',
        contactPhones: mergedPhones,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    console.error('Error syncing resident contact / flat:', error);
  }
}

export const membersService = {
  // Add a new member
  async addMember(memberData) {
    try {
      const flatKey = buildFlatKey(memberData.tower, memberData.flatNumber);
      const memberWithTimestamp = {
        ...memberData,
        flatKey,
        flatId: flatKey,
        residentUid: memberData.residentUid || null,
        linkStatus: memberData.residentUid ? 'linked' : 'pending',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      
      const docRef = await addDoc(collection(db, 'members'), memberWithTimestamp);
      await syncResidentContact({ id: docRef.id, ...memberWithTimestamp });

      // Attempt automatic account linking if backend is running
      let linkResult = null;
      if (BACKEND_URL && memberData.email) {
        linkResult = await this.linkMemberToAccount(docRef.id, memberData.email);
      }

      return { success: true, id: docRef.id, linkResult };
    } catch (error) {
      console.error('Error adding member:', error);
      return { success: false, error: error.message };
    }
  },

  // Get all members
  async getAllMembers() {
    try {
      const q = query(collection(db, 'members'), orderBy('createdAt', 'desc'));
      const querySnapshot = await getDocs(q);
      const members = [];
      
      querySnapshot.forEach((doc) => {
        members.push({ id: doc.id, ...doc.data() });
      });
      
      return { success: true, data: members };
    } catch (error) {
      console.error('Error getting members:', error);
      return { success: false, error: error.message };
    }
  },

  // Get active members
  async getActiveMembers() {
    try {
      const q = query(
        collection(db, 'members'), 
        where('status', '==', 'active'),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      const members = [];
      
      querySnapshot.forEach((doc) => {
        members.push({ id: doc.id, ...doc.data() });
      });
      
      return { success: true, data: members };
    } catch (error) {
      console.error('Error getting active members:', error);
      return { success: false, error: error.message };
    }
  },

  // Get inactive members
  async getInactiveMembers() {
    try {
      const q = query(
        collection(db, 'members'), 
        where('status', '==', 'inactive'),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      const members = [];
      
      querySnapshot.forEach((doc) => {
        members.push({ id: doc.id, ...doc.data() });
      });
      
      return { success: true, data: members };
    } catch (error) {
      console.error('Error getting inactive members:', error);
      return { success: false, error: error.message };
    }
  },

  // Update member
  async updateMember(memberId, updates) {
    try {
      // First get the current member data for history
      const memberRef = doc(db, 'members', memberId);
      const memberDoc = await getDoc(memberRef);
      
      if (memberDoc.exists()) {
        const currentData = memberDoc.data();
        
        // Save to history
        await this.addToHistory(memberId, currentData, updates);
      }
      
      // Update the member
      const flatKey = buildFlatKey(updates.tower, updates.flatNumber);
      const updatedData = {
        ...updates,
        ...(flatKey ? { flatKey, flatId: flatKey } : {}),
        updatedAt: serverTimestamp()
      };
      
      await updateDoc(memberRef, updatedData);
      if (flatKey) {
        await syncResidentContact({ id: memberId, ...updatedData });
      }
      return { success: true };
    } catch (error) {
      console.error('Error updating member:', error);
      return { success: false, error: error.message };
    }
  },

  // Add to members history
  async addToHistory(memberId, previousData, newData) {
    try {
      const historyData = {
        memberId,
        previousData,
        newData,
        editedAt: serverTimestamp(),
        action: 'update'
      };
      
      await addDoc(collection(db, 'membersHistory'), historyData);
      return { success: true };
    } catch (error) {
      console.error('Error adding to history:', error);
      return { success: false, error: error.message };
    }
  },

  // Get member history
  async getMemberHistory(memberId = null) {
    try {
      let q;
      if (memberId) {
        q = query(
          collection(db, 'membersHistory'),
          where('memberId', '==', memberId),
          orderBy('editedAt', 'desc')
        );
      } else {
        q = query(collection(db, 'membersHistory'), orderBy('editedAt', 'desc'));
      }
      
      const querySnapshot = await getDocs(q);
      const history = [];
      
      querySnapshot.forEach((doc) => {
        history.push({ id: doc.id, ...doc.data() });
      });
      
      return { success: true, data: history };
    } catch (error) {
      console.error('Error getting member history:', error);
      return { success: false, error: error.message };
    }
  },

  // Subscribe to centralized flats collection
  subscribeToFlats(onUpdate, onError) {
    const q = query(collection(db, 'flats'), orderBy('flatKey', 'asc'));
    return onSnapshot(
      q,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        onUpdate(list);
      },
      (err) => {
        console.error('Error subscribing to flats:', err);
        onError?.(err);
      }
    );
  },

  // Create or update a flat record (prevents duplicate tower+flat records)
  async createOrUpdateFlat({ tower, flatNumber, occupancyStatus = 'vacant', ownerName = '' }) {
    const flatKey = buildFlatKey(tower, flatNumber);
    if (!flatKey) return { success: false, error: 'Tower and flat number are required' };

    try {
      const flatRef = doc(db, 'flats', flatKey);
      const snap = await getDoc(flatRef);
      const existing = snap.exists() ? snap.data() : {};

      await setDoc(
        flatRef,
        {
          id: flatKey,
          flatKey,
          tower: String(tower).trim(),
          flatNumber: String(flatNumber).trim(),
          occupancyStatus: existing.memberIds?.length > 0 ? 'occupied' : occupancyStatus,
          memberIds: existing.memberIds || [],
          residentUids: existing.residentUids || [],
          ownerName: ownerName || existing.ownerName || '',
          contactPhones: existing.contactPhones || [],
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return { success: true, id: flatKey };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // Link member record to existing Firebase Auth account via trusted backend
  async linkMemberToAccount(memberId, email = '') {
    if (!BACKEND_URL) {
      return {
        success: false,
        error: 'Backend URL (EXPO_PUBLIC_CLOUDINARY_BACKEND_URL) is required for Firebase Auth account lookup.',
      };
    }

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return { success: false, error: 'Authentication required' };
      const idToken = await currentUser.getIdToken();

      const res = await fetch(`${BACKEND_URL.replace(/\/$/, '')}/admin/linkMemberAccount`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ memberId, email }),
      });

      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error || 'Failed to link account' };
      return { success: true, ...data };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // Unlink resident account / mark move-out while preserving history
  async unlinkMemberFromFlat(memberId, deactivateMember = false) {
    if (!BACKEND_URL) {
      return {
        success: false,
        error: 'Backend URL (EXPO_PUBLIC_CLOUDINARY_BACKEND_URL) is required for account unlinking.',
      };
    }

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return { success: false, error: 'Authentication required' };
      const idToken = await currentUser.getIdToken();

      const res = await fetch(`${BACKEND_URL.replace(/\/$/, '')}/admin/unlinkMemberAccount`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ memberId, deactivateMember }),
      });

      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error || 'Failed to unlink account' };
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // Auto-link logged-in Secondary user to matching unlinked member record by verified email
  async autoLinkCurrentResident() {
    if (!BACKEND_URL) return { linked: false, reason: 'backend_not_configured' };

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return { linked: false, reason: 'not_signed_in' };
      const idToken = await currentUser.getIdToken();

      const res = await fetch(`${BACKEND_URL.replace(/\/$/, '')}/resident/autoLinkAccount`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (!res.ok) return { linked: false };
      return await res.json();
    } catch (_error) {
      return { linked: false };
    }
  }
};
