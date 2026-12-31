import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { amenitiesService, REQUEST_STATUS_META } from '../../services/amenitiesService';

export default function AdminRequestReviewModal({
  visible,
  onClose,
  request,
  parkingSlots,
  userData,
}) {
  const [selectedSlot, setSelectedSlot] = useState('');
  const [roomNumber, setRoomNumber] = useState('Room-101');
  const [adminNote, setAdminNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [busy, setBusy] = useState(false);

  const availableSlots = (parkingSlots || []).filter((s) => s.status === 'available');

  useEffect(() => {
    if (!visible) return;
    setSelectedSlot(availableSlots[0]?.slotNumber || '');
    setRoomNumber('Room-101');
    setAdminNote('');
    setRejectionReason('');
  }, [visible, request?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!request) return null;

  const statusMeta = REQUEST_STATUS_META[request.status] || {
    color: '#475569',
    bg: '#f1f5f9',
  };

  const handleApprove = async () => {
    if (request.facilityType === 'parking' && !selectedSlot) {
      Alert.alert(
        'No Available Parking Slots',
        'All parking slots are currently occupied. Release a slot before approving.'
      );
      return;
    }
    if (request.facilityType === 'guest_room' && !roomNumber.trim()) {
      Alert.alert('Room Required', 'Enter a guest room number to assign.');
      return;
    }

    setBusy(true);
    try {
      const res = await amenitiesService.approveRequest(
        request.id,
        { slotNumber: selectedSlot, roomNumber, adminNote },
        userData
      );
      if (res.success) {
        Alert.alert('Approved', 'Request approved and allocation recorded.', [
          { text: 'OK', onPress: onClose },
        ]);
      } else {
        Alert.alert('Cannot Approve', res.error || 'Approval failed');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      Alert.alert('Reason Required', 'Please enter a rejection reason.');
      return;
    }

    setBusy(true);
    try {
      const res = await amenitiesService.rejectRequest(
        request.id,
        rejectionReason,
        userData
      );
      if (res.success) {
        Alert.alert('Rejected', 'Request rejected with reason.', [
          { text: 'OK', onPress: onClose },
        ]);
      } else {
        Alert.alert('Error', res.error || 'Rejection failed');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Request Review</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.facName}>{request.facilityName}</Text>
              <View style={[styles.badge, { backgroundColor: statusMeta.bg }]}>
                <Text style={[styles.badgeText, { color: statusMeta.color }]}>
                  {request.status}
                </Text>
              </View>
            </View>

            <Text style={styles.detail}>Resident: {request.residentName}</Text>
            <Text style={styles.detail}>UID: {request.residentUid}</Text>
            <Text style={styles.detail}>
              Flat: {request.tower || '-'}-{request.flatNumber || '-'}
            </Text>
            {request.contactPhone ? (
              <Text style={styles.detail}>Contact: {request.contactPhone}</Text>
            ) : null}
            <Text style={styles.detail}>Date: {request.requestedDate}</Text>
            {request.requestedEndDate ? (
              <Text style={styles.detail}>End Date: {request.requestedEndDate}</Text>
            ) : null}
            {request.requestedTimeSlot ? (
              <Text style={styles.detail}>Time Slot: {request.requestedTimeSlot}</Text>
            ) : null}
            {request.membershipType ? (
              <Text style={styles.detail}>Membership Plan: {request.membershipType}</Text>
            ) : null}
            {request.vehicleNumber ? (
              <Text style={styles.detail}>Vehicle: {request.vehicleNumber}</Text>
            ) : null}
            {request.notes ? <Text style={styles.detail}>Notes: {request.notes}</Text> : null}

            {request.allocationDetails?.slotNumber && (
              <Text style={styles.allocText}>
                Assigned Parking: {request.allocationDetails.slotNumber}
              </Text>
            )}
            {request.allocationDetails?.roomNumber && (
              <Text style={styles.allocText}>
                Assigned Room: {request.allocationDetails.roomNumber}
              </Text>
            )}
            {request.allocationDetails?.expiryDate && (
              <Text style={styles.allocText}>
                Membership Valid: {request.allocationDetails.startDate} →{' '}
                {request.allocationDetails.expiryDate}
              </Text>
            )}
            {request.rejectionReason && (
              <Text style={styles.rejectText}>
                Rejection Reason: {request.rejectionReason}
              </Text>
            )}
          </View>

          {request.status === 'Pending' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Admin Decision</Text>

              {request.facilityType === 'parking' && (
                <>
                  <Text style={styles.label}>Assign Available Parking Slot *</Text>
                  {availableSlots.length === 0 ? (
                    <Text style={styles.warnText}>
                      All parking slots are occupied! Release a slot in Parking Management first.
                    </Text>
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.slotsScroll}
                    >
                      {availableSlots.map((s) => (
                        <TouchableOpacity
                          key={s.slotNumber}
                          style={[
                            styles.slotChip,
                            selectedSlot === s.slotNumber && styles.slotChipActive,
                          ]}
                          onPress={() => setSelectedSlot(s.slotNumber)}
                        >
                          <Text
                            style={[
                              styles.slotChipText,
                              selectedSlot === s.slotNumber && styles.slotChipTextActive,
                            ]}
                          >
                            {s.slotNumber}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}
                </>
              )}

              {request.facilityType === 'guest_room' && (
                <>
                  <Text style={styles.label}>Assign Guest Room Number *</Text>
                  <TextInput
                    style={styles.input}
                    value={roomNumber}
                    onChangeText={setRoomNumber}
                    placeholder="e.g., Room-101"
                  />
                </>
              )}

              <Text style={styles.label}>Approval Note (Optional)</Text>
              <TextInput
                style={styles.input}
                value={adminNote}
                onChangeText={setAdminNote}
                placeholder="Optional note..."
              />

              <TouchableOpacity
                style={[styles.approveBtn, busy && { backgroundColor: '#adb5bd' }]}
                onPress={handleApprove}
                disabled={busy}
              >
                <Ionicons name="checkmark-circle" size={18} color="#fff" />
                <Text style={styles.btnText}>Approve Request</Text>
              </TouchableOpacity>

              <Text style={styles.label}>Rejection Reason (Required to Reject)</Text>
              <TextInput
                style={styles.input}
                value={rejectionReason}
                onChangeText={setRejectionReason}
                placeholder="Enter reason for rejection..."
              />

              <TouchableOpacity
                style={[styles.rejectBtn, busy && { backgroundColor: '#adb5bd' }]}
                onPress={handleReject}
                disabled={busy}
              >
                <Ionicons name="close-circle" size={18} color="#fff" />
                <Text style={styles.btnText}>Reject Request</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#1e293b' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  facName: { fontSize: 17, fontWeight: '700', color: '#1e293b', flex: 1 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  detail: { fontSize: 13, color: '#475569', marginTop: 4 },
  allocText: { fontSize: 13, color: '#15803d', fontWeight: '700', marginTop: 8 },
  rejectText: { fontSize: 13, color: '#b91c1c', fontWeight: '700', marginTop: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 8 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1e293b',
  },
  slotsScroll: { marginBottom: 4 },
  slotChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginRight: 8,
    backgroundColor: '#f8fafc',
  },
  slotChipActive: { backgroundColor: '#15803d', borderColor: '#15803d' },
  slotChipText: { fontSize: 13, fontWeight: '700', color: '#1e293b' },
  slotChipTextActive: { color: '#fff' },
  warnText: { color: '#b91c1c', fontSize: 13, fontWeight: '600', marginBottom: 6 },
  approveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#15803d',
    paddingVertical: 13,
    borderRadius: 8,
    marginTop: 14,
  },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#b91c1c',
    paddingVertical: 13,
    borderRadius: 8,
    marginTop: 12,
  },
  btnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
