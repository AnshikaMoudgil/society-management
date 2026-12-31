import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { amenitiesService, REQUEST_STATUS_META } from '../../../../services/amenitiesService';
import AdminRequestReviewModal from '../../../amenities/AdminRequestReviewModal';
import FacilityFormModal from '../../../amenities/FacilityFormModal';
import ParkingManagementModal from '../../../amenities/ParkingManagementModal';

const REQUEST_FILTERS = ['All', 'Pending', 'Approved', 'Rejected', 'Cancelled', 'Completed'];

export default function AmenitiesTab({ userData }) {
  const [section, setSection] = useState('requests'); // requests | facilities | bookings | memberships
  const [requestFilter, setRequestFilter] = useState('Pending');

  const [facilities, setFacilities] = useState([]);
  const [requests, setRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [parkingSlots, setParkingSlots] = useState([]);
  const [memberships, setMemberships] = useState([]);

  const [facilityModalVisible, setFacilityModalVisible] = useState(false);
  const [editingFacility, setEditingFacility] = useState(null);
  const [parkingModalVisible, setParkingModalVisible] = useState(false);
  const [reviewRequest, setReviewRequest] = useState(null);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    const u1 = amenitiesService.subscribeToFacilities(false, setFacilities);
    const u2 = amenitiesService.subscribeToRequests(userData, setRequests);
    const u3 = amenitiesService.subscribeToBookings(userData, setBookings);
    const u4 = amenitiesService.subscribeToParkingSlots(setParkingSlots);
    const u5 = amenitiesService.subscribeToGymMemberships(userData, setMemberships);

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }, [userData]);

  const stats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      totalFacilities: facilities.length,
      activeFacilities: facilities.filter((f) => f.isActive).length,
      pendingRequests: requests.filter((r) => r.status === 'Pending').length,
      approvedBookings: bookings.filter((b) => b.status === 'Approved').length,
      rejectedRequests: requests.filter((r) => r.status === 'Rejected').length,
      availableParking: parkingSlots.filter((s) => s.status === 'available').length,
      occupiedParking: parkingSlots.filter((s) => s.status === 'occupied').length,
      activeGym: memberships.filter((m) => m.status === 'active').length,
      upcomingBookings: bookings.filter((b) => b.status === 'Approved' && b.bookingDate >= today).length,
    };
  }, [facilities, requests, bookings, parkingSlots, memberships]);

  const filteredRequests = useMemo(() => {
    if (requestFilter === 'All') return requests;
    return requests.filter((r) => r.status === requestFilter);
  }, [requests, requestFilter]);

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const res = await amenitiesService.seedDefaultFacilities(userData);
      if (res.success) {
        Alert.alert(
          'Initialized',
          res.createdCount > 0
            ? `Added ${res.createdCount} default society facilities and parking slots.`
            : 'All default facilities are already configured.'
        );
      } else {
        Alert.alert('Error', res.error || 'Could not initialize facilities');
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleFacility = (fac) => {
    const nextState = !fac.isActive;
    Alert.alert(
      nextState ? 'Enable Facility' : 'Disable / Archive Facility',
      nextState
        ? `Make ${fac.name} visible to residents?`
        : `Disable ${fac.name}? Existing booking history will be preserved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: nextState ? 'Enable' : 'Disable',
          onPress: () => amenitiesService.toggleFacilityActive(fac.id, nextState, userData),
        },
      ]
    );
  };

  const activeData =
    section === 'requests'
      ? filteredRequests
      : section === 'facilities'
      ? facilities
      : section === 'bookings'
      ? bookings
      : memberships;

  return (
    <View style={styles.container}>
      <FlatList
        data={activeData}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            <Text style={styles.pageTitle}>Manage Amenities & Bookings</Text>

            <View style={styles.statsGrid}>
              <View style={styles.statBox}>
                <Text style={styles.statVal}>{stats.activeFacilities}/{stats.totalFacilities}</Text>
                <Text style={styles.statLbl}>Active Facilities</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statVal, { color: '#d97706' }]}>{stats.pendingRequests}</Text>
                <Text style={styles.statLbl}>Pending Requests</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statVal, { color: '#15803d' }]}>
                  {stats.availableParking}/{stats.availableParking + stats.occupiedParking}
                </Text>
                <Text style={styles.statLbl}>Free Parking</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statVal, { color: '#1d4ed8' }]}>{stats.upcomingBookings}</Text>
                <Text style={styles.statLbl}>Upcoming</Text>
              </View>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#667eea' }]}
                onPress={() => {
                  setEditingFacility(null);
                  setFacilityModalVisible(true);
                }}
              >
                <Ionicons name="add-circle" size={16} color="#fff" />
                <Text style={styles.actionBtnText}>Add Facility</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#11998e' }]}
                onPress={() => setParkingModalVisible(true)}
              >
                <Ionicons name="car" size={16} color="#fff" />
                <Text style={styles.actionBtnText}>Parking ({stats.availableParking} Free)</Text>
              </TouchableOpacity>
            </View>

            {facilities.length === 0 && (
              <TouchableOpacity
                style={styles.seedBtn}
                onPress={handleSeedDefaults}
                disabled={seeding}
              >
                <Ionicons name="sparkles" size={18} color="#fff" />
                <Text style={styles.seedBtnText}>
                  {seeding ? 'Initializing...' : 'Initialize 10 Default Society Facilities & P-01..P-10'}
                </Text>
              </TouchableOpacity>
            )}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsRow}
            >
              {[
                { id: 'requests', label: `Requests (${requests.length})` },
                { id: 'facilities', label: `Facilities (${facilities.length})` },
                { id: 'bookings', label: `Bookings (${bookings.length})` },
                { id: 'memberships', label: `Gym (${stats.activeGym} Active)` },
              ].map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.tabChip, section === t.id && styles.tabChipActive]}
                  onPress={() => setSection(t.id)}
                >
                  <Text style={[styles.tabText, section === t.id && styles.tabTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {section === 'requests' && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filtersRow}
              >
                {REQUEST_FILTERS.map((f) => (
                  <TouchableOpacity
                    key={f}
                    style={[styles.filterChip, requestFilter === f && styles.filterChipActive]}
                    onPress={() => setRequestFilter(f)}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        requestFilter === f && styles.filterTextActive,
                      ]}
                    >
                      {f}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        }
        renderItem={({ item }) => {
          if (section === 'requests') {
            const meta = REQUEST_STATUS_META[item.status] || { color: '#475569', bg: '#f1f5f9' };
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => setReviewRequest(item)}
                activeOpacity={0.85}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>{item.facilityName}</Text>
                  <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.badgeText, { color: meta.color }]}>{item.status}</Text>
                  </View>
                </View>
                <Text style={styles.cardSub}>
                  {item.residentName} ({item.tower || '-'}-{item.flatNumber || '-'})
                </Text>
                <Text style={styles.cardSub}>
                  Date: {item.requestedDate}
                  {item.requestedTimeSlot ? ` • ${item.requestedTimeSlot}` : ''}
                </Text>
                {item.allocationDetails?.slotNumber && (
                  <Text style={styles.allocText}>
                    Assigned Parking: {item.allocationDetails.slotNumber}
                  </Text>
                )}
              </TouchableOpacity>
            );
          }

          if (section === 'facilities') {
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: item.isActive ? '#dcfce7' : '#fee2e2' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        { color: item.isActive ? '#15803d' : '#b91c1c' },
                      ]}
                    >
                      {item.isActive ? 'Active' : 'Disabled'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.cardSub}>
                  Capacity: {item.capacity} • {item.charges > 0 ? `₹${item.charges}` : 'Free'}
                </Text>
                <Text style={styles.cardSub}>{item.operatingHours}</Text>
                <View style={styles.facActions}>
                  <TouchableOpacity
                    style={styles.smallBtn}
                    onPress={() => {
                      setEditingFacility(item);
                      setFacilityModalVisible(true);
                    }}
                  >
                    <Text style={styles.smallBtnText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.smallBtn, { backgroundColor: '#f1f5f9' }]}
                    onPress={() => handleToggleFacility(item)}
                  >
                    <Text style={styles.smallBtnText}>
                      {item.isActive ? 'Disable' : 'Enable'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }

          if (section === 'bookings') {
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>{item.facilityName}</Text>
                  <Text style={styles.allocText}>{item.status}</Text>
                </View>
                <Text style={styles.cardSub}>
                  {item.residentName} ({item.tower || '-'}-{item.flatNumber || '-'})
                </Text>
                <Text style={styles.cardSub}>
                  {item.bookingDate} {item.timeSlot || ''}
                </Text>
                {item.allocationDetails?.slotNumber && (
                  <Text style={styles.allocText}>
                    Parking: {item.allocationDetails.slotNumber}
                  </Text>
                )}
                {item.allocationDetails?.roomNumber && (
                  <Text style={styles.allocText}>
                    Room: {item.allocationDetails.roomNumber}
                  </Text>
                )}
              </View>
            );
          }

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>{item.residentName}</Text>
                <Text style={styles.allocText}>{item.status}</Text>
              </View>
              <Text style={styles.cardSub}>
                Plan: {item.membershipType} • {item.startDate} → {item.expiryDate}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.empty}>No records in this section yet.</Text>
        }
      />

      <FacilityFormModal
        visible={facilityModalVisible}
        onClose={() => setFacilityModalVisible(false)}
        facility={editingFacility}
        userData={userData}
      />

      <ParkingManagementModal
        visible={parkingModalVisible}
        onClose={() => setParkingModalVisible(false)}
        parkingSlots={parkingSlots}
        userData={userData}
      />

      <AdminRequestReviewModal
        visible={Boolean(reviewRequest)}
        onClose={() => setReviewRequest(null)}
        request={reviewRequest}
        parkingSlots={parkingSlots}
        userData={userData}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', paddingBottom: 80 },
  listContent: { padding: 16, paddingBottom: 30 },
  pageTitle: { fontSize: 19, fontWeight: '700', color: '#1e293b', marginBottom: 12 },
  statsGrid: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statBox: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
    elevation: 1,
  },
  statVal: { fontSize: 16, fontWeight: 'bold', color: '#1e293b' },
  statLbl: { fontSize: 10, color: '#64748b', marginTop: 2, textAlign: 'center' },
  actionsRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
  },
  actionBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  seedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#7c3aed',
    paddingVertical: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  seedBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  tabsRow: { gap: 8, marginBottom: 10 },
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  tabChipActive: { backgroundColor: '#667eea', borderColor: '#667eea' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  tabTextActive: { color: '#fff' },
  filtersRow: { gap: 8, marginBottom: 12 },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
  },
  filterChipActive: { backgroundColor: '#c7d2fe' },
  filterText: { fontSize: 11, fontWeight: '600', color: '#1e293b' },
  filterTextActive: { color: '#3730a3' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1e293b', flex: 1 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  cardSub: { fontSize: 12, color: '#475569', marginTop: 2 },
  allocText: { fontSize: 12, fontWeight: '700', color: '#15803d', marginTop: 4 },
  facActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  smallBtn: {
    backgroundColor: '#eef2ff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallBtnText: { fontSize: 12, fontWeight: '700', color: '#3730a3' },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 30 },
});
