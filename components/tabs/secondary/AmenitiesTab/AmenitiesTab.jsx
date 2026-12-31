import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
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
import AmenityRequestModal from '../../../amenities/AmenityRequestModal';

export default function AmenitiesTab({ userData }) {
  const [section, setSection] = useState('facilities'); // facilities | requests | history
  const [facilities, setFacilities] = useState([]);
  const [requests, setRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [selectedFacility, setSelectedFacility] = useState(null);

  useEffect(() => {
    const u1 = amenitiesService.subscribeToFacilities(true, setFacilities);
    const u2 = amenitiesService.subscribeToRequests(userData, setRequests);
    const u3 = amenitiesService.subscribeToBookings(userData, setBookings);
    const u4 = amenitiesService.subscribeToGymMemberships(userData, setMemberships);

    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [userData]);

  const handleCancelRequest = (reqItem) => {
    Alert.alert('Cancel Request', `Cancel your pending request for ${reqItem.facilityName}?`, [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          const res = await amenitiesService.cancelRequest(reqItem.id, userData);
          if (!res.success) {
            Alert.alert('Error', res.error || 'Could not cancel request');
          }
        },
      },
    ]);
  };

  const activeData =
    section === 'facilities'
      ? facilities
      : section === 'requests'
      ? requests
      : bookings;

  return (
    <View style={styles.container}>
      <FlatList
        data={activeData}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            <Text style={styles.pageTitle}>Amenities & Bookings</Text>
            <Text style={styles.pageSub}>
              Browse active society facilities, submit requests, and track Admin approvals.
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsRow}
            >
              {[
                { id: 'facilities', label: `Facilities (${facilities.length})` },
                { id: 'requests', label: `My Requests (${requests.length})` },
                { id: 'history', label: `Bookings (${bookings.length})` },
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

            {section === 'history' && memberships.length > 0 && (
              <View style={styles.membershipBanner}>
                <Text style={styles.membershipTitle}>My Gym Memberships</Text>
                {memberships.map((m) => (
                  <Text key={m.id} style={styles.membershipText}>
                    {m.membershipType} ({m.status}) • {m.startDate} → {m.expiryDate}
                  </Text>
                ))}
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => {
          if (section === 'facilities') {
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => setSelectedFacility(item)}
                activeOpacity={0.85}
              >
                <View style={styles.facHeader}>
                  <View style={styles.iconBox}>
                    <Ionicons name={item.icon || 'apps'} size={22} color="#667eea" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{item.name}</Text>
                    <Text style={styles.cardSub}>{item.operatingHours}</Text>
                  </View>
                  <View style={styles.priceBadge}>
                    <Text style={styles.priceText}>
                      {item.charges > 0 ? `₹${item.charges}` : 'Free'}
                    </Text>
                  </View>
                </View>
                {item.description ? (
                  <Text style={styles.descText}>{item.description}</Text>
                ) : null}
                <Text style={styles.requestCta}>Tap to view rules & request booking →</Text>
              </TouchableOpacity>
            );
          }

          if (section === 'requests') {
            const meta = REQUEST_STATUS_META[item.status] || { color: '#475569', bg: '#f1f5f9' };
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>{item.facilityName}</Text>
                  <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.badgeText, { color: meta.color }]}>{item.status}</Text>
                  </View>
                </View>
                <Text style={styles.cardSub}>
                  Date: {item.requestedDate}
                  {item.requestedTimeSlot ? ` • ${item.requestedTimeSlot}` : ''}
                </Text>
                {item.allocationDetails?.slotNumber && (
                  <Text style={styles.allocText}>
                    Assigned Parking: {item.allocationDetails.slotNumber}
                  </Text>
                )}
                {item.allocationDetails?.roomNumber && (
                  <Text style={styles.allocText}>
                    Assigned Room: {item.allocationDetails.roomNumber}
                  </Text>
                )}
                {item.allocationDetails?.expiryDate && (
                  <Text style={styles.allocText}>
                    Membership Active: {item.allocationDetails.startDate} →{' '}
                    {item.allocationDetails.expiryDate}
                  </Text>
                )}
                {item.rejectionReason && (
                  <Text style={styles.rejectText}>
                    Rejection Reason: {item.rejectionReason}
                  </Text>
                )}
                {item.status === 'Pending' && (
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => handleCancelRequest(item)}
                  >
                    <Text style={styles.cancelBtnText}>Cancel Pending Request</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          }

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>{item.facilityName}</Text>
                <Text style={styles.allocText}>{item.status}</Text>
              </View>
              <Text style={styles.cardSub}>
                {item.bookingDate} {item.timeSlot || ''}
              </Text>
              {item.allocationDetails?.slotNumber && (
                <Text style={styles.allocText}>
                  Assigned Parking: {item.allocationDetails.slotNumber}
                </Text>
              )}
              {item.allocationDetails?.roomNumber && (
                <Text style={styles.allocText}>
                  Assigned Room: {item.allocationDetails.roomNumber}
                </Text>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {section === 'facilities'
              ? 'No active facilities available yet. Ask Admin to enable facilities.'
              : 'No records found.'}
          </Text>
        }
      />

      <AmenityRequestModal
        visible={Boolean(selectedFacility)}
        onClose={() => setSelectedFacility(null)}
        facility={selectedFacility}
        userData={userData}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', paddingBottom: 80 },
  listContent: { padding: 16, paddingBottom: 30 },
  pageTitle: { fontSize: 19, fontWeight: '700', color: '#1e293b' },
  pageSub: { fontSize: 12, color: '#64748b', marginTop: 2, marginBottom: 12 },
  tabsRow: { gap: 8, marginBottom: 14 },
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
  membershipBanner: {
    backgroundColor: '#dcfce7',
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  membershipTitle: { fontSize: 13, fontWeight: '700', color: '#15803d', marginBottom: 4 },
  membershipText: { fontSize: 12, color: '#166534' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  facHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#eef2ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  priceBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  priceText: { fontSize: 12, fontWeight: '700', color: '#1e293b' },
  descText: { fontSize: 12, color: '#475569', marginTop: 8 },
  requestCta: { fontSize: 12, fontWeight: '700', color: '#667eea', marginTop: 8 },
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
  allocText: { fontSize: 12, fontWeight: '700', color: '#15803d', marginTop: 5 },
  rejectText: { fontSize: 12, fontWeight: '700', color: '#b91c1c', marginTop: 5 },
  cancelBtn: {
    marginTop: 10,
    backgroundColor: '#fee2e2',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtnText: { color: '#b91c1c', fontSize: 12, fontWeight: '700' },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 30 },
});
