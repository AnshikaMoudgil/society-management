import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import {
  VISITOR_STATUS,
  VISITOR_STATUS_META,
  visitorsService
} from '../../../../services/visitorsService';
import AddVisitorModal from '../../../visitors/AddVisitorModal';
import PreRegisterVisitorModal from '../../../visitors/PreRegisterVisitorModal';
import VisitorDetailsModal from '../../../visitors/VisitorDetailsModal';
import VisitorLogsModal from '../../../visitors/VisitorLogsModal';
import VisitorsHistoryModal from '../../../visitors/VisitorsHistoryModal';

const CATEGORIES = [
  { id: 'all', label: 'All Visitors' },
  { id: 'pre_registered', label: 'Pre-Registered' },
  { id: 'today_expected', label: "Today's Expected" },
  { id: 'pending_approval', label: 'Pending Approval' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'checked_in', label: 'Currently Inside' },
  { id: 'checked_out', label: 'Checked-Out' },
  { id: 'history', label: 'Visitor History' },
];

export default function VisitorsTab({ userData }) {
  const [visitors, setVisitors] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all'); // all | resident_preregistration | security_walkin
  const [dateFilter, setDateFilter] = useState('all'); // all | today
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [addVisitorModalVisible, setAddVisitorModalVisible] = useState(false);
  const [preRegisterModalVisible, setPreRegisterModalVisible] = useState(false);
  const [arrivalVisitor, setArrivalVisitor] = useState(null);
  const [visitorDetailsModalVisible, setVisitorDetailsModalVisible] = useState(false);
  const [visitorsHistoryModalVisible, setVisitorsHistoryModalVisible] = useState(false);
  const [visitorLogsModalVisible, setVisitorLogsModalVisible] = useState(false);
  const [selectedVisitor, setSelectedVisitor] = useState(null);

  useEffect(() => {
    setLoading(true);
    const unsubVisitors = visitorsService.subscribeToVisitors(
      (list) => {
        setVisitors(list);
        setLoading(false);
        setRefreshing(false);
      },
      () => {
        setLoading(false);
        setRefreshing(false);
      }
    );

    const unsubNotifs = visitorsService.subscribeToNotifications(
      { targetType: 'security_admin' },
      (items) => setNotifications(items.filter((n) => !n.read)),
      () => {}
    );

    return () => {
      unsubVisitors();
      unsubNotifs();
    };
  }, []);

  const visitorStats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return {
      totalVisitors: visitors.length,
      preRegistered: visitors.filter(
        (v) => v.status === VISITOR_STATUS.PRE_REGISTERED || v.status === VISITOR_STATUS.AWAITING_ARRIVAL
      ).length,
      pendingApproval: visitors.filter((v) => v.status === VISITOR_STATUS.PENDING_APPROVAL).length,
      currentlyCheckedIn: visitors.filter((v) => v.status === VISITOR_STATUS.CHECKED_IN).length,
      todayVisitors: visitors.filter((v) => {
        const ts = v.checkInTime || v.createdAt;
        return ts?.seconds && new Date(ts.seconds * 1000) >= today;
      }).length,
    };
  }, [visitors]);

  const filteredVisitors = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    return visitors.filter((v) => {
      if (selectedCategory === 'pre_registered') {
        if (v.status !== VISITOR_STATUS.PRE_REGISTERED && v.status !== VISITOR_STATUS.AWAITING_ARRIVAL) {
          return false;
        }
      } else if (selectedCategory === 'today_expected') {
        const isPre =
          v.status === VISITOR_STATUS.PRE_REGISTERED || v.status === VISITOR_STATUS.AWAITING_ARRIVAL;
        if (!isPre || (v.expectedArrivalDate && v.expectedArrivalDate !== todayStr)) {
          return false;
        }
      } else if (selectedCategory === 'pending_approval') {
        if (v.status !== VISITOR_STATUS.PENDING_APPROVAL) return false;
      } else if (selectedCategory === 'approved') {
        if (v.status !== VISITOR_STATUS.APPROVED) return false;
      } else if (selectedCategory === 'rejected') {
        if (v.status !== VISITOR_STATUS.REJECTED) return false;
      } else if (selectedCategory === 'checked_in') {
        if (v.status !== VISITOR_STATUS.CHECKED_IN) return false;
      } else if (selectedCategory === 'checked_out') {
        if (v.status !== VISITOR_STATUS.CHECKED_OUT) return false;
      }

      if (sourceFilter !== 'all' && v.registrationSource !== sourceFilter) {
        return false;
      }

      if (dateFilter === 'today') {
        const ts = v.checkInTime || v.createdAt;
        if (!ts?.seconds || new Date(ts.seconds * 1000) < todayStart) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matches =
          v.name?.toLowerCase().includes(q) ||
          v.phone?.toLowerCase().includes(q) ||
          v.flatNumber?.toLowerCase().includes(q) ||
          v.tower?.toLowerCase().includes(q) ||
          v.purpose?.toLowerCase().includes(q) ||
          v.ownerName?.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [visitors, selectedCategory, sourceFilter, dateFilter, searchQuery]);

  const handleRefresh = async () => {
    setRefreshing(true);
    const res = await visitorsService.getAllVisitors();
    if (res.success) setVisitors(res.data);
    setRefreshing(false);
  };

  const handleCheckIn = (visitor) => {
    Alert.alert('Check In Visitor', `Allow entry and check in ${visitor.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Check In',
        onPress: async () => {
          const result = await visitorsService.checkInVisitor(visitor.id, userData);
          if (result.success) {
            Alert.alert('Success', `${visitor.name} checked in.`);
          } else {
            Alert.alert('Cannot Check In', result.error || 'Failed to check in visitor');
          }
        },
      },
    ]);
  };

  const handleCheckOut = (visitor) => {
    Alert.alert('Check Out Visitor', `Check out ${visitor.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Check Out',
        onPress: async () => {
          const name =
            [userData?.firstName, userData?.lastName].filter(Boolean).join(' ').trim() ||
            userData?.name ||
            'Security';
          const result = await visitorsService.checkOutVisitor(visitor.id, {
            checkOutBy: name,
            securityStaffId: userData?.uid || null,
          });
          if (result.success) {
            Alert.alert('Success', 'Visitor checked out successfully');
          } else {
            Alert.alert('Error', result.error || 'Failed to check out visitor');
          }
        },
      },
    ]);
  };

  const handleResendApproval = async (visitor) => {
    const res = await visitorsService.resendApprovalRequest(visitor.id, userData);
    if (res.success) {
      Alert.alert('Sent', `Approval reminder sent to ${visitor.tower}-${visitor.flatNumber}.`);
    } else {
      Alert.alert('Error', res.error || 'Could not resend approval request');
    }
  };

  const formatTimestamp = (ts) => {
    if (!ts?.seconds) return 'N/A';
    return new Date(ts.seconds * 1000).toLocaleString();
  };

  const VisitorCard = ({ visitor }) => {
    const meta = VISITOR_STATUS_META[visitor.status] || {
      label: visitor.status || 'Unknown',
      color: '#6b7280',
      bg: '#f3f4f6',
    };
    const isPreReg = visitor.registrationSource === 'resident_preregistration';

    return (
      <TouchableOpacity
        style={styles.visitorCard}
        onPress={() => {
          setSelectedVisitor(visitor);
          setVisitorDetailsModalVisible(true);
        }}
        activeOpacity={0.85}
      >
        <View style={styles.visitorCardHeader}>
          <View style={styles.visitorInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.visitorName}>{visitor.name}</Text>
              {isPreReg && (
                <View style={styles.residentTag}>
                  <Text style={styles.residentTagText}>Registered by Resident</Text>
                </View>
              )}
            </View>
            <Text style={styles.visitorDetails}>
              {visitor.tower}-{visitor.flatNumber} • {visitor.ownerName || 'Resident'} • {visitor.phone}
            </Text>
            <Text style={styles.visitorPurpose}>{visitor.purpose}</Text>
            {visitor.expectedArrivalDate && (
              <Text style={styles.metaText}>
                Expected: {visitor.expectedArrivalDate} {visitor.expectedArrivalTime || ''}
              </Text>
            )}
            {visitor.approvedByName && (
              <Text style={styles.metaText}>
                {visitor.approvalStatus === 'rejected' ? 'Rejected' : 'Approved'} by {visitor.approvedByName}
              </Text>
            )}
          </View>

          <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
            <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
          </View>
        </View>

        <View style={styles.visitorCardFooter}>
          <Text style={styles.timeText}>
            {visitor.checkInTime
              ? `In: ${formatTimestamp(visitor.checkInTime)}`
              : visitor.actualArrivalTime
              ? `Arrived: ${formatTimestamp(visitor.actualArrivalTime)}`
              : `Reg: ${formatTimestamp(visitor.createdAt)}`}
          </Text>

          <View style={styles.actionRow}>
            {(visitor.status === VISITOR_STATUS.PRE_REGISTERED ||
              visitor.status === VISITOR_STATUS.AWAITING_ARRIVAL) && (
              <TouchableOpacity
                style={[styles.cardBtn, { backgroundColor: '#6f42c1' }]}
                onPress={() => {
                  setArrivalVisitor(visitor);
                  setAddVisitorModalVisible(true);
                }}
              >
                <Ionicons name="camera" size={14} color="#fff" />
                <Text style={styles.cardBtnText}>Verify Arrival</Text>
              </TouchableOpacity>
            )}

            {visitor.status === VISITOR_STATUS.PENDING_APPROVAL && (
              <TouchableOpacity
                style={[styles.cardBtn, { backgroundColor: '#d97706' }]}
                onPress={() => handleResendApproval(visitor)}
              >
                <Ionicons name="notifications" size={14} color="#fff" />
                <Text style={styles.cardBtnText}>Resend</Text>
              </TouchableOpacity>
            )}

            {visitor.status === VISITOR_STATUS.APPROVED && (
              <TouchableOpacity
                style={[styles.cardBtn, { backgroundColor: '#15803d' }]}
                onPress={() => handleCheckIn(visitor)}
              >
                <Ionicons name="log-in" size={14} color="#fff" />
                <Text style={styles.cardBtnText}>Check In</Text>
              </TouchableOpacity>
            )}

            {visitor.status === VISITOR_STATUS.CHECKED_IN && (
              <TouchableOpacity
                style={[styles.cardBtn, { backgroundColor: '#dc3545' }]}
                onPress={() => handleCheckOut(visitor)}
              >
                <Ionicons name="log-out" size={14} color="#fff" />
                <Text style={styles.cardBtnText}>Check Out</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#6c757d" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, mobile, flat, purpose..."
            placeholderTextColor="#8f9bb3"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color="#6c757d" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        data={filteredVisitors}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <VisitorCard visitor={item} />}
        ListHeaderComponent={
          <View>
            {notifications.length > 0 && (
              <View style={styles.notifBanner}>
                <Ionicons name="notifications" size={18} color="#1d4ed8" />
                <Text style={styles.notifBannerText} numberOfLines={2}>
                  {notifications[0].message}
                </Text>
                <TouchableOpacity
                  onPress={() => visitorsService.markNotificationRead(notifications[0].id)}
                >
                  <Ionicons name="close" size={18} color="#1d4ed8" />
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{visitorStats.preRegistered}</Text>
                <Text style={styles.statLabel}>Pre-Registered</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statValue, { color: '#d97706' }]}>
                  {visitorStats.pendingApproval}
                </Text>
                <Text style={styles.statLabel}>Pending</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statValue, { color: '#1d4ed8' }]}>
                  {visitorStats.currentlyCheckedIn}
                </Text>
                <Text style={styles.statLabel}>Inside</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statValue, { color: '#15803d' }]}>
                  {visitorStats.todayVisitors}
                </Text>
                <Text style={styles.statLabel}>Today</Text>
              </View>
            </View>

            <View style={styles.quickActionsRow}>
              <TouchableOpacity
                style={[styles.quickBtn, { backgroundColor: '#667eea' }]}
                onPress={() => {
                  setArrivalVisitor(null);
                  setAddVisitorModalVisible(true);
                }}
              >
                <Ionicons name="person-add" size={18} color="#fff" />
                <Text style={styles.quickBtnText}>Walk-In Visitor</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickBtn, { backgroundColor: '#6f42c1' }]}
                onPress={() => setPreRegisterModalVisible(true)}
              >
                <Ionicons name="calendar" size={18} color="#fff" />
                <Text style={styles.quickBtnText}>Pre-Register</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickBtn, { backgroundColor: '#28a745' }]}
                onPress={() => setVisitorsHistoryModalVisible(true)}
              >
                <Ionicons name="time" size={18} color="#fff" />
                <Text style={styles.quickBtnText}>History</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickBtn, { backgroundColor: '#f59e0b' }]}
                onPress={() => setVisitorLogsModalVisible(true)}
              >
                <Ionicons name="document-text" size={18} color="#fff" />
                <Text style={styles.quickBtnText}>Logs</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.categoriesScroll}
              contentContainerStyle={styles.categoriesContent}
            >
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.catChip,
                    selectedCategory === cat.id && styles.catChipActive,
                  ]}
                  onPress={() => setSelectedCategory(cat.id)}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      selectedCategory === cat.id && styles.catChipTextActive,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.subFiltersRow}>
              <TouchableOpacity
                style={[styles.subFilterChip, sourceFilter === 'resident_preregistration' && styles.subFilterActive]}
                onPress={() =>
                  setSourceFilter((prev) =>
                    prev === 'resident_preregistration' ? 'all' : 'resident_preregistration'
                  )
                }
              >
                <Text style={styles.subFilterText}>Source: Resident</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.subFilterChip, sourceFilter === 'security_walkin' && styles.subFilterActive]}
                onPress={() =>
                  setSourceFilter((prev) => (prev === 'security_walkin' ? 'all' : 'security_walkin'))
                }
              >
                <Text style={styles.subFilterText}>Source: Security</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.subFilterChip, dateFilter === 'today' && styles.subFilterActive]}
                onPress={() => setDateFilter((prev) => (prev === 'today' ? 'all' : 'today'))}
              >
                <Text style={styles.subFilterText}>Today Only</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.resultsCount}>
              {filteredVisitors.length} visitor{filteredVisitors.length !== 1 ? 's' : ''}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={54} color="#c5cee0" />
            <Text style={styles.emptyTitle}>
              {loading ? 'Loading visitors...' : 'No visitors match the selected filter'}
            </Text>
          </View>
        }
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
        contentContainerStyle={styles.listContent}
      />

      <AddVisitorModal
        visible={addVisitorModalVisible}
        preRegisteredVisitor={arrivalVisitor}
        onClose={() => {
          setAddVisitorModalVisible(false);
          setArrivalVisitor(null);
        }}
        onSuccess={() => {
          setAddVisitorModalVisible(false);
          setArrivalVisitor(null);
        }}
        userData={userData}
      />

      <VisitorDetailsModal
        visible={visitorDetailsModalVisible}
        onClose={() => setVisitorDetailsModalVisible(false)}
        visitor={selectedVisitor}
        userRole={userData?.userType || 'primary'}
        onCheckIn={handleCheckIn}
        onCheckOut={handleCheckOut}
        onVerifyArrival={(v) => {
          setArrivalVisitor(v);
          setAddVisitorModalVisible(true);
        }}
        onResendApproval={handleResendApproval}
      />

      <PreRegisterVisitorModal
        visible={preRegisterModalVisible}
        onClose={() => setPreRegisterModalVisible(false)}
        userData={userData}
      />

      <VisitorsHistoryModal
        visible={visitorsHistoryModalVisible}
        onClose={() => setVisitorsHistoryModalVisible(false)}
        userData={userData}
        onCheckOut={handleCheckOut}
      />

      <VisitorLogsModal
        visible={visitorLogsModalVisible}
        onClose={() => setVisitorLogsModalVisible(false)}
        userData={userData}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa', paddingBottom: 80 },
  searchContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f3f5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, color: '#2c3e50' },
  listContent: { padding: 14, paddingBottom: 30 },
  notifBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dbeafe',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    gap: 8,
  },
  notifBannerText: { flex: 1, fontSize: 12, color: '#1e3a8a', fontWeight: '600' },
  statsGrid: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
    elevation: 1,
  },
  statValue: { fontSize: 18, fontWeight: 'bold', color: '#6f42c1' },
  statLabel: { fontSize: 11, color: '#6c757d', marginTop: 2 },
  quickActionsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  categoriesScroll: { marginBottom: 10 },
  categoriesContent: { gap: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  catChipActive: { backgroundColor: '#667eea', borderColor: '#667eea' },
  catChipText: { fontSize: 12, color: '#495057', fontWeight: '600' },
  catChipTextActive: { color: '#fff' },
  subFiltersRow: { flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' },
  subFilterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: '#e9ecef',
  },
  subFilterActive: { backgroundColor: '#c7d2fe' },
  subFilterText: { fontSize: 11, color: '#2c3e50', fontWeight: '600' },
  resultsCount: { fontSize: 12, color: '#6c757d', marginBottom: 8, fontWeight: '600' },
  visitorCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 2,
  },
  visitorCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  visitorInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  visitorName: { fontSize: 16, fontWeight: 'bold', color: '#2c3e50' },
  residentTag: { backgroundColor: '#f3e8ff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  residentTagText: { fontSize: 10, fontWeight: '700', color: '#6f42c1' },
  visitorDetails: { fontSize: 13, color: '#6c757d', marginBottom: 2 },
  visitorPurpose: { fontSize: 13, color: '#495057', fontWeight: '500' },
  metaText: { fontSize: 11, color: '#6c757d', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '700' },
  visitorCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f3f5',
  },
  timeText: { fontSize: 11, color: '#6c757d', flex: 1 },
  actionRow: { flexDirection: 'row', gap: 8 },
  cardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  cardBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 15, color: '#6c757d', marginTop: 10 },
});
