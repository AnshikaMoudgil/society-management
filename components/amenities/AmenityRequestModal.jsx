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
import { amenitiesService } from '../../services/amenitiesService';

export default function AmenityRequestModal({ visible, onClose, facility, userData }) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [requestedDate, setRequestedDate] = useState(todayStr);
  const [requestedEndDate, setRequestedEndDate] = useState(todayStr);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [membershipType, setMembershipType] = useState('Monthly');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [guestCount, setGuestCount] = useState('1');
  const [tower, setTower] = useState(userData?.tower || '');
  const [flatNumber, setFlatNumber] = useState(userData?.flatNumber || '');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || !facility) return;
    setRequestedDate(todayStr);
    setRequestedEndDate(todayStr);
    setSelectedSlot(facility.timeSlots?.[0] || '');
    setMembershipType(facility.membershipDurations?.[0] || 'Monthly');
    setVehicleNumber('');
    setGuestCount('1');
    setTower(userData?.tower || '');
    setFlatNumber(userData?.flatNumber || '');
    setNotes('');
  }, [visible, facility, userData?.tower, userData?.flatNumber, todayStr]);

  if (!facility) return null;

  const isResident = userData?.userType === 'secondary';
  const missingResidentFlat = isResident && (!userData?.tower || !userData?.flatNumber);

  const handleSubmit = async () => {
    if (missingResidentFlat) {
      Alert.alert('Profile Incomplete', 'Your Tower and Flat Number are missing. Please contact Admin.');
      return;
    }
    if (!requestedDate.trim()) {
      Alert.alert('Validation', 'Please enter a requested date (YYYY-MM-DD)');
      return;
    }
    if (facility.timeSlots?.length > 0 && !selectedSlot) {
      Alert.alert('Validation', 'Please select a time slot');
      return;
    }
    if (facility.facilityType === 'parking' && !vehicleNumber.trim()) {
      Alert.alert('Validation', 'Please enter your vehicle number for extra parking');
      return;
    }

    setLoading(true);
    try {
      const res = await amenitiesService.submitRequest(
        {
          requestedDate: requestedDate.trim(),
          requestedEndDate:
            facility.facilityType === 'guest_room' ? requestedEndDate.trim() : '',
          requestedTimeSlot: selectedSlot,
          membershipType: facility.facilityType === 'gym' ? membershipType : '',
          vehicleNumber,
          guestCount: Number(guestCount) || 1,
          tower,
          flatNumber,
          notes,
        },
        facility,
        userData
      );

      if (res.success) {
        Alert.alert(
          'Request Submitted',
          'Your request is now Pending Admin approval. You can track its status under My Requests.',
          [{ text: 'OK', onPress: onClose }]
        );
      } else {
        Alert.alert('Error', res.error || 'Could not submit request');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{facility.name}</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.infoCard}>
            <Text style={styles.desc}>{facility.description || 'Society facility'}</Text>
            <Text style={styles.meta}>Hours: {facility.operatingHours || 'N/A'}</Text>
            <Text style={styles.meta}>
              Charges: {facility.charges > 0 ? `₹${facility.charges} ${facility.chargeUnit || ''}` : 'Free'}
            </Text>
            {facility.bookingRules ? (
              <Text style={styles.rules}>Rules: {facility.bookingRules}</Text>
            ) : null}
          </View>

          <View style={styles.formCard}>
            <Text style={styles.notice}>
              All requests require Admin approval. Resource numbers (such as parking slots or guest rooms) are assigned by Admin upon approval.
            </Text>

            {isResident ? (
              missingResidentFlat ? (
                <Text style={styles.missingFlatBanner}>
                  Your profile does not have a registered Tower/Flat. Please contact Admin before submitting requests.
                </Text>
              ) : (
                <View style={styles.autoFlatBanner}>
                  <Ionicons name="home" size={16} color="#3730a3" />
                  <Text style={styles.autoFlatText}>
                    Tower {userData.tower} - Flat {userData.flatNumber} (auto-filled from profile)
                  </Text>
                </View>
              )
            ) : (!userData?.tower || !userData?.flatNumber) && (
              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Tower / Block</Text>
                  <TextInput
                    style={styles.input}
                    value={tower}
                    onChangeText={setTower}
                    placeholder="e.g., A"
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Flat Number</Text>
                  <TextInput
                    style={styles.input}
                    value={flatNumber}
                    onChangeText={setFlatNumber}
                    placeholder="e.g., 101"
                  />
                </View>
              </View>
            )}

            <Text style={styles.label}>
              {facility.facilityType === 'guest_room' ? 'Check-In Date (YYYY-MM-DD) *' : 'Requested Date (YYYY-MM-DD) *'}
            </Text>
            <TextInput
              style={styles.input}
              value={requestedDate}
              onChangeText={setRequestedDate}
              placeholder="YYYY-MM-DD"
            />

            {facility.facilityType === 'guest_room' && (
              <>
                <Text style={styles.label}>Check-Out Date (YYYY-MM-DD) *</Text>
                <TextInput
                  style={styles.input}
                  value={requestedEndDate}
                  onChangeText={setRequestedEndDate}
                  placeholder="YYYY-MM-DD"
                />
              </>
            )}

            {facility.timeSlots?.length > 0 && (
              <>
                <Text style={styles.label}>Select Time Slot *</Text>
                <View style={styles.slotsWrap}>
                  {facility.timeSlots.map((slot) => (
                    <TouchableOpacity
                      key={slot}
                      style={[styles.slotChip, selectedSlot === slot && styles.slotChipActive]}
                      onPress={() => setSelectedSlot(slot)}
                    >
                      <Text
                        style={[
                          styles.slotChipText,
                          selectedSlot === slot && styles.slotChipTextActive,
                        ]}
                      >
                        {slot}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {facility.facilityType === 'gym' && (
              <>
                <Text style={styles.label}>Membership Plan *</Text>
                <View style={styles.slotsWrap}>
                  {(facility.membershipDurations || ['Monthly', 'Quarterly', 'Yearly']).map((plan) => (
                    <TouchableOpacity
                      key={plan}
                      style={[styles.slotChip, membershipType === plan && styles.slotChipActive]}
                      onPress={() => setMembershipType(plan)}
                    >
                      <Text
                        style={[
                          styles.slotChipText,
                          membershipType === plan && styles.slotChipTextActive,
                        ]}
                      >
                        {plan}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {facility.facilityType === 'parking' && (
              <>
                <Text style={styles.label}>Vehicle Number *</Text>
                <TextInput
                  style={styles.input}
                  value={vehicleNumber}
                  onChangeText={setVehicleNumber}
                  placeholder="e.g., MH12AB1234"
                  autoCapitalize="characters"
                />
              </>
            )}

            {facility.facilityType === 'swimming_pool' && (
              <>
                <Text style={styles.label}>Number of Persons</Text>
                <TextInput
                  style={styles.input}
                  value={guestCount}
                  onChangeText={setGuestCount}
                  keyboardType="numeric"
                />
              </>
            )}

            <Text style={styles.label}>Additional Notes</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional details for Admin..."
              multiline
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.submitBtn, (loading || missingResidentFlat) && { backgroundColor: '#adb5bd' }]}
            onPress={handleSubmit}
            disabled={loading || missingResidentFlat}
          >
            <Text style={styles.submitText}>
              {loading ? 'Submitting...' : 'Submit Request'}
            </Text>
          </TouchableOpacity>
        </View>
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
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    elevation: 1,
  },
  desc: { fontSize: 14, color: '#334155', marginBottom: 8 },
  meta: { fontSize: 12, color: '#475569', marginTop: 2, fontWeight: '600' },
  rules: { fontSize: 12, color: '#64748b', marginTop: 8, fontStyle: 'italic' },
  formCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, elevation: 1 },
  notice: {
    fontSize: 12,
    color: '#92400e',
    backgroundColor: '#fef3c7',
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
  },
  autoFlatBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eef2ff',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
  },
  autoFlatText: { fontSize: 13, fontWeight: '700', color: '#3730a3', flex: 1 },
  missingFlatBanner: {
    fontSize: 12,
    color: '#b91c1c',
    backgroundColor: '#fee2e2',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    fontWeight: '600',
  },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 10, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1e293b',
  },
  textArea: { height: 70, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  slotsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  slotChipActive: { backgroundColor: '#667eea', borderColor: '#667eea' },
  slotChipText: { fontSize: 12, color: '#334155', fontWeight: '600' },
  slotChipTextActive: { color: '#fff' },
  footer: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  cancelText: { fontSize: 14, fontWeight: '600', color: '#64748b' },
  submitBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 8,
    backgroundColor: '#667eea',
    alignItems: 'center',
  },
  submitText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
