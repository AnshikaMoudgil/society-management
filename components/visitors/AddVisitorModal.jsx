import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { uploadVisitorImage } from '../../services/storageService';
import { maskIdNumber, visitorsService } from '../../services/visitorsService';

export default function AddVisitorModal({
  visible,
  onClose,
  onSuccess,
  userData,
  preRegisteredVisitor = null,
}) {
  const isArrivalMode = Boolean(preRegisteredVisitor);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    purpose: '',
    vehicleNumber: '',
    idProofType: 'aadhar',
    idProofNumber: '',
    tower: '',
    flatNumber: '',
    ownerName: '',
    ownerPhone: '',
    numberOfVisitors: '1',
    notes: '',
  });
  const [visitorPhotoUri, setVisitorPhotoUri] = useState(null);
  const [idFrontUri, setIdFrontUri] = useState(null);
  const [idBackUri, setIdBackUri] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [loading, setLoading] = useState(false);

  const [showFlatSelector, setShowFlatSelector] = useState(false);
  const [flats, setFlats] = useState([]);
  const [filteredFlats, setFilteredFlats] = useState([]);
  const [flatSearchQuery, setFlatSearchQuery] = useState('');
  const [loadingFlats, setLoadingFlats] = useState(false);
  const [destinationInfo, setDestinationInfo] = useState(null);

  const idProofTypes = [
    { id: 'aadhar', name: 'Aadhaar (Masked)' },
    { id: 'driving', name: 'Driving Licence' },
    { id: 'pan', name: 'PAN Card' },
    { id: 'voter', name: 'Voter ID' },
    { id: 'passport', name: 'Passport' },
    { id: 'other', name: 'Other' },
  ];

  const purposeOptions = [
    'Meeting Resident',
    'Delivery',
    'Maintenance',
    'Guest Visit',
    'Business Meeting',
    'Event Attendance',
    'Service Provider',
    'Real Estate Visit',
    'Other',
  ];

  const resetForm = useCallback(() => {
    if (preRegisteredVisitor) {
      setFormData({
        name: preRegisteredVisitor.name || '',
        phone: preRegisteredVisitor.phone || '',
        purpose: preRegisteredVisitor.purpose || '',
        vehicleNumber: preRegisteredVisitor.vehicleNumber || '',
        idProofType: preRegisteredVisitor.idProofType || 'aadhar',
        idProofNumber: preRegisteredVisitor.idProofNumber || '',
        tower: preRegisteredVisitor.tower || '',
        flatNumber: preRegisteredVisitor.flatNumber || '',
        ownerName: preRegisteredVisitor.ownerName || '',
        ownerPhone: preRegisteredVisitor.ownerPhone || '',
        numberOfVisitors: String(preRegisteredVisitor.numberOfVisitors || '1'),
        notes: preRegisteredVisitor.notes || '',
      });
      setDestinationInfo({
        contactPhones: preRegisteredVisitor.residentPhones || [],
        residentAccountIds: preRegisteredVisitor.residentAccountIds || [],
      });
    } else {
      setFormData({
        name: '',
        phone: '',
        purpose: '',
        vehicleNumber: '',
        idProofType: 'aadhar',
        idProofNumber: '',
        tower: '',
        flatNumber: '',
        ownerName: '',
        ownerPhone: '',
        numberOfVisitors: '1',
        notes: '',
      });
      setDestinationInfo(null);
    }
    setVisitorPhotoUri(null);
    setIdFrontUri(null);
    setIdBackUri(null);
    setUploadProgress(null);
    setFlatSearchQuery('');
  }, [preRegisteredVisitor]);

  const loadAllFlats = async () => {
    setLoadingFlats(true);
    try {
      const result = await visitorsService.getAllFlats();
      if (result.success) {
        setFlats(result.data.filter((flat) => flat.status === 'active'));
      }
    } catch (error) {
      console.error('Error loading flats:', error);
    } finally {
      setLoadingFlats(false);
    }
  };

  useEffect(() => {
    if (visible) {
      if (!preRegisteredVisitor) {
        loadAllFlats();
      }
      resetForm();
    }
  }, [visible, preRegisteredVisitor, resetForm]);

  const filterFlats = useCallback(() => {
    if (!flatSearchQuery.trim()) {
      setFilteredFlats(flats);
      return;
    }

    const q = flatSearchQuery.toLowerCase();
    const filtered = flats.filter(
      (flat) =>
        flat.flatNumber?.toLowerCase().includes(q) ||
        flat.ownerName?.toLowerCase().includes(q) ||
        flat.tower?.toLowerCase().includes(q) ||
        flat.phone?.includes(q) ||
        flat.secondaryPhone?.includes(q)
    );
    setFilteredFlats(filtered);
  }, [flats, flatSearchQuery]);

  useEffect(() => {
    filterFlats();
  }, [flats, flatSearchQuery, filterFlats]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleFlatSelect = async (flat) => {
    setFormData((prev) => ({
      ...prev,
      tower: flat.tower,
      flatNumber: flat.flatNumber,
      ownerName: flat.ownerName,
      ownerPhone: flat.phone,
    }));
    setShowFlatSelector(false);
    setFlatSearchQuery('');

    const destRes = await visitorsService.getFlatDestinationDetails(flat.tower, flat.flatNumber);
    if (destRes.success) {
      setDestinationInfo(destRes.data);
    }
  };

  const pickImage = async (target, source) => {
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permission Required', 'Camera permission is needed to capture photos.');
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permission Required', 'Gallery permission is needed to select photos.');
          return;
        }
      }

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              quality: 0.7,
              allowsEditing: true,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.7,
              allowsEditing: true,
            });

      if (!result.canceled && result.assets?.[0]?.uri) {
        const uri = result.assets[0].uri;
        if (target === 'visitor') setVisitorPhotoUri(uri);
        else if (target === 'idFront') setIdFrontUri(uri);
        else if (target === 'idBack') setIdBackUri(uri);
      }
    } catch (error) {
      Alert.alert('Error', error?.message || 'Unable to select image');
    }
  };

  const promptImageSource = (target, label) => {
    Alert.alert(label, 'Choose an image source', [
      { text: 'Camera', onPress: () => pickImage(target, 'camera') },
      { text: 'Gallery', onPress: () => pickImage(target, 'gallery') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const validateForm = () => {
    const required = ['name', 'phone', 'purpose', 'flatNumber', 'tower'];
    for (const field of required) {
      if (!String(formData[field] || '').trim()) {
        Alert.alert('Error', `Please fill in ${field.replace(/([A-Z])/g, ' $1').toLowerCase()}`);
        return false;
      }
    }

    if (formData.phone.replace(/\D/g, '').length < 10) {
      Alert.alert('Error', 'Please enter a valid 10-digit phone number');
      return false;
    }

    if (!visitorPhotoUri && process.env.EXPO_PUBLIC_CLOUDINARY_BACKEND_URL) {
      Alert.alert('Visitor Photo Required', 'Please capture or upload the visitor photograph at arrival.');
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setLoading(true);
    setUploadProgress(0);

    try {
      const folderId = preRegisteredVisitor?.id || `walkin_${Date.now()}`;
      let visitorPhotoPath = null;
      let idProofFrontPath = null;
      let idProofBackPath = null;

      if (visitorPhotoUri) {
        const photoRes = await uploadVisitorImage(
          visitorPhotoUri,
          `society-hub/visitors/${folderId}/photos`,
          (pct) => setUploadProgress(pct)
        );
        if (!photoRes.success && !photoRes.notConfigured) {
          throw new Error(photoRes.error || 'Failed to upload visitor photograph');
        }
        if (photoRes.success) {
          visitorPhotoPath = photoRes.storagePath;
        }
      }

      if (idFrontUri) {
        const frontRes = await uploadVisitorImage(
          idFrontUri,
          `society-hub/visitors/${folderId}/id-docs`,
          (pct) => setUploadProgress(pct)
        );
        if (!frontRes.success && !frontRes.notConfigured) {
          throw new Error(frontRes.error || 'Failed to upload ID proof front image');
        }
        if (frontRes.success) {
          idProofFrontPath = frontRes.storagePath;
        }
      }

      if (idBackUri) {
        const backRes = await uploadVisitorImage(
          idBackUri,
          `society-hub/visitors/${folderId}/id-docs`,
          (pct) => setUploadProgress(pct)
        );
        if (!backRes.success && !backRes.notConfigured) {
          throw new Error(backRes.error || 'Failed to upload ID proof back image');
        }
        if (backRes.success) {
          idProofBackPath = backRes.storagePath;
        }
      }

      const maskedNumber = maskIdNumber(formData.idProofType, formData.idProofNumber);

      if (isArrivalMode) {
        const result = await visitorsService.markPreRegisteredArrival(
          preRegisteredVisitor.id,
          {
            visitorPhotoPath,
            idProofType: formData.idProofType,
            idProofNumber: maskedNumber,
            idProofFrontPath,
            idProofBackPath,
          },
          userData
        );

        if (!result.success) {
          Alert.alert('Error', result.error || 'Failed to process pre-registered arrival');
          return;
        }

        Alert.alert(
          'Approval Request Sent',
          'Visitor photo and ID verified. Waiting for resident approval before check-in.',
          [{ text: 'OK', onPress: onSuccess }]
        );
      } else {
        const addedByName =
          [userData?.firstName, userData?.lastName].filter(Boolean).join(' ').trim() ||
          userData?.name ||
          userData?.email ||
          'Security';

        const visitorData = {
          ...formData,
          idProofNumber: maskedNumber,
          visitorPhotoPath,
          idProofFrontPath,
          idProofBackPath,
          addedBy: addedByName,
          addedById: userData?.uid || 'security',
        };

        const result = await visitorsService.addVisitor(visitorData);

        if (!result.success) {
          Alert.alert('Error', result.error || 'Failed to register visitor');
          return;
        }

        Alert.alert(
          'Approval Request Sent',
          'Walk-in visitor registered. Waiting for resident approval before check-in.',
          [{ text: 'OK', onPress: onSuccess }]
        );
      }
    } catch (error) {
      Alert.alert('Error', error?.message || 'An unexpected error occurred');
    } finally {
      setLoading(false);
      setUploadProgress(null);
    }
  };

  const renderFlatSelector = () => (
    <Modal visible={showFlatSelector} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.flatSelectorContainer}>
        <View style={styles.flatSelectorHeader}>
          <Text style={styles.flatSelectorTitle}>Select Destination Flat</Text>
          <TouchableOpacity onPress={() => setShowFlatSelector(false)} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color="#6c757d" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by flat number, tower, resident name..."
              value={flatSearchQuery}
              onChangeText={setFlatSearchQuery}
            />
            {flatSearchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setFlatSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color="#6c757d" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView style={styles.flatsList}>
          {loadingFlats ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading flats...</Text>
            </View>
          ) : filteredFlats.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="home-outline" size={48} color="#c5cee0" />
              <Text style={styles.emptyText}>No registered active flats found</Text>
            </View>
          ) : (
            filteredFlats.map((flat, index) => (
              <TouchableOpacity
                key={`${flat.tower}-${flat.flatNumber}-${index}`}
                style={styles.flatItem}
                onPress={() => handleFlatSelect(flat)}
              >
                <View style={styles.flatItemLeft}>
                  <View style={styles.flatBadge}>
                    <Text style={styles.flatBadgeText}>
                      {flat.tower}-{flat.flatNumber}
                    </Text>
                  </View>
                  <View style={styles.flatInfo}>
                    <Text style={styles.flatOwnerName}>{flat.ownerName}</Text>
                    <Text style={styles.flatItemPhone}>
                      {flat.phone}
                      {flat.secondaryPhone ? ` • ${flat.secondaryPhone}` : ''}
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#8f9bb3" />
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </View>
    </Modal>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>
            {isArrivalMode ? 'Verify Pre-Registered Arrival' : 'Register Walk-In Visitor'}
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {isArrivalMode && (
            <View style={styles.preRegBanner}>
              <Ionicons name="checkmark-done-circle" size={20} color="#6f42c1" />
              <Text style={styles.preRegBannerText}>
                Registered by Resident ({preRegisteredVisitor.registeredByName || 'Resident'}) — capture visitor photo & verify ID before requesting entry approval.
              </Text>
            </View>
          )}

          {/* Destination Flat */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Destination Details *</Text>
            {isArrivalMode ? (
              <View style={styles.selectedFlatInfo}>
                <Text style={styles.selectedFlatText}>
                  {formData.tower} - {formData.flatNumber} ({formData.ownerName})
                </Text>
                <Text style={styles.selectedFlatPhone}>
                  Contacts: {(destinationInfo?.contactPhones || [formData.ownerPhone]).filter(Boolean).join(', ') || 'Registered'}
                </Text>
              </View>
            ) : (
              <>
                <TouchableOpacity style={styles.flatSelector} onPress={() => setShowFlatSelector(true)}>
                  <View style={styles.flatSelectorContent}>
                    <Ionicons name="home" size={20} color="#667eea" />
                    <View style={styles.flatSelectorText}>
                      {formData.flatNumber ? (
                        <>
                          <Text style={styles.selectedFlatText}>
                            {formData.tower} - {formData.flatNumber}
                          </Text>
                          <Text style={styles.selectedFlatSubtext}>
                            Resident: {formData.ownerName}
                            {destinationInfo?.contactPhones?.length
                              ? ` (${destinationInfo.contactPhones.join(', ')})`
                              : formData.ownerPhone
                              ? ` (${formData.ownerPhone})`
                              : ''}
                          </Text>
                        </>
                      ) : (
                        <Text style={styles.placeholderText}>Select Registered Tower & Flat</Text>
                      )}
                    </View>
                  </View>
                  <Ionicons name="chevron-down" size={20} color="#8f9bb3" />
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Visitor Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Visitor Information</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Full Name *</Text>
              <TextInput
                style={[styles.input, isArrivalMode && styles.readOnlyInput]}
                placeholder="Enter visitor's full name"
                value={formData.name}
                editable={!isArrivalMode}
                onChangeText={(text) => handleInputChange('name', text)}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Mobile Number *</Text>
              <TextInput
                style={[styles.input, isArrivalMode && styles.readOnlyInput]}
                placeholder="Enter 10-digit mobile number"
                value={formData.phone}
                editable={!isArrivalMode}
                onChangeText={(text) => handleInputChange('phone', text)}
                keyboardType="phone-pad"
                maxLength={15}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Purpose of Visit *</Text>
              {!isArrivalMode && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.purposeOptions}>
                  {purposeOptions.map((purpose) => (
                    <TouchableOpacity
                      key={purpose}
                      style={[
                        styles.purposeChip,
                        formData.purpose === purpose && styles.purposeChipSelected,
                      ]}
                      onPress={() => handleInputChange('purpose', purpose)}
                    >
                      <Text
                        style={[
                          styles.purposeChipText,
                          formData.purpose === purpose && styles.purposeChipTextSelected,
                        ]}
                      >
                        {purpose}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
              <TextInput
                style={[styles.input, isArrivalMode && styles.readOnlyInput]}
                placeholder="Or enter custom purpose"
                value={formData.purpose}
                editable={!isArrivalMode}
                onChangeText={(text) => handleInputChange('purpose', text)}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.inputGroup, styles.halfWidth]}>
                <Text style={styles.label}>Visitors Count</Text>
                <TextInput
                  style={styles.input}
                  value={formData.numberOfVisitors}
                  onChangeText={(text) => handleInputChange('numberOfVisitors', text)}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>

              <View style={[styles.inputGroup, styles.halfWidth]}>
                <Text style={styles.label}>Vehicle Number</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Optional"
                  value={formData.vehicleNumber}
                  onChangeText={(text) => handleInputChange('vehicleNumber', text)}
                  autoCapitalize="characters"
                />
              </View>
            </View>
          </View>

          {/* Visitor Photograph (Required at Gate) */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Visitor Photograph (Required at Gate) *</Text>
            <TouchableOpacity
              style={styles.photoPickerBox}
              onPress={() => promptImageSource('visitor', 'Visitor Photograph')}
            >
              {visitorPhotoUri ? (
                <Image source={{ uri: visitorPhotoUri }} style={styles.previewImage} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Ionicons name="camera" size={32} color="#667eea" />
                  <Text style={styles.photoPlaceholderText}>Capture or Upload Visitor Photo</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* ID Verification & Private Document Upload */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ID Proof Verification</Text>
            <Text style={styles.privacyHint}>
              For Aadhaar, only masked last-4 digits are stored (UIDAI compliant). ID images are stored privately for authorized security/admin only.
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>ID Proof Type</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.idProofOptions}>
                {idProofTypes.map((type) => (
                  <TouchableOpacity
                    key={type.id}
                    style={[
                      styles.idProofChip,
                      formData.idProofType === type.id && styles.idProofChipSelected,
                    ]}
                    onPress={() => handleInputChange('idProofType', type.id)}
                  >
                    <Text
                      style={[
                        styles.idProofChipText,
                        formData.idProofType === type.id && styles.idProofChipTextSelected,
                      ]}
                    >
                      {type.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                {formData.idProofType === 'aadhar'
                  ? 'Aadhaar Last 4 Digits (auto-masked)'
                  : 'ID Proof Number'}
              </Text>
              <TextInput
                style={styles.input}
                placeholder={formData.idProofType === 'aadhar' ? 'e.g., 1234' : 'Enter ID number'}
                value={formData.idProofNumber}
                onChangeText={(text) => handleInputChange('idProofNumber', text)}
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.docPickerBox, styles.halfWidth]}
                onPress={() => promptImageSource('idFront', 'ID Proof (Front)')}
              >
                {idFrontUri ? (
                  <Image source={{ uri: idFrontUri }} style={styles.docPreviewImage} />
                ) : (
                  <View style={styles.docPlaceholder}>
                    <Ionicons name="card-outline" size={24} color="#667eea" />
                    <Text style={styles.docPlaceholderText}>ID Front</Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.docPickerBox, styles.halfWidth]}
                onPress={() => promptImageSource('idBack', 'ID Proof (Back)')}
              >
                {idBackUri ? (
                  <Image source={{ uri: idBackUri }} style={styles.docPreviewImage} />
                ) : (
                  <View style={styles.docPlaceholder}>
                    <Ionicons name="card-outline" size={24} color="#667eea" />
                    <Text style={styles.docPlaceholderText}>ID Back (Optional)</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <View style={[styles.inputGroup, { marginTop: 12 }]}>
              <Text style={styles.label}>Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Additional notes..."
                value={formData.notes}
                onChangeText={(text) => handleInputChange('notes', text)}
                multiline
                numberOfLines={3}
              />
            </View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {uploadProgress !== null && (
            <View style={styles.progressRow}>
              <ActivityIndicator size="small" color="#667eea" />
              <Text style={styles.progressText}>Uploading secure media... {uploadProgress}%</Text>
            </View>
          )}
          <View style={styles.footerButtons}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={loading}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <Ionicons name="send" size={18} color="#fff" />
              <Text style={styles.submitButtonText}>
                {loading ? 'Submitting...' : 'Request Resident Approval'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {renderFlatSelector()}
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
  closeButton: { padding: 4 },
  scrollView: { flex: 1 },
  scrollContent: { padding: 20 },
  preRegBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3e8ff',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    gap: 10,
  },
  preRegBannerText: { flex: 1, fontSize: 13, color: '#5b21b6', lineHeight: 18 },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
  },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#2c3e50', marginBottom: 12 },
  privacyHint: { fontSize: 12, color: '#6c757d', marginBottom: 12, lineHeight: 17 },
  inputGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#495057', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#dee2e6',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: '#fff',
    color: '#2c3e50',
  },
  readOnlyInput: { backgroundColor: '#f1f3f5', color: '#495057' },
  textArea: { height: 72, textAlignVertical: 'top' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  halfWidth: { flex: 1 },
  purposeOptions: { marginBottom: 10 },
  purposeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#dee2e6',
    marginRight: 8,
  },
  purposeChipSelected: { backgroundColor: '#667eea', borderColor: '#667eea' },
  purposeChipText: { fontSize: 12, color: '#495057', fontWeight: '500' },
  purposeChipTextSelected: { color: '#fff' },
  idProofOptions: { marginBottom: 8 },
  idProofChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#dee2e6',
    marginRight: 8,
  },
  idProofChipSelected: { backgroundColor: '#667eea', borderColor: '#667eea' },
  idProofChipText: { fontSize: 12, color: '#495057', fontWeight: '500' },
  idProofChipTextSelected: { color: '#fff' },
  flatSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#dee2e6',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#fff',
  },
  flatSelectorContent: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  flatSelectorText: { marginLeft: 12, flex: 1 },
  selectedFlatText: { fontSize: 15, fontWeight: '600', color: '#2c3e50' },
  selectedFlatSubtext: { fontSize: 12, color: '#6c757d', marginTop: 2 },
  placeholderText: { fontSize: 15, color: '#8f9bb3' },
  selectedFlatInfo: { backgroundColor: '#f8f9fa', padding: 12, borderRadius: 8 },
  selectedFlatPhone: { fontSize: 13, color: '#495057', marginTop: 4 },
  photoPickerBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#667eea',
    borderRadius: 12,
    height: 160,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9ff',
  },
  photoPlaceholder: { alignItems: 'center', gap: 8 },
  photoPlaceholderText: { fontSize: 14, color: '#667eea', fontWeight: '600' },
  previewImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  docPickerBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#adb5bd',
    borderRadius: 10,
    height: 110,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  docPlaceholder: { alignItems: 'center', gap: 6 },
  docPlaceholderText: { fontSize: 12, color: '#495057', fontWeight: '500' },
  docPreviewImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  footer: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  progressText: { fontSize: 13, color: '#667eea', fontWeight: '500' },
  footerButtons: { flexDirection: 'row', gap: 12 },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dee2e6',
    alignItems: 'center',
  },
  cancelButtonText: { fontSize: 15, fontWeight: '600', color: '#6c757d' },
  submitButton: {
    flex: 2,
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#667eea',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: { backgroundColor: '#adb5bd' },
  submitButtonText: { fontSize: 15, fontWeight: '600', color: '#fff' },
  flatSelectorContainer: { flex: 1, backgroundColor: '#f8f9fa' },
  flatSelectorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  flatSelectorTitle: { fontSize: 18, fontWeight: 'bold', color: '#2c3e50' },
  searchContainer: { padding: 16, backgroundColor: '#fff' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 15, color: '#2c3e50' },
  flatsList: { flex: 1, padding: 16 },
  loadingContainer: { padding: 40, alignItems: 'center' },
  loadingText: { fontSize: 15, color: '#6c757d' },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { fontSize: 15, color: '#6c757d', marginTop: 12 },
  flatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
  },
  flatItemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  flatBadge: {
    backgroundColor: '#667eea',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginRight: 12,
  },
  flatBadgeText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  flatInfo: { flex: 1 },
  flatOwnerName: { fontSize: 15, fontWeight: '600', color: '#2c3e50' },
  flatItemPhone: { fontSize: 13, color: '#6c757d', marginTop: 2 },
});
