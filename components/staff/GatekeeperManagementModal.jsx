import { Ionicons } from '@expo/vector-icons';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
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
import { auth, db } from '../../config/firebase';

const BACKEND_URL =
  process.env.EXPO_PUBLIC_CLOUDINARY_BACKEND_URL ||
  process.env.EXPO_PUBLIC_RENDER_BACKEND_URL ||
  '';

export default function GatekeeperManagementModal({ visible, onClose }) {
  const [gatekeepers, setGatekeepers] = useState([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return undefined;
    const q = query(collection(db, 'users'), where('userType', '==', 'gatekeeper'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ uid: d.id, ...d.data() }));
        setGatekeepers(list);
      },
      (err) => console.error('Error loading gatekeepers:', err)
    );
    return unsub;
  }, [visible]);

  const handleCreate = async () => {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert('Validation', 'Name, email, and password are required.');
      return;
    }
    if (!BACKEND_URL) {
      Alert.alert(
        'Backend Required',
        'Set EXPO_PUBLIC_CLOUDINARY_BACKEND_URL and start the backend server to create Firebase Auth accounts.'
      );
      return;
    }

    setBusy(true);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch(`${BACKEND_URL.replace(/\/$/, '')}/admin/createGatekeeper`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        Alert.alert('Error', json.error || 'Could not create gatekeeper');
        return;
      }
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      Alert.alert('Success', 'Gatekeeper account created.');
    } catch (error) {
      Alert.alert('Error', error?.message || 'Failed to create gatekeeper');
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (gk) => {
    const nextActive = gk.isActive === false;
    try {
      if (BACKEND_URL) {
        const idToken = await auth.currentUser.getIdToken();
        const res = await fetch(`${BACKEND_URL.replace(/\/$/, '')}/admin/toggleGatekeeperStatus`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ uid: gk.uid, isActive: nextActive }),
        });
        if (!res.ok) {
          const json = await res.json();
          Alert.alert('Error', json.error || 'Could not update status');
          return;
        }
      } else {
        await updateDoc(doc(db, 'users', gk.uid), { isActive: nextActive });
      }
    } catch (error) {
      Alert.alert('Error', error?.message || 'Failed to update status');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Manage Gatekeepers</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        <FlatList
          data={gatekeepers}
          keyExtractor={(item) => item.uid}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Add Gatekeeper Account</Text>
              <TextInput
                style={styles.input}
                placeholder="Full Name"
                value={name}
                onChangeText={setName}
              />
              <TextInput
                style={styles.input}
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TextInput
                style={styles.input}
                placeholder="Phone"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
              <TextInput
                style={styles.input}
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
              <TouchableOpacity
                style={[styles.createBtn, busy && { backgroundColor: '#adb5bd' }]}
                onPress={handleCreate}
                disabled={busy}
              >
                <Text style={styles.createBtnText}>
                  {busy ? 'Creating...' : 'Create Gatekeeper'}
                </Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => {
            const active = item.isActive !== false;
            return (
              <View style={styles.gkCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.gkName}>{item.name || 'Security Staff'}</Text>
                  <Text style={styles.gkMeta}>{item.email}</Text>
                  {item.phone ? <Text style={styles.gkMeta}>{item.phone}</Text> : null}
                </View>
                <TouchableOpacity
                  style={[
                    styles.statusBtn,
                    { backgroundColor: active ? '#fee2e2' : '#dcfce7' },
                  ]}
                  onPress={() => handleToggle(item)}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: active ? '#b91c1c' : '#15803d',
                    }}
                  >
                    {active ? 'Deactivate' : 'Activate'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          }}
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
  list: { padding: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 1,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 10 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    marginBottom: 10,
  },
  createBtn: {
    backgroundColor: '#667eea',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  createBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  gkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    elevation: 1,
  },
  gkName: { fontSize: 15, fontWeight: '700', color: '#1e293b' },
  gkMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  statusBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
});
