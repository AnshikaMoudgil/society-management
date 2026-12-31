import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { amenitiesService } from '../../services/amenitiesService';

export default function ParkingManagementModal({ visible, onClose, parkingSlots, userData }) {
  const [newSlot, setNewSlot] = useState('');
  const [busy, setBusy] = useState(false);

  const available = parkingSlots.filter((s) => s.status === 'available').length;
  const occupied = parkingSlots.filter((s) => s.status === 'occupied').length;

  const handleAddSlot = async () => {
    if (!newSlot.trim()) {
      Alert.alert('Validation', 'Enter a slot identifier (e.g., P-11)');
      return;
    }
    setBusy(true);
    try {
      const res = await amenitiesService.addParkingSlot(newSlot, 'parking', userData);
      if (res.success) {
        setNewSlot('');
      } else {
        Alert.alert('Error', res.error || 'Could not add parking slot');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRelease = (slot) => {
    Alert.alert(
      'Release Parking Slot',
      `Release ${slot.slotNumber} assigned to ${slot.assignedToName || 'Resident'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Release',
          style: 'destructive',
          onPress: async () => {
            const res = await amenitiesService.releaseParkingSlot(slot.slotNumber, userData);
            if (!res.success) {
              Alert.alert('Error', res.error || 'Failed to release slot');
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Extra Parking Management</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{parkingSlots.length}</Text>
            <Text style={styles.statLbl}>Total Slots</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statVal, { color: '#15803d' }]}>{available}</Text>
            <Text style={styles.statLbl}>Available</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statVal, { color: '#b91c1c' }]}>{occupied}</Text>
            <Text style={styles.statLbl}>Occupied</Text>
          </View>
        </View>

        <View style={styles.addRow}>
          <TextInput
            style={styles.input}
            placeholder="Add slot (e.g., P-11)"
            value={newSlot}
            onChangeText={setNewSlot}
            autoCapitalize="characters"
          />
          <TouchableOpacity
            style={[styles.addBtn, busy && { backgroundColor: '#adb5bd' }]}
            onPress={handleAddSlot}
            disabled={busy}
          >
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={parkingSlots}
          keyExtractor={(item) => item.id || item.slotNumber}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isOccupied = item.status === 'occupied';
            return (
              <View style={styles.slotCard}>
                <View style={styles.slotLeft}>
                  <View
                    style={[
                      styles.slotBadge,
                      { backgroundColor: isOccupied ? '#fee2e2' : '#dcfce7' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.slotNumber,
                        { color: isOccupied ? '#b91c1c' : '#15803d' },
                      ]}
                    >
                      {item.slotNumber}
                    </Text>
                  </View>
                  <View style={styles.slotInfo}>
                    <Text style={styles.slotStatus}>
                      {isOccupied ? 'Occupied' : 'Available'}
                    </Text>
                    {isOccupied ? (
                      <Text style={styles.slotAssignee}>
                        {item.assignedToName || 'Resident'}
                        {item.tower || item.flatNumber
                          ? ` (${item.tower}-${item.flatNumber})`
                          : ''}
                      </Text>
                    ) : (
                      <Text style={styles.slotAssignee}>Ready for assignment</Text>
                    )}
                  </View>
                </View>
                {isOccupied && (
                  <TouchableOpacity
                    style={styles.releaseBtn}
                    onPress={() => handleRelease(item)}
                  >
                    <Text style={styles.releaseBtnText}>Release</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.empty}>
              No parking slots configured yet. Add a slot above or initialize default facilities.
            </Text>
          }
        />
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
  statsRow: { flexDirection: 'row', gap: 10, padding: 16 },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    elevation: 1,
  },
  statVal: { fontSize: 20, fontWeight: 'bold', color: '#1e293b' },
  statLbl: { fontSize: 11, color: '#64748b', marginTop: 2 },
  addRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 12 },
  input: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#667eea',
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  listContent: { padding: 16, paddingBottom: 30 },
  slotCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    elevation: 1,
  },
  slotLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  slotBadge: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  slotNumber: { fontSize: 15, fontWeight: 'bold' },
  slotInfo: { flex: 1 },
  slotStatus: { fontSize: 14, fontWeight: '700', color: '#1e293b' },
  slotAssignee: { fontSize: 12, color: '#64748b', marginTop: 2 },
  releaseBtn: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  releaseBtnText: { color: '#b91c1c', fontSize: 12, fontWeight: '700' },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 30 },
});
