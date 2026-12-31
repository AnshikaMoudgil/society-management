import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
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

export const FACILITY_TYPES = [
  { id: 'parking', label: 'Extra Parking', icon: 'car' },
  { id: 'swimming_pool', label: 'Swimming Pool', icon: 'water' },
  { id: 'gym', label: 'Gym Membership', icon: 'barbell' },
  { id: 'hall', label: 'Clubhouse / Hall', icon: 'business' },
  { id: 'sports', label: 'Sports Court', icon: 'tennisball' },
  { id: 'guest_room', label: 'Guest Room', icon: 'bed' },
  { id: 'other', label: 'Other Facility', icon: 'apps' },
];

export const REQUEST_STATUS_META = {
  Pending: { color: '#d97706', bg: '#fef3c7' },
  Approved: { color: '#15803d', bg: '#dcfce7' },
  Rejected: { color: '#b91c1c', bg: '#fee2e2' },
  Cancelled: { color: '#4b5563', bg: '#e5e7eb' },
  Completed: { color: '#1d4ed8', bg: '#dbeafe' },
  Expired: { color: '#6b7280', bg: '#f3f4f6' },
};

export const DEFAULT_FACILITIES = [
  {
    name: 'Swimming Pool',
    facilityType: 'swimming_pool',
    icon: 'water',
    description: 'Society swimming pool with slot-based capacity control.',
    operatingHours: '06:00 AM - 09:00 PM',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: ['06:00 AM - 07:00 AM', '07:00 AM - 08:00 AM', '05:00 PM - 06:00 PM', '06:00 PM - 07:00 PM'],
    capacity: 15,
    exclusivePerSlot: false,
    charges: 0,
    chargeUnit: 'per slot',
    bookingRules: 'Proper swimwear required. Max 15 residents per 1-hour slot.',
    allowApprovedCancellation: true,
    isActive: true,
  },
  {
    name: 'Gym Membership',
    facilityType: 'gym',
    icon: 'barbell',
    description: 'Fully equipped fitness center with monthly, quarterly, and yearly plans.',
    operatingHours: '05:30 AM - 10:30 PM',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: [],
    capacity: 40,
    exclusivePerSlot: false,
    charges: 500,
    chargeUnit: 'per month',
    membershipDurations: ['Monthly', 'Quarterly', 'Yearly'],
    bookingRules: 'Carry clean indoor shoes and a towel. Membership activates after Admin approval.',
    allowApprovedCancellation: false,
    isActive: true,
  },
  {
    name: 'Extra Parking',
    facilityType: 'parking',
    icon: 'car',
    description: 'Reserved extra society parking spaces assigned by Admin.',
    operatingHours: '24 Hours',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: [],
    capacity: 10,
    exclusivePerSlot: true,
    charges: 1000,
    chargeUnit: 'per month',
    bookingRules: 'Only Admin assigns parking slot numbers (e.g. P-01 to P-10). One active allocation per slot.',
    allowApprovedCancellation: false,
    isActive: true,
  },
  {
    name: 'Clubhouse',
    facilityType: 'hall',
    icon: 'business',
    description: 'Multi-purpose society clubhouse for resident gatherings.',
    operatingHours: '09:00 AM - 10:00 PM',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: ['10:00 AM - 02:00 PM', '04:00 PM - 09:00 PM'],
    capacity: 1,
    exclusivePerSlot: true,
    charges: 1500,
    chargeUnit: 'per slot',
    bookingRules: 'Exclusive booking per slot. No overlapping approved bookings.',
    allowApprovedCancellation: true,
    isActive: true,
  },
  {
    name: 'Banquet Hall / Party Hall',
    facilityType: 'hall',
    icon: 'sparkles',
    description: 'Spacious banquet hall for family celebrations and events.',
    operatingHours: '09:00 AM - 11:00 PM',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: ['10:00 AM - 04:00 PM', '05:00 PM - 11:00 PM'],
    capacity: 1,
    exclusivePerSlot: true,
    charges: 3500,
    chargeUnit: 'per slot',
    bookingRules: 'Exclusive hall booking. Noise restrictions apply after 10:30 PM.',
    allowApprovedCancellation: true,
    isActive: true,
  },
  {
    name: 'Badminton Court',
    facilityType: 'sports',
    icon: 'tennisball',
    description: 'Indoor wooden badminton court.',
    operatingHours: '06:00 AM - 10:00 PM',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: ['06:00 AM - 07:00 AM', '07:00 AM - 08:00 AM', '06:00 PM - 07:00 PM', '07:00 PM - 08:00 PM'],
    capacity: 1,
    exclusivePerSlot: true,
    charges: 0,
    chargeUnit: 'per slot',
    bookingRules: 'Non-marking shoes mandatory. One booking per slot.',
    allowApprovedCancellation: true,
    isActive: true,
  },
  {
    name: 'Tennis Court',
    facilityType: 'sports',
    icon: 'tennisball',
    description: 'Outdoor floodlit tennis court.',
    operatingHours: '06:00 AM - 09:30 PM',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: ['06:00 AM - 07:00 AM', '07:00 AM - 08:00 AM', '05:30 PM - 06:30 PM', '06:30 PM - 07:30 PM'],
    capacity: 1,
    exclusivePerSlot: true,
    charges: 0,
    chargeUnit: 'per slot',
    bookingRules: 'One group per time slot. Max 1 hour per day.',
    allowApprovedCancellation: true,
    isActive: true,
  },
  {
    name: 'Basketball Court',
    facilityType: 'sports',
    icon: 'basketball',
    description: 'Full-size outdoor basketball court.',
    operatingHours: '06:00 AM - 09:00 PM',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: ['06:00 AM - 07:30 AM', '05:00 PM - 06:30 PM', '06:30 PM - 08:00 PM'],
    capacity: 1,
    exclusivePerSlot: true,
    charges: 0,
    chargeUnit: 'per slot',
    bookingRules: 'Exclusive court reservation per slot.',
    allowApprovedCancellation: true,
    isActive: true,
  },
  {
    name: 'Community Hall',
    facilityType: 'hall',
    icon: 'people',
    description: 'Community hall for meetings, workshops, and cultural events.',
    operatingHours: '08:00 AM - 10:00 PM',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: ['09:00 AM - 01:00 PM', '02:00 PM - 06:00 PM', '06:00 PM - 10:00 PM'],
    capacity: 1,
    exclusivePerSlot: true,
    charges: 1000,
    chargeUnit: 'per slot',
    bookingRules: 'Exclusive booking per slot.',
    allowApprovedCancellation: true,
    isActive: true,
  },
  {
    name: 'Guest Room',
    facilityType: 'guest_room',
    icon: 'bed',
    description: 'Furnished guest rooms for visiting family and friends.',
    operatingHours: 'Check-in 12:00 PM / Check-out 11:00 AM',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    timeSlots: [],
    capacity: 4,
    exclusivePerSlot: false,
    charges: 1200,
    chargeUnit: 'per night',
    maxStayDays: 5,
    bookingRules: 'Max 5 nights per booking. Admin assigns specific room number on approval.',
    allowApprovedCancellation: true,
    isActive: true,
  },
];

function getDisplayName(user, fallback = 'User') {
  if (!user) return fallback;
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return full || user.userName || user.name || user.email || fallback;
}

function datesOverlap(startA, endA, startB, endB) {
  const sA = startA || '';
  const eA = endA || startA || '';
  const sB = startB || '';
  const eB = endB || startB || '';
  return sA <= eB && sB <= eA;
}

function computeExpiryDate(duration) {
  const d = new Date();
  if (duration === 'Yearly') d.setFullYear(d.getFullYear() + 1);
  else if (duration === 'Quarterly') d.setMonth(d.getMonth() + 3);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
}

export const amenitiesService = {
  // Real-time facilities subscription
  subscribeToFacilities(onlyActive, onUpdate, onError) {
    const q = onlyActive
      ? query(collection(db, 'amenities'), where('isActive', '==', true), orderBy('name', 'asc'))
      : query(collection(db, 'amenities'), orderBy('name', 'asc'));

    return onSnapshot(
      q,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        onUpdate(list);
      },
      (err) => {
        console.error('Error subscribing to facilities:', err);
        onError?.(err);
      }
    );
  },

  // Real-time requests subscription (Admin sees all; Resident sees own only)
  subscribeToRequests(user, onUpdate, onError) {
    if (!user?.uid) {
      onUpdate([]);
      return () => {};
    }

    const q =
      user.userType === 'primary'
        ? query(collection(db, 'amenityRequests'), orderBy('createdAt', 'desc'))
        : query(
            collection(db, 'amenityRequests'),
            where('residentUid', '==', user.uid),
            orderBy('createdAt', 'desc')
          );

    return onSnapshot(
      q,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        onUpdate(list);
      },
      (err) => {
        console.error('Error subscribing to requests:', err);
        onError?.(err);
      }
    );
  },

  subscribeToParkingSlots(onUpdate, onError) {
    const q = query(collection(db, 'parkingSlots'), orderBy('slotNumber', 'asc'));
    return onSnapshot(
      q,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        onUpdate(list);
      },
      (err) => {
        console.error('Error subscribing to parking slots:', err);
        onError?.(err);
      }
    );
  },

  subscribeToBookings(user, onUpdate, onError) {
    if (!user?.uid) {
      onUpdate([]);
      return () => {};
    }

    const q =
      user.userType === 'primary'
        ? query(collection(db, 'amenityBookings'), orderBy('createdAt', 'desc'))
        : query(
            collection(db, 'amenityBookings'),
            where('residentUid', '==', user.uid),
            orderBy('createdAt', 'desc')
          );

    return onSnapshot(
      q,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        onUpdate(list);
      },
      (err) => {
        console.error('Error subscribing to bookings:', err);
        onError?.(err);
      }
    );
  },

  subscribeToGymMemberships(user, onUpdate, onError) {
    if (!user?.uid) {
      onUpdate([]);
      return () => {};
    }

    const q =
      user.userType === 'primary'
        ? query(collection(db, 'gymMemberships'), orderBy('createdAt', 'desc'))
        : query(
            collection(db, 'gymMemberships'),
            where('residentUid', '==', user.uid),
            orderBy('createdAt', 'desc')
          );

    return onSnapshot(
      q,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        onUpdate(list);
      },
      (err) => {
        console.error('Error subscribing to gym memberships:', err);
        onError?.(err);
      }
    );
  },

  async seedDefaultFacilities(adminUser) {
    if (adminUser?.userType !== 'primary') {
      return { success: false, error: 'Only Admin can initialize facilities' };
    }
    try {
      const existingSnap = await getDocs(collection(db, 'amenities'));
      const existingNames = new Set();
      existingSnap.forEach((d) => existingNames.add(String(d.data().name || '').toLowerCase()));

      let createdCount = 0;
      for (const fac of DEFAULT_FACILITIES) {
        if (!existingNames.has(fac.name.toLowerCase())) {
          const ref = doc(collection(db, 'amenities'));
          await setDoc(ref, {
            ...fac,
            id: ref.id,
            createdBy: adminUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          createdCount += 1;

          if (fac.facilityType === 'parking') {
            await this.ensureParkingSlots(ref.id, fac.capacity || 10);
          }
        }
      }
      return { success: true, createdCount };
    } catch (error) {
      console.error('Error seeding facilities:', error);
      return { success: false, error: error.message };
    }
  },

  async ensureParkingSlots(facilityId, count) {
    for (let i = 1; i <= count; i += 1) {
      const slotNumber = `P-${String(i).padStart(2, '0')}`;
      const slotRef = doc(db, 'parkingSlots', slotNumber);
      const snap = await getDoc(slotRef);
      if (!snap.exists()) {
        await setDoc(slotRef, {
          id: slotNumber,
          slotNumber,
          facilityId,
          status: 'available',
          assignedToUid: null,
          assignedToName: null,
          tower: null,
          flatNumber: null,
          allocationId: null,
          updatedAt: serverTimestamp(),
        });
      }
    }
  },

  async addParkingSlot(slotNumber, facilityId, adminUser) {
    if (adminUser?.userType !== 'primary') {
      return { success: false, error: 'Only Admin can add parking slots' };
    }
    const clean = String(slotNumber || '').trim().toUpperCase();
    if (!clean) return { success: false, error: 'Slot identifier is required' };

    try {
      const slotRef = doc(db, 'parkingSlots', clean);
      const existing = await getDoc(slotRef);
      if (existing.exists()) {
        return { success: false, error: `Parking slot ${clean} already exists` };
      }

      await setDoc(slotRef, {
        id: clean,
        slotNumber: clean,
        facilityId: facilityId || 'parking',
        status: 'available',
        assignedToUid: null,
        assignedToName: null,
        tower: null,
        flatNumber: null,
        allocationId: null,
        updatedAt: serverTimestamp(),
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  async saveFacility(facilityData, adminUser, existingId = null) {
    if (adminUser?.userType !== 'primary') {
      return { success: false, error: 'Only Admin can manage facilities' };
    }
    try {
      if (existingId) {
        const ref = doc(db, 'amenities', existingId);
        await updateDoc(ref, {
          ...facilityData,
          updatedAt: serverTimestamp(),
          updatedBy: adminUser.uid,
        });
        return { success: true, id: existingId };
      }

      const ref = doc(collection(db, 'amenities'));
      await setDoc(ref, {
        ...facilityData,
        id: ref.id,
        isActive: facilityData.isActive !== false,
        createdBy: adminUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (facilityData.facilityType === 'parking' && facilityData.capacity > 0) {
        await this.ensureParkingSlots(ref.id, Number(facilityData.capacity));
      }
      return { success: true, id: ref.id };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  async toggleFacilityActive(facilityId, isActive, adminUser) {
    if (adminUser?.userType !== 'primary') {
      return { success: false, error: 'Only Admin can update facility availability' };
    }
    try {
      await updateDoc(doc(db, 'amenities', facilityId), {
        isActive,
        updatedAt: serverTimestamp(),
        updatedBy: adminUser.uid,
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Resident submits a new booking/membership request (always starts as Pending).
   */
  async submitRequest(requestData, facility, user) {
    if (!user?.uid) {
      return { success: false, error: 'Authentication required' };
    }
    if (!facility?.id || !facility.isActive) {
      return { success: false, error: 'This facility is currently unavailable' };
    }

    try {
      const reqRef = doc(collection(db, 'amenityRequests'));
      const residentName = getDisplayName(user, 'Resident');

      await setDoc(reqRef, {
        id: reqRef.id,
        residentUid: user.uid,
        residentName,
        tower: user.tower || requestData.tower || '',
        flatNumber: user.flatNumber || requestData.flatNumber || '',
        contactPhone: user.phone || requestData.contactPhone || '',
        facilityId: facility.id,
        facilityName: facility.name,
        facilityType: facility.facilityType,
        requestedDate: requestData.requestedDate || new Date().toISOString().slice(0, 10),
        requestedEndDate: requestData.requestedEndDate || '',
        requestedTimeSlot: requestData.requestedTimeSlot || '',
        membershipType: requestData.membershipType || '',
        vehicleNumber: (requestData.vehicleNumber || '').trim().toUpperCase(),
        guestCount: Number(requestData.guestCount || 1),
        notes: (requestData.notes || '').trim(),
        status: 'Pending',
        adminDecision: null,
        adminUid: null,
        adminNote: null,
        decisionTimestamp: null,
        rejectionReason: null,
        allocationDetails: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return { success: true, id: reqRef.id };
    } catch (error) {
      console.error('Error submitting amenity request:', error);
      return { success: false, error: error.message };
    }
  },

  async cancelRequest(requestId, user) {
    if (!user?.uid) return { success: false, error: 'Authentication required' };

    try {
      const reqRef = doc(db, 'amenityRequests', requestId);
      const snap = await getDoc(reqRef);
      if (!snap.exists()) return { success: false, error: 'Request not found' };

      const data = snap.data();
      if (user.userType !== 'primary' && data.residentUid !== user.uid) {
        return { success: false, error: 'You can only cancel your own requests' };
      }

      if (data.status === 'Pending') {
        await updateDoc(reqRef, {
          status: 'Cancelled',
          updatedAt: serverTimestamp(),
        });
        return { success: true };
      }

      if (data.status === 'Approved' && user.userType === 'primary') {
        // Admin cancellation also releases parking slot if assigned
        if (data.allocationDetails?.slotNumber) {
          await this.releaseParkingSlot(data.allocationDetails.slotNumber, user);
        }
        await updateDoc(reqRef, {
          status: 'Cancelled',
          updatedAt: serverTimestamp(),
        });
        return { success: true };
      }

      return {
        success: false,
        error: 'Approved bookings can only be cancelled by Admin.',
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Atomic Admin approval with capacity, overlap, and resource allocation checks.
   */
  async approveRequest(requestId, options, adminUser) {
    if (adminUser?.userType !== 'primary') {
      return { success: false, error: 'Only Admin can approve requests' };
    }

    const { slotNumber = '', roomNumber = '', adminNote = '' } = options || {};
    const reqRef = doc(db, 'amenityRequests', requestId);

    try {
      // Pre-fetch existing approved bookings / memberships for capacity & overlap checks
      const reqSnapPre = await getDoc(reqRef);
      if (!reqSnapPre.exists()) return { success: false, error: 'Request not found' };
      const reqPre = reqSnapPre.data();

      const facilityRef = doc(db, 'amenities', reqPre.facilityId);
      const existingBookingsSnap = await getDocs(
        query(
          collection(db, 'amenityBookings'),
          where('facilityId', '==', reqPre.facilityId),
          where('status', '==', 'Approved')
        )
      );
      const existingBookings = [];
      existingBookingsSnap.forEach((b) => existingBookings.push({ id: b.id, ...b.data() }));

      const activeMembershipsSnap =
        reqPre.facilityType === 'gym'
          ? await getDocs(
              query(
                collection(db, 'gymMemberships'),
                where('facilityId', '==', reqPre.facilityId),
                where('status', '==', 'active')
              )
            )
          : null;

      await runTransaction(db, async (transaction) => {
        const reqSnap = await transaction.get(reqRef);
        if (!reqSnap.exists()) throw new Error('Request not found');
        const reqData = reqSnap.data();

        if (reqData.status !== 'Pending') {
          throw new Error(`Request is already ${reqData.status}`);
        }

        const facSnap = await transaction.get(facilityRef);
        if (!facSnap.exists()) throw new Error('Facility not found');
        const facData = facSnap.data();
        if (!facData.isActive) {
          throw new Error('Facility is currently disabled. Enable it before approving.');
        }

        let allocationDetails = null;

        // 1. Extra Parking: atomic slot allocation
        if (reqData.facilityType === 'parking') {
          const cleanSlot = String(slotNumber || '').trim().toUpperCase();
          if (!cleanSlot) {
            throw new Error('Please select an available parking slot before approving.');
          }
          const slotRef = doc(db, 'parkingSlots', cleanSlot);
          const slotSnap = await transaction.get(slotRef);
          if (!slotSnap.exists()) {
            throw new Error(`Parking slot ${cleanSlot} does not exist.`);
          }
          const slotData = slotSnap.data();
          if (slotData.status !== 'available') {
            throw new Error(`Parking slot ${cleanSlot} is already occupied.`);
          }

          const allocRef = doc(collection(db, 'parkingAllocations'));
          transaction.update(slotRef, {
            status: 'occupied',
            assignedToUid: reqData.residentUid,
            assignedToName: reqData.residentName,
            tower: reqData.tower || '',
            flatNumber: reqData.flatNumber || '',
            allocationId: allocRef.id,
            updatedAt: serverTimestamp(),
          });

          transaction.set(allocRef, {
            id: allocRef.id,
            slotId: cleanSlot,
            slotNumber: cleanSlot,
            requestId,
            residentUid: reqData.residentUid,
            residentName: reqData.residentName,
            tower: reqData.tower || '',
            flatNumber: reqData.flatNumber || '',
            vehicleNumber: reqData.vehicleNumber || '',
            status: 'active',
            allocatedByUid: adminUser.uid,
            allocatedAt: serverTimestamp(),
            releasedAt: null,
          });

          allocationDetails = { slotNumber: cleanSlot, allocationId: allocRef.id };
        }

        // 2. Gym Membership: capacity check + activation
        if (reqData.facilityType === 'gym') {
          const activeCount = activeMembershipsSnap ? activeMembershipsSnap.size : 0;
          if (facData.capacity && activeCount >= Number(facData.capacity)) {
            throw new Error(`Gym capacity (${facData.capacity}) is full.`);
          }

          const duration = reqData.membershipType || 'Monthly';
          const startDate = new Date().toISOString().slice(0, 10);
          const expiryDate = computeExpiryDate(duration);
          const memRef = doc(collection(db, 'gymMemberships'));

          transaction.set(memRef, {
            id: memRef.id,
            requestId,
            facilityId: reqData.facilityId,
            facilityName: reqData.facilityName,
            residentUid: reqData.residentUid,
            residentName: reqData.residentName,
            tower: reqData.tower || '',
            flatNumber: reqData.flatNumber || '',
            membershipType: duration,
            startDate,
            expiryDate,
            status: 'active',
            approvedByUid: adminUser.uid,
            createdAt: serverTimestamp(),
          });

          allocationDetails = {
            membershipId: memRef.id,
            membershipType: duration,
            startDate,
            expiryDate,
          };
        }

        // 3. Guest Room: room assignment + date overlap check
        if (reqData.facilityType === 'guest_room') {
          const cleanRoom = String(roomNumber || '').trim();
          if (!cleanRoom) {
            throw new Error('Please assign a guest room number before approving.');
          }
          const reqStart = reqData.requestedDate;
          const reqEnd = reqData.requestedEndDate || reqData.requestedDate;
          const conflict = existingBookings.find(
            (b) =>
              b.allocationDetails?.roomNumber === cleanRoom &&
              datesOverlap(reqStart, reqEnd, b.bookingDate, b.endDate || b.bookingDate)
          );
          if (conflict) {
            throw new Error(`Guest room ${cleanRoom} is already booked for those dates.`);
          }
          allocationDetails = { roomNumber: cleanRoom };
        }

        // 4. Pool, Halls, Sports: capacity & overlap check
        if (['swimming_pool', 'hall', 'sports'].includes(reqData.facilityType)) {
          const sameSlotBookings = existingBookings.filter(
            (b) =>
              b.bookingDate === reqData.requestedDate &&
              (!reqData.requestedTimeSlot ||
                !b.timeSlot ||
                b.timeSlot === reqData.requestedTimeSlot)
          );

          if (facData.exclusivePerSlot) {
            if (sameSlotBookings.length > 0) {
              throw new Error('This date/time slot already has an approved booking.');
            }
          } else if (facData.capacity) {
            const used = sameSlotBookings.reduce(
              (sum, b) => sum + Number(b.guestCount || 1),
              0
            );
            if (used + Number(reqData.guestCount || 1) > Number(facData.capacity)) {
              throw new Error(
                `Slot capacity exceeded (${used}/${facData.capacity} already booked).`
              );
            }
          }
        }

        const bookingRef = doc(collection(db, 'amenityBookings'));
        transaction.set(bookingRef, {
          id: bookingRef.id,
          requestId,
          facilityId: reqData.facilityId,
          facilityName: reqData.facilityName,
          facilityType: reqData.facilityType,
          residentUid: reqData.residentUid,
          residentName: reqData.residentName,
          tower: reqData.tower || '',
          flatNumber: reqData.flatNumber || '',
          bookingDate: reqData.requestedDate,
          endDate: reqData.requestedEndDate || reqData.requestedDate,
          timeSlot: reqData.requestedTimeSlot || '',
          guestCount: Number(reqData.guestCount || 1),
          status: 'Approved',
          allocationDetails,
          approvedByUid: adminUser.uid,
          createdAt: serverTimestamp(),
        });

        transaction.update(reqRef, {
          status: 'Approved',
          adminDecision: 'Approved',
          adminUid: adminUser.uid,
          adminNote: adminNote.trim() || null,
          decisionTimestamp: serverTimestamp(),
          allocationDetails,
          bookingId: bookingRef.id,
          updatedAt: serverTimestamp(),
        });
      });

      return { success: true };
    } catch (error) {
      console.error('Error approving amenity request:', error);
      return { success: false, error: error.message };
    }
  },

  async rejectRequest(requestId, rejectionReason, adminUser) {
    if (adminUser?.userType !== 'primary') {
      return { success: false, error: 'Only Admin can reject requests' };
    }
    const reason = String(rejectionReason || '').trim();
    if (!reason) {
      return { success: false, error: 'A rejection reason is required' };
    }

    try {
      const reqRef = doc(db, 'amenityRequests', requestId);
      await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(reqRef);
        if (!snap.exists()) throw new Error('Request not found');
        if (snap.data().status !== 'Pending') {
          throw new Error(`Request is already ${snap.data().status}`);
        }

        transaction.update(reqRef, {
          status: 'Rejected',
          adminDecision: 'Rejected',
          adminUid: adminUser.uid,
          rejectionReason: reason,
          decisionTimestamp: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  async releaseParkingSlot(slotNumber, adminUser) {
    if (adminUser?.userType !== 'primary') {
      return { success: false, error: 'Only Admin can release parking slots' };
    }

    const slotRef = doc(db, 'parkingSlots', slotNumber);
    try {
      await runTransaction(db, async (transaction) => {
        const slotSnap = await transaction.get(slotRef);
        if (!slotSnap.exists()) throw new Error('Parking slot not found');
        const slotData = slotSnap.data();

        if (slotData.allocationId) {
          const allocRef = doc(db, 'parkingAllocations', slotData.allocationId);
          transaction.update(allocRef, {
            status: 'released',
            releasedAt: serverTimestamp(),
            releasedByUid: adminUser.uid,
          });
        }

        transaction.update(slotRef, {
          status: 'available',
          assignedToUid: null,
          assignedToName: null,
          tower: null,
          flatNumber: null,
          allocationId: null,
          updatedAt: serverTimestamp(),
        });
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },
};
