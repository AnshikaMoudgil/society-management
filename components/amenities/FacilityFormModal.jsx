import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { amenitiesService, FACILITY_TYPES } from '../../services/amenitiesService';

export default function FacilityFormModal({ visible, onClose, facility, userData }) {
  const isEditing = Boolean(facility?.id);

  const [formData, setFormData] = useState({
    name: '',
    facilityType: 'other',
    icon: 'apps',
    description: '',
    operatingHours: '06:00 AM - 10:00 PM',
    timeSlotsText: '',
    capacity: '1',
    exclusivePerSlot: true,
    charges: '0',
    chargeUnit: 'per slot',
    bookingRules: '',
    allowApprovedCancellation: true,
    isActive: true,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (facility) {
      setFormData({
        name: facility.name || '',
        facilityType: facility.facilityType || 'other',
        icon: facility.icon || 'apps',
        description: facility.description || '',
        operatingHours: facility.operatingHours || '06:00 AM - 10:00 PM',
        timeSlotsText: Array.isArray(facility.timeSlots) ? facility.timeSlots.join(', ') : '',
        capacity: String(facility.capacity ?? 1),
        exclusivePerSlot: Boolean(facility.exclusivePerSlot),
        charges: String(facility.charges ?? 0),
        chargeUnit: facility.chargeUnit || 'per slot',
        bookingRules: facility.bookingRules || '',
        allowApprovedCancellation: facility.allowApprovedCancellation !== false,
        isActive: facility.isActive !== false,
      });
    } else {
      setFormData({
        name: '',
        facilityType: 'other',
        icon: 'apps',
        description: '',
        operatingHours: '06:00 AM - 10:00 PM',
        timeSlotsText: '09:00 AM - 11:00 AM, 04:00 PM - 06:00 PM',
        capacity: '1',
        exclusivePerSlot: true,
        charges: '0',
        chargeUnit: 'per slot',
        bookingRules: '',
        allowApprovedCancellation: true,
        isActive: true,
      });
    }
  }, [visible, facility]);

  const handleSave = async () => {
    if (!formData.name.trim()) {
      Alert.alert('Validation', 'Facility name is required');
      return;
    }

    const timeSlots = formData.timeSlotsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: formData.name.trim(),
      facilityType: formData.facilityType,
      icon: formData.icon,
      description: formData.description.trim(),
      operatingHours: formData.operatingHours.trim(),
      availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      timeSlots,
      capacity: Math.max(1, Number(formData.capacity) || 1),
      exclusivePerSlot: formData.exclusivePerSlot,
      charges: Math.max(0, Number(formData.charges) || 0),
      chargeUnit: formData.chargeUnit.trim() || 'per slot',
      bookingRules: formData.bookingRules.trim(),
      allowApprovedCancellation: formData.allowApprovedCancellation,
      isActive: formData.isActive,
      ...(formData.facilityType === 'gym'
        ? { membershipDurations: ['Monthly', 'Quarterly', 'Yearly'] }
        : {}),
    };

    setLoading(true);
    try {
      const res = await amenitiesService.saveFacility(payload, userData, facility?.id || null);
      if (res.success) {
        Alert.alert('Saved', `Facility ${isEditing ? 'updated' : 'created'} successfully.`);
        onClose();
      } else {
        Alert.alert('Error', res.error || 'Could not save facility');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{isEditing ? 'Edit Facility' : 'Add Facility'}</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.label}>Facility Name *</Text>
          <TextInput
            style={styles.input}
            value={formData.name}
            onChangeText={(t) => setFormData((p) => ({ ...p, name: t }))}
            placeholder="e.g., Swimming Pool"
          />

          <Text style={styles.label}>Facility Type</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
            {FACILITY_TYPES.map((ft) => (
              <TouchableOpacity
                key={ft.id}
                style={[styles.chip, formData.facilityType === ft.id && styles.chipActive]}
                onPress={() =>
                  setFormData((p) => ({ ...p, facilityType: ft.id, icon: ft.icon }))
                }
              >
                <Text
                  style={[
                    styles.chipText,
                    formData.facilityType === ft.id && styles.chipTextActive,
                  ]}
                >
                  {ft.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={formData.description}
            onChangeText={(t) => setFormData((p) => ({ ...p, description: t }))}
            placeholder="Describe facility..."
            multiline
          />

          <Text style={styles.label}>Operating Hours</Text>
          <TextInput
            style={styles.input}
            value={formData.operatingHours}
            onChangeText={(t) => setFormData((p) => ({ ...p, operatingHours: t }))}
          />

          <Text style={styles.label}>Time Slots (comma-separated, optional)</Text>
          <TextInput
            style={styles.input}
            value={formData.timeSlotsText}
            onChangeText={(t) => setFormData((p) => ({ ...p, timeSlotsText: t }))}
            placeholder="06:00 AM - 07:00 AM, 07:00 AM - 08:00 AM"
          />

          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.label}>Capacity</Text>
              <TextInput
                style={styles.input}
                value={formData.capacity}
                onChangeText={(t) => setFormData((p) => ({ ...p, capacity: t }))}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>Charges (INR)</Text>
              <TextInput
                style={styles.input}
                value={formData.charges}
                onChangeText={(t) => setFormData((p) => ({ ...p, charges: t }))}
                keyboardType="numeric"
              />
            </View>
          </View>

          <Text style={styles.label}>Booking Rules</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={formData.bookingRules}
            onChangeText={(t) => setFormData((p) => ({ ...p, bookingRules: t }))}
            placeholder="Rules and restrictions..."
            multiline
          />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Exclusive per slot (prevent overlaps)</Text>
            <Switch
              value={formData.exclusivePerSlot}
              onValueChange={(v) => setFormData((p) => ({ ...p, exclusivePerSlot: v }))}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Facility Active (visible to Residents)</Text>
            <Switch
              value={formData.isActive}
              onValueChange={(v) => setFormData((p) => ({ ...p, isActive: v }))}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveBtn, loading && { backgroundColor: '#adb5bd' }]}
            onPress={handleSave}
            disabled={loading}
          >
            <Text style={styles.saveText}>{loading ? 'Saving...' : 'Save Facility'}</Text>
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
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1e293b',
  },
  textArea: { height: 70, textAlignVertical: 'top' },
  chipsRow: { marginBottom: 4 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginRight: 8,
  },
  chipActive: { backgroundColor: '#667eea', borderColor: '#667eea' },
  chipText: { fontSize: 12, color: '#475569', fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
  },
  switchLabel: { fontSize: 13, color: '#1e293b', fontWeight: '500', flex: 1, marginRight: 8 },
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
  saveBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 8,
    backgroundColor: '#667eea',
    alignItems: 'center',
  },
  saveText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
