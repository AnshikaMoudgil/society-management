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
import { visitorsService } from '../../services/visitorsService';

export default function PreRegisterVisitorModal({ visible, onClose, onSuccess, userData }) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    purpose: '',
    tower: userData?.tower || '',
    flatNumber: userData?.flatNumber || '',
    expectedArrivalDate: todayStr,
    expectedArrivalTime: '10:00 AM',
    vehicleNumber: '',
    numberOfVisitors: '1',
    notes: '',
  });
  const [flats, setFlats] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && (!userData?.tower || !userData?.flatNumber)) {
      visitorsService.getAllFlats().then((res) => {
        if (res.success) {
          setFlats(res.data.filter((f) => f.status === 'active'));
        }
      });
    }
  }, [visible, userData?.tower, userData?.flatNumber]);

  const purposeOptions = [
    'Guest Visit',
    'Delivery',
    'Maintenance',
    'Service Provider',
    'Family Visit',
    'Other',
  ];

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const isResident = userData?.userType === 'secondary';
  const missingResidentFlat = isResident && (!userData?.tower || !userData?.flatNumber);

  const handleSubmit = async () => {
    if (missingResidentFlat) {
      Alert.alert('Profile Incomplete', 'Your Tower and Flat Number are missing. Please contact Admin.');
      return;
    }
    if (!formData.name.trim() || !formData.phone.trim() || !formData.purpose.trim()) {
      Alert.alert('Missing Fields', 'Please enter visitor name, mobile number, and purpose.');
      return;
    }

    if (formData.phone.replace(/\D/g, '').length < 10) {
      Alert.alert('Invalid Phone', 'Please enter a valid 10-digit mobile number.');
      return;
    }

    if (!formData.expectedArrivalDate.trim() || !formData.expectedArrivalTime.trim()) {
      Alert.alert('Missing Schedule', 'Please enter expected arrival date and time.');
      return;
    }

    setLoading(true);
    try {
      const result = await visitorsService.preRegisterVisitor(formData, userData);
      if (result.success) {
        Alert.alert(
          'Visitor Pre-Registered',
          'Your visitor is registered. Security will capture their photo and request your approval when they arrive at the gate.',
          [
            {
              text: 'OK',
              onPress: () => {
                setFormData({
                  name: '',
                  phone: '',
                  purpose: '',
                  expectedArrivalDate: todayStr,
                  expectedArrivalTime: '10:00 AM',
                  vehicleNumber: '',
                  numberOfVisitors: '1',
                  notes: '',
                });
                onSuccess?.();
                onClose();
              },
            },
          ]
        );
      } else {
        Alert.alert('Error', result.error || 'Could not pre-register visitor');
      }
    } catch (error) {
      Alert.alert('Error', error?.message || 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Pre-Register Visitor</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {isResident ? (
            missingResidentFlat ? (
              <View style={[styles.flatBanner, { backgroundColor: '#fee2e2' }]}>
                <Ionicons name="warning" size={20} color="#b91c1c" />
                <Text style={[styles.flatBannerText, { color: '#b91c1c' }]}>
                  Tower/Flat missing on your profile. Please contact Admin.
                </Text>
              </View>
            ) : (
              <View style={styles.flatBanner}>
                <Ionicons name="home" size={20} color="#667eea" />
                <Text style={styles.flatBannerText}>
                  Tower {userData.tower} - Flat {userData.flatNumber} (auto-filled)
                </Text>
              </View>
            )
          ) : userData?.tower && userData?.flatNumber ? (
            <View style={styles.flatBanner}>
              <Ionicons name="home" size={20} color="#667eea" />
              <Text style={styles.flatBannerText}>
                Flat: {userData.tower} - {userData.flatNumber}
              </Text>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.label}>Select Destination Flat *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
                {flats.map((f) => {
                  const selected = formData.tower === f.tower && formData.flatNumber === f.flatNumber;
                  return (
                    <TouchableOpacity
                      key={`${f.tower}-${f.flatNumber}`}
                      style={[styles.chip, selected && styles.chipSelected]}
                      onPress={() =>
                        setFormData((prev) => ({
                          ...prev,
                          tower: f.tower,
                          flatNumber: f.flatNumber,
                        }))
                      }
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {f.tower}-{f.flatNumber} ({f.ownerName})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.hint}>
              No visitor photo or ID upload is needed now. Security will capture those at the gate and send you an approval request on arrival.
            </Text>

            <Text style={styles.label}>Visitor Full Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter full name"
              value={formData.name}
              onChangeText={(t) => handleChange('name', t)}
            />

            <Text style={styles.label}>Visitor Mobile Number *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter 10-digit mobile number"
              value={formData.phone}
              onChangeText={(t) => handleChange('phone', t)}
              keyboardType="phone-pad"
              maxLength={15}
            />

            <Text style={styles.label}>Purpose of Visit *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
              {purposeOptions.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={[styles.chip, formData.purpose === opt && styles.chipSelected]}
                  onPress={() => handleChange('purpose', opt)}
                >
                  <Text style={[styles.chipText, formData.purpose === opt && styles.chipTextSelected]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TextInput
              style={styles.input}
              placeholder="Or enter custom purpose"
              value={formData.purpose}
              onChangeText={(t) => handleChange('purpose', t)}
            />

            <View style={styles.row}>
              <View style={styles.half}>
                <Text style={styles.label}>Expected Date *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  value={formData.expectedArrivalDate}
                  onChangeText={(t) => handleChange('expectedArrivalDate', t)}
                />
              </View>
              <View style={styles.half}>
                <Text style={styles.label}>Expected Time *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g., 05:30 PM"
                  value={formData.expectedArrivalTime}
                  onChangeText={(t) => handleChange('expectedArrivalTime', t)}
                />
              </View>
            </View>

            <View style={styles.row}>
              <View style={styles.half}>
                <Text style={styles.label}>No. of Visitors</Text>
                <TextInput
                  style={styles.input}
                  value={formData.numberOfVisitors}
                  onChangeText={(t) => handleChange('numberOfVisitors', t)}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.half}>
                <Text style={styles.label}>Vehicle Number</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Optional"
                  value={formData.vehicleNumber}
                  onChangeText={(t) => handleChange('vehicleNumber', t)}
                  autoCapitalize="characters"
                />
              </View>
            </View>

            <Text style={styles.label}>Notes</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Optional instructions for security..."
              value={formData.notes}
              onChangeText={(t) => handleChange('notes', t)}
              multiline
              numberOfLines={3}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.submitBtn, (loading || missingResidentFlat) && { backgroundColor: '#adb5bd' }]}
            onPress={handleSubmit}
            disabled={loading || missingResidentFlat}
          >
            <Ionicons name="checkmark-circle" size={18} color="#fff" />
            <Text style={styles.submitBtnText}>
              {loading ? 'Submitting...' : 'Pre-Register Visitor'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  title: { fontSize: 18, fontWeight: 'bold', color: '#2c3e50' },
  closeBtn: { padding: 4 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
  flatBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eef2ff',
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  flatBannerText: { fontSize: 14, fontWeight: '700', color: '#3730a3' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, elevation: 2 },
  hint: { fontSize: 12, color: '#6c757d', marginBottom: 14, lineHeight: 17 },
  label: { fontSize: 13, fontWeight: '600', color: '#495057', marginBottom: 6, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderColor: '#dee2e6',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#2c3e50',
    backgroundColor: '#fff',
  },
  textArea: { height: 72, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  chipsRow: { marginBottom: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#dee2e6',
    marginRight: 8,
  },
  chipSelected: { backgroundColor: '#667eea', borderColor: '#667eea' },
  chipText: { fontSize: 12, color: '#495057', fontWeight: '500' },
  chipTextSelected: { color: '#fff' },
  footer: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dee2e6',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 15, fontWeight: '600', color: '#6c757d' },
  submitBtn: {
    flex: 2,
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#667eea',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
