import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { membersService } from '../../services/membersService';

const FILTERS = [
  { id: 'all_flats', label: 'All Flats' },
  { id: 'occupied', label: 'Occupied' },
  { id: 'vacant', label: 'Vacant' },
  { id: 'multi_resident', label: 'Multi-Resident' },
  { id: 'linked', label: 'Linked Accounts' },
  { id: 'pending', label: 'Unlinked / Pending' },
];

export default function FlatsManagementModal({ onClose }) {
  const [filter, setFilter] = useState('all_flats');
  const [flats, setFlats] = useState([]);
  const [members, setMembers] = useState([]);
  const [newTower, setNewTower] = useState('');
  const [newFlatNumber, setNewFlatNumber] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadMembers = async () => {
    const res = await membersService.getAllMembers();
    if (res.success) setMembers(res.data);
  };

  useEffect(() => {
    const unsubFlats = membersService.subscribeToFlats(setFlats);
    loadMembers();
    return () => unsubFlats();
  }, []);

  const handleCreateFlat = async () => {
    if (!newTower.trim() || !newFlatNumber.trim()) {
      Alert.alert('Validation', 'Enter both Tower and Flat Number.');
      return;
    }
    const res = await membersService.createOrUpdateFlat({
      tower: newTower.trim(),
      flatNumber: newFlatNumber.trim(),
      occupancyStatus: 'vacant',
    });
    if (res.success) {
      setNewTower('');
      setNewFlatNumber('');
      Alert.alert('Saved', `Flat ${res.id.replace('__', '-')} is ready.`);
    } else {
      Alert.alert('Error', res.error || 'Could not create flat');
    }
  };

  const handleLinkMember = async (member) => {
    setBusyId(member.id);
    try {
      const res = await membersService.linkMemberToAccount(member.id, member.email);
      if (res.success && res.linked) {
        Alert.alert('Linked', `Linked ${member.name} to Firebase UID ${res.uid}.`);
        loadMembers();
      } else if (res.success && !res.linked) {
        Alert.alert(
          'Pending Registration',
          `No Firebase Auth account found for ${member.email}. Status remains pending until the resident registers.`
        );
        loadMembers();
      } else {
        Alert.alert('Error', res.error || 'Could not link account');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleUnlink = (member, deactivate) => {
    Alert.alert(
      deactivate ? 'Move Out & Deactivate' : 'Unlink Account',
      deactivate
        ? `Mark ${member.name} as moved out (inactive) and remove from flat ${member.tower}-${member.flatNumber}? Historical records will be preserved.`
        : `Unlink Firebase account from ${member.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: 'destructive',
          onPress: async () => {
            setBusyId(member.id);
            try {
              const res = await membersService.unlinkMemberFromFlat(member.id, deactivate);
              if (res.success) {
                Alert.alert('Updated', 'Member-flat association updated.');
                loadMembers();
              } else {
                Alert.alert('Error', res.error || 'Operation failed');
              }
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  };

  const isFlatTab = ['all_flats', 'occupied', 'vacant', 'multi_resident'].includes(filter);

  const listData = useMemo(() => {
    if (filter === 'all_flats') return flats;
    if (filter === 'occupied') return flats.filter((f) => f.occupancyStatus === 'occupied');
    if (filter === 'vacant') return flats.filter((f) => f.occupancyStatus !== 'occupied');
    if (filter === 'multi_resident') {
      return flats.filter((f) => (f.residentUids?.length || 0) > 1 || (f.memberIds?.length || 0) > 1);
    }
    if (filter === 'linked') return members.filter((m) => m.linkStatus === 'linked' || Boolean(m.residentUid));
    return members.filter((m) => m.linkStatus !== 'linked' && !m.residentUid);
  }, [filter, flats, members]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Flats & Account Linking</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color="#666" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={listData}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View>
            <View style={styles.createBox}>
              <Text style={styles.sectionTitle}>Create / Register Flat</Text>
              <View style={styles.row}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Tower (e.g. A)"
                  value={newTower}
                  onChangeText={setNewTower}
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Flat (e.g. 204)"
                  value={newFlatNumber}
                  onChangeText={setNewFlatNumber}
                />
                <TouchableOpacity style={styles.addBtn} onPress={handleCreateFlat}>
                  <Ionicons name="add" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersRow}
            >
              {FILTERS.map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={[styles.chip, filter === f.id && styles.chipActive]}
                  onPress={() => setFilter(f.id)}
                >
                  <Text style={[styles.chipText, filter === f.id && styles.chipTextActive]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => {
          if (isFlatTab) {
            const occupied = item.occupancyStatus === 'occupied';
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>
                    Tower {item.tower} - Flat {item.flatNumber}
                  </Text>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: occupied ? '#dcfce7' : '#f1f5f9' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        { color: occupied ? '#15803d' : '#64748b' },
                      ]}
                    >
                      {occupied ? 'Occupied' : 'Vacant'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.meta}>
                  Members: {item.memberIds?.length || 0} • Linked Accounts: {item.residentUids?.length || 0}
                </Text>
                {item.ownerName ? <Text style={styles.meta}>Primary: {item.ownerName}</Text> : null}
              </View>
            );
          }

          const linked = item.linkStatus === 'linked' || Boolean(item.residentUid);
          const busy = busyId === item.id;
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: linked ? '#dcfce7' : '#fef3c7' },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      { color: linked ? '#15803d' : '#d97706' },
                    ]}
                  >
                    {linked ? 'Linked' : item.linkStatus || 'Pending'}
                  </Text>
                </View>
              </View>
              <Text style={styles.meta}>
                {item.email} • {item.tower}-{item.flatNumber} ({item.memberType || 'owner'})
              </Text>
              {item.residentUid ? (
                <Text style={styles.uidText}>UID: {item.residentUid}</Text>
              ) : null}

              <View style={styles.actionsRow}>
                {!linked && (
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#667eea' }]}
                    disabled={busy}
                    onPress={() => handleLinkMember(item)}
                  >
                    <Text style={styles.actionText}>
                      {busy ? 'Checking...' : 'Link Firebase Account'}
                    </Text>
                  </TouchableOpacity>
                )}
                {linked && (
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#f59e0b' }]}
                    disabled={busy}
                    onPress={() => handleUnlink(item, false)}
                  >
                    <Text style={styles.actionText}>Unlink</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#dc3545' }]}
                  disabled={busy}
                  onPress={() => handleUnlink(item, true)}
                >
                  <Text style={styles.actionText}>Move Out</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>No records found.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#1e293b' },
  closeBtn: { padding: 4 },
  list: { padding: 16 },
  createBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    elevation: 1,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#1e293b', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  },
  addBtn: {
    backgroundColor: '#667eea',
    padding: 10,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filtersRow: { gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  chipActive: { backgroundColor: '#667eea', borderColor: '#667eea' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#fff' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1e293b', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  meta: { fontSize: 12, color: '#475569', marginTop: 4 },
  uidText: { fontSize: 11, color: '#64748b', marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  actionText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 30 },
});
