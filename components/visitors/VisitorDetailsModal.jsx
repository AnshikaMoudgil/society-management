import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { getAuthorizedImageUrl } from '../../services/storageService';
import { VISITOR_STATUS, VISITOR_STATUS_META } from '../../services/visitorsService';

export default function VisitorDetailsModal({
  visible,
  onClose,
  visitor,
  userRole = 'primary',
  onCheckIn,
  onCheckOut,
  onVerifyArrival,
  onResendApproval,
  onApprove,
  onReject,
}) {
  const [photoUrl, setPhotoUrl] = useState(null);
  const [idFrontUrl, setIdFrontUrl] = useState(null);
  const [idBackUrl, setIdBackUrl] = useState(null);

  const canViewIdDocs = userRole === 'primary' || userRole === 'gatekeeper';

  useEffect(() => {
    let active = true;
    const loadImages = async () => {
      if (!visible || !visitor) return;
      setPhotoUrl(null);
      setIdFrontUrl(null);
      setIdBackUrl(null);

      if (visitor.visitorPhotoPath) {
        const url = await getAuthorizedImageUrl(visitor.visitorPhotoPath, visitor.id);
        if (active) setPhotoUrl(url);
      }
      if (canViewIdDocs && visitor.idProofFrontPath) {
        const fUrl = await getAuthorizedImageUrl(visitor.idProofFrontPath, visitor.id);
        if (active) setIdFrontUrl(fUrl);
      }
      if (canViewIdDocs && visitor.idProofBackPath) {
        const bUrl = await getAuthorizedImageUrl(visitor.idProofBackPath, visitor.id);
        if (active) setIdBackUrl(bUrl);
      }
    };
    loadImages();
    return () => {
      active = false;
    };
  }, [visible, visitor, canViewIdDocs]);

  if (!visitor) return null;

  const formatTime = (timestamp) => {
    if (!timestamp) return 'N/A';
    if (timestamp.seconds) {
      return new Date(timestamp.seconds * 1000).toLocaleString();
    }
    return String(timestamp);
  };

  const handleCall = (phoneNumber) => {
    if (!phoneNumber) {
      Alert.alert('Error', 'No phone number available');
      return;
    }

    Alert.alert('Make Call', `Do you want to call ${phoneNumber}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call', onPress: () => Linking.openURL(`tel:${phoneNumber}`) },
    ]);
  };

  const statusMeta = VISITOR_STATUS_META[visitor.status] || {
    label: visitor.status || 'Unknown',
    color: '#6b7280',
    bg: '#f3f4f6',
  };

  const InfoRow = ({ label, value, icon, onPress, actionIcon }) => (
    <TouchableOpacity
      style={styles.infoRow}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={styles.infoRowLeft}>
        <Ionicons name={icon} size={20} color="#667eea" />
        <View style={styles.infoContent}>
          <Text style={styles.infoLabel}>{label}</Text>
          <Text style={styles.infoValue}>{value || 'N/A'}</Text>
        </View>
      </View>
      {actionIcon && <Ionicons name={actionIcon} size={20} color="#8f9bb3" />}
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>Visitor Details</Text>
            <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
              <Text style={[styles.statusText, { color: statusMeta.color }]}>{statusMeta.label}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {photoUrl && (
            <View style={styles.photoCard}>
              <Image source={{ uri: photoUrl }} style={styles.visitorPhoto} />
            </View>
          )}

          {/* Visitor Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Visitor Information</Text>
            <InfoRow label="Name" value={visitor.name} icon="person" />
            <InfoRow
              label="Mobile Number"
              value={visitor.phone}
              icon="call"
              onPress={() => handleCall(visitor.phone)}
              actionIcon="call-outline"
            />
            <InfoRow label="Purpose of Visit" value={visitor.purpose} icon="document-text" />
            <InfoRow
              label="Registration Source"
              value={
                visitor.registrationSource === 'resident_preregistration'
                  ? 'Registered by Resident'
                  : 'Security Walk-In'
              }
              icon="ribbon"
            />
            <InfoRow label="Number of Visitors" value={String(visitor.numberOfVisitors || '1')} icon="people" />
            <InfoRow label="Vehicle Number" value={visitor.vehicleNumber} icon="car" />
            <InfoRow label="ID Verification Status" value={visitor.idVerificationStatus || 'pending'} icon="shield-checkmark" />
            <InfoRow
              label="ID Proof"
              value={
                visitor.idProofType
                  ? `${visitor.idProofType.toUpperCase()}${visitor.idProofNumber ? ` (${visitor.idProofNumber})` : ''}`
                  : 'Not provided'
              }
              icon="card"
            />
          </View>

          {canViewIdDocs && (idFrontUrl || idBackUrl) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Private ID Proof Documents (Security/Admin Only)</Text>
              <View style={styles.docRow}>
                {idFrontUrl && <Image source={{ uri: idFrontUrl }} style={styles.docImage} />}
                {idBackUrl && <Image source={{ uri: idBackUrl }} style={styles.docImage} />}
              </View>
            </View>
          )}

          {/* Destination Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Destination Information</Text>
            <InfoRow label="Tower / Block" value={visitor.tower} icon="business" />
            <InfoRow label="Flat Number" value={visitor.flatNumber} icon="home" />
            <InfoRow label="Resident Name" value={visitor.ownerName} icon="person-circle" />
            <InfoRow
              label="Resident Contacts"
              value={(visitor.residentPhones || [visitor.ownerPhone]).filter(Boolean).join(', ')}
              icon="call"
            />
          </View>

          {/* Approval & Timing */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Approval & Visit Timeline</Text>
            {visitor.expectedArrivalDate && (
              <InfoRow
                label="Expected Arrival"
                value={`${visitor.expectedArrivalDate} ${visitor.expectedArrivalTime || ''}`.trim()}
                icon="calendar"
              />
            )}
            <InfoRow label="Approval Status" value={visitor.approvalStatus || 'pending'} icon="checkmark-circle" />
            {visitor.approvedByName && (
              <InfoRow
                label={visitor.approvalStatus === 'rejected' ? 'Rejected By' : 'Approved By'}
                value={`${visitor.approvedByName} (${formatTime(visitor.approvalTimestamp)})`}
                icon="person-check"
              />
            )}
            <InfoRow label="Actual Arrival" value={formatTime(visitor.actualArrivalTime)} icon="enter" />
            <InfoRow label="Registered By" value={visitor.addedBy || visitor.registeredByName || 'N/A'} icon="person-add" />
            <InfoRow
              label="Check-In Time"
              value={
                visitor.checkInTime
                  ? `${formatTime(visitor.checkInTime)}${visitor.checkInBy ? ` (by ${visitor.checkInBy})` : ''}`
                  : 'N/A'
              }
              icon="log-in"
            />
            <InfoRow
              label="Check-Out Time"
              value={
                visitor.checkOutTime
                  ? `${formatTime(visitor.checkOutTime)}${visitor.checkOutBy ? ` (by ${visitor.checkOutBy})` : ''}`
                  : 'N/A'
              }
              icon="log-out"
            />
            {visitor.notes ? <InfoRow label="Notes" value={visitor.notes} icon="chatbox" /> : null}
          </View>
        </ScrollView>

        {canViewIdDocs && (
          <View style={styles.footer}>
            {(visitor.status === VISITOR_STATUS.PRE_REGISTERED ||
              visitor.status === VISITOR_STATUS.AWAITING_ARRIVAL) && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#6f42c1' }]}
                onPress={() => {
                  onClose();
                  onVerifyArrival?.(visitor);
                }}
              >
                <Ionicons name="camera" size={18} color="#fff" />
                <Text style={styles.actionBtnText}>Verify Arrival & Request Approval</Text>
              </TouchableOpacity>
            )}

            {visitor.status === VISITOR_STATUS.PENDING_APPROVAL && (
              <View style={{ gap: 8 }}>
                {userRole === 'primary' && (
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity
                      style={[styles.actionBtn, { flex: 1, backgroundColor: '#15803d' }]}
                      onPress={() => {
                        onClose();
                        onApprove?.(visitor);
                      }}
                    >
                      <Ionicons name="checkmark-circle" size={18} color="#fff" />
                      <Text style={styles.actionBtnText}>ALLOW ENTRY</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, { flex: 1, backgroundColor: '#b91c1c' }]}
                      onPress={() => {
                        onClose();
                        onReject?.(visitor);
                      }}
                    >
                      <Ionicons name="close-circle" size={18} color="#fff" />
                      <Text style={styles.actionBtnText}>REJECT ENTRY</Text>
                    </TouchableOpacity>
                  </View>
                )}
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#d97706' }]}
                  onPress={() => onResendApproval?.(visitor)}
                >
                  <Ionicons name="notifications" size={18} color="#fff" />
                  <Text style={styles.actionBtnText}>Resend Approval Request</Text>
                </TouchableOpacity>
              </View>
            )}

            {visitor.status === VISITOR_STATUS.APPROVED && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#15803d' }]}
                onPress={() => {
                  onClose();
                  onCheckIn?.(visitor);
                }}
              >
                <Ionicons name="log-in" size={18} color="#fff" />
                <Text style={styles.actionBtnText}>CHECK IN VISITOR</Text>
              </TouchableOpacity>
            )}

            {visitor.status === VISITOR_STATUS.CHECKED_IN && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#dc3545' }]}
                onPress={() => {
                  onClose();
                  onCheckOut?.(visitor);
                }}
              >
                <Ionicons name="log-out" size={18} color="#fff" />
                <Text style={styles.actionBtnText}>CHECK OUT VISITOR</Text>
              </TouchableOpacity>
            )}

            {visitor.status === VISITOR_STATUS.REJECTED && (
              <View style={styles.rejectedBanner}>
                <Ionicons name="ban" size={18} color="#b91c1c" />
                <Text style={styles.rejectedBannerText}>
                  Entry rejected by resident. Security cannot check in this visitor.
                </Text>
              </View>
            )}
          </View>
        )}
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
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#2c3e50' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 12, fontWeight: '700' },
  closeButton: { padding: 4 },
  scrollView: { flex: 1 },
  scrollContent: { padding: 20 },
  photoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    alignItems: 'center',
    elevation: 2,
  },
  visitorPhoto: { width: '100%', height: 220, borderRadius: 10, resizeMode: 'cover' },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
  },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#2c3e50', marginBottom: 10 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f5',
  },
  infoRowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 12 },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 12, color: '#6c757d' },
  infoValue: { fontSize: 14, color: '#2c3e50', fontWeight: '500', marginTop: 2 },
  docRow: { flexDirection: 'row', gap: 10 },
  docImage: { flex: 1, height: 120, borderRadius: 8, resizeMode: 'cover' },
  footer: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
  },
  actionBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  rejectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fee2e2',
    padding: 12,
    borderRadius: 10,
  },
  rejectedBannerText: { flex: 1, color: '#b91c1c', fontSize: 13, fontWeight: '600' },
});
