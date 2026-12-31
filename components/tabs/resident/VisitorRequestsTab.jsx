import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { buildFlatKey } from '../../../services/membersService';
import { getAuthorizedImageUrl } from '../../../services/storageService';
import {
  VISITOR_STATUS,
  VISITOR_STATUS_META,
  visitorsService
} from '../../../services/visitorsService';
import PreRegisterVisitorModal from '../../visitors/PreRegisterVisitorModal';
import VisitorDetailsModal from '../../visitors/VisitorDetailsModal';

const RESIDENT_FILTERS = [
  { id: 'pending', label: 'Pending' },
  { id: 'pre_registered', label: 'Pre-Registered' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'history', label: 'History' },
];

function VisitorAvatar({ photoPath }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    let active = true;
    if (photoPath) {
      getAuthorizedImageUrl(photoPath).then((res) => {
        if (active) setUrl(res);
      });
    } else {
      setUrl(null);
    }
    return () => {
      active = false;
    };
  }, [photoPath]);

  if (!url) {
    return (
      <View style={styles.avatarPlaceholder}>
        <Ionicons name="person" size={24} color="#667eea" />
      </View>
    );
  }

  return <Image source={{ uri: url }} style={styles.avatarImage} />;
}

export default function VisitorRequestsTab({ userData, onOpenPreRegister }) {
  const [visitors, setVisitors] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);
  const [selectedVisitor, setSelectedVisitor] = useState(null);
  const [detailsVisible, setDetailsVisible] = useState(false);
  const [preRegVisible, setPreRegVisible] = useState(false);

  const flatKey = buildFlatKey(userData?.tower, userData?.flatNumber);

  useEffect(() => {
    setLoading(true);
    const unsubVisitors = visitorsService.subscribeToFlatVisitors(
      flatKey,
      (list) => {
        setVisitors(list);
        setLoading(false);
      },
      () => setLoading(false)
    );

    const unsubNotifs = visitorsService.subscribeToNotifications(
      { targetType: 'resident', flatKey },
      (items) => setNotifications(items.filter((n) => !n.read)),
      () => {}
    );

    return () => {
      unsubVisitors();
      unsubNotifs();
    };
  }, [flatKey]);

  const filteredVisitors = useMemo(() => {
    return visitors.filter((v) => {
      if (selectedFilter === 'pending') {
        return v.status === VISITOR_STATUS.PENDING_APPROVAL;
      }
      if (selectedFilter === 'pre_registered') {
        return (
          v.status === VISITOR_STATUS.PRE_REGISTERED ||
          v.status === VISITOR_STATUS.AWAITING_ARRIVAL
        );
      }
      if (selectedFilter === 'approved') {
        return v.status === VISITOR_STATUS.APPROVED || v.status === VISITOR_STATUS.CHECKED_IN;
      }
      if (selectedFilter === 'rejected') {
        return v.status === VISITOR_STATUS.REJECTED;
      }
      return true;
    });
  }, [visitors, selectedFilter]);

  const pendingCount = useMemo(
    () => visitors.filter((v) => v.status === VISITOR_STATUS.PENDING_APPROVAL).length,
    [visitors]
  );

  const handleDecision = (visitor, decision) => {
    if (decision === 'rejected') {
      Alert.alert(
        'Reject Visitor Entry',
        `Are you sure you want to reject entry for ${visitor.name}? Security will not be able to check this visitor in.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Reject Entry',
            style: 'destructive',
            onPress: () => executeDecision(visitor.id, 'rejected'),
          },
        ]
      );
    } else {
      executeDecision(visitor.id, 'approved');
    }
  };

  const executeDecision = async (visitorId, decision) => {
    setSubmittingId(visitorId);
    try {
      const res = await visitorsService.respondToVisitorApproval(visitorId, decision, userData);
      if (res.success) {
        Alert.alert(
          decision === 'approved' ? 'Entry Approved' : 'Entry Rejected',
          `Your decision has been recorded and sent to Security.`
        );
      } else {
        Alert.alert('Unable to Update', res.error || 'Could not record your decision');
      }
    } finally {
      setSubmittingId(null);
    }
  };

  const formatTime = (ts) => {
    if (!ts?.seconds) return 'N/A';
    return new Date(ts.seconds * 1000).toLocaleString();
  };

  const renderCard = ({ item }) => {
    const meta = VISITOR_STATUS_META[item.status] || {
      label: item.status || 'Unknown',
      color: '#6b7280',
      bg: '#f3f4f6',
    };
    const isPending = item.status === VISITOR_STATUS.PENDING_APPROVAL;
    const isBusy = submittingId === item.id;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => {
          setSelectedVisitor(item);
          setDetailsVisible(true);
        }}
        activeOpacity={0.85}
      >
        <View style={styles.cardTop}>
          <VisitorAvatar photoPath={item.visitorPhotoPath} />
          <View style={styles.cardInfo}>
            <View style={styles.cardTitleRow}>
              <Text style={styles.visitorName}>{item.name}</Text>
              <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
              </View>
            </View>
            <Text style={styles.subText}>{item.phone} • {item.purpose}</Text>
            <Text style={styles.subText}>
              Source: {item.registrationSource === 'resident_preregistration' ? 'Pre-Registered' : 'Security Gate'} • ID: {item.idVerificationStatus || 'pending'}
            </Text>
            <Text style={styles.timeText}>
              {item.actualArrivalTime
                ? `Arrived: ${formatTime(item.actualArrivalTime)}`
                : item.expectedArrivalDate
                ? `Expected: ${item.expectedArrivalDate} ${item.expectedArrivalTime || ''}`
                : `Created: ${formatTime(item.createdAt)}`}
            </Text>
          </View>
        </View>

        {isPending && (
          <View style={styles.decisionRow}>
            <TouchableOpacity
              style={[styles.decisionBtn, styles.allowBtn]}
              disabled={isBusy}
              onPress={() => handleDecision(item, 'approved')}
            >
              <Ionicons name="checkmark-circle" size={18} color="#fff" />
              <Text style={styles.decisionText}>ALLOW ENTRY</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.decisionBtn, styles.rejectBtn]}
              disabled={isBusy}
              onPress={() => handleDecision(item, 'rejected')}
            >
              <Ionicons name="close-circle" size={18} color="#fff" />
              <Text style={styles.decisionText}>REJECT ENTRY</Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredVisitors}
        keyExtractor={(item) => item.id}
        renderItem={renderCard}
        ListHeaderComponent={
          <View>
            {notifications.length > 0 && (
              <View style={styles.notifBanner}>
                <Ionicons name="notifications" size={18} color="#92400e" />
                <Text style={styles.notifText} numberOfLines={2}>
                  {notifications[0].message}
                </Text>
                <TouchableOpacity
                  onPress={() => visitorsService.markNotificationRead(notifications[0].id)}
                >
                  <Ionicons name="close" size={18} color="#92400e" />
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.topActionRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Visitor Requests</Text>
                <Text style={styles.sectionSubtitle}>
                  {flatKey
                    ? `Tower ${userData?.tower} - Flat ${userData?.flatNumber} • ${pendingCount} pending`
                    : 'Tower/Flat not assigned — contact Admin'}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.preRegBtn, !flatKey && { backgroundColor: '#94a3b8' }]}
                disabled={!flatKey}
                onPress={() => (onOpenPreRegister ? onOpenPreRegister() : setPreRegVisible(true))}
              >
                <Ionicons name="person-add" size={16} color="#fff" />
                <Text style={styles.preRegBtnText}>Pre-Register</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersRow}
            >
              {RESIDENT_FILTERS.map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={[styles.filterChip, selectedFilter === f.id && styles.filterChipActive]}
                  onPress={() => setSelectedFilter(f.id)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selectedFilter === f.id && styles.filterChipTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="shield-checkmark-outline" size={52} color="#cbd5e1" />
            <Text style={styles.emptyText}>
              {loading
                ? 'Loading visitor requests...'
                : `No ${selectedFilter.replace('_', ' ')} visitor requests for your flat.`}
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
      />

      <VisitorDetailsModal
        visible={detailsVisible}
        onClose={() => setDetailsVisible(false)}
        visitor={selectedVisitor}
        userRole="secondary"
      />

      <PreRegisterVisitorModal
        visible={preRegVisible}
        onClose={() => setPreRegVisible(false)}
        userData={userData}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', paddingBottom: 80 },
  listContent: { padding: 16, paddingBottom: 30 },
  notifBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    gap: 8,
  },
  notifText: { flex: 1, fontSize: 12, color: '#92400e', fontWeight: '600' },
  topActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#1e293b' },
  sectionSubtitle: { fontSize: 12, color: '#64748b', marginTop: 2 },
  preRegBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#667eea',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  preRegBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  filtersRow: { gap: 8, marginBottom: 14 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterChipActive: { backgroundColor: '#667eea', borderColor: '#667eea' },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#fff' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    elevation: 2,
  },
  cardTop: { flexDirection: 'row', gap: 12 },
  avatarPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#eef2ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: { width: 54, height: 54, borderRadius: 27 },
  cardInfo: { flex: 1 },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  visitorName: { fontSize: 16, fontWeight: '700', color: '#1e293b', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  subText: { fontSize: 12, color: '#475569', marginTop: 3 },
  timeText: { fontSize: 11, color: '#64748b', marginTop: 4 },
  decisionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  decisionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
  },
  allowBtn: { backgroundColor: '#15803d' },
  rejectBtn: { backgroundColor: '#b91c1c' },
  decisionText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  emptyBox: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { fontSize: 14, color: '#64748b', marginTop: 10, textAlign: 'center' },
});
