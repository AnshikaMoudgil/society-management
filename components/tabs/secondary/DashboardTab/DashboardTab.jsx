import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

export default function DashboardTab({ userData, onTabChange }) {
  const handleNavigation = (tabIndex) => {
    if (onTabChange) {
      onTabChange(tabIndex);
    }
  };

  const getUserName = () => {
    const fullName = [userData?.firstName, userData?.lastName].filter(Boolean).join(' ').trim();
    return fullName || userData?.userName || userData?.name || userData?.email || 'Security / Reception';
  };

  const SimpleCard = ({ title, subtitle, icon, gradient, onPress }) => {
    return (
      <View style={styles.liquidCard}>
        <TouchableOpacity
          style={styles.cardTouchable}
          onPress={onPress}
          activeOpacity={0.7}
        >
          <LinearGradient
            colors={gradient}
            style={styles.cardGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {/* Content */}
            <View style={styles.cardContent}>
              <View style={styles.iconContainer}>
                <Ionicons name={icon} size={24} color="#ffffff" />
              </View>
              
              <View style={styles.cardTextContainer}>
                <Text style={styles.cardTitle}>{title}</Text>
                <Text style={styles.cardSubtitle}>{subtitle}</Text>
              </View>
              
              <View style={styles.cardArrow}>
                <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.7)" />
              </View>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    );
  };





  const WelcomeHeader = () => {
    const getGreeting = () => {
      const hours = new Date().getHours();
      if (hours >= 5 && hours < 12) return 'Good Morning';
      if (hours >= 12 && hours < 18) return 'Good Afternoon';
      return 'Good Evening';
    };

    return (
      <View style={styles.welcomeHeader}>
        <LinearGradient
          colors={['#667eea', '#764ba2', '#f093fb']}
          style={styles.welcomeGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.welcomeContent}>
            <View style={styles.welcomeText}>
              <Text style={styles.greeting}>{getGreeting()}</Text>
              <Text style={styles.userName}>{getUserName() || 'Secondary Administrator'}</Text>
              <Text style={styles.welcomeSubtext}>Manage your society efficiently</Text>
            </View>
            <View style={styles.welcomeIcon}>
              <Ionicons name="business" size={32} color="#ffffff" />
            </View>
          </View>
        </LinearGradient>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollContainer} 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Welcome Header */}
        <WelcomeHeader />

        {/* Navigation Cards */}
        <View style={styles.navigationContainer}>
          <Text style={styles.sectionTitle}>Quick Navigation</Text>
          
          <View style={styles.cardsGrid}>
            <SimpleCard
              title="Members"
              subtitle="Manage residents"
              icon="people"
              gradient={['#667eea', '#764ba2']}
              onPress={() => handleNavigation(1)}
            />
            
            <SimpleCard
              title="Amenities & Bookings"
              subtitle="Book society amenities"
              icon="calendar"
              gradient={['#11998e', '#38ef7d']}
              onPress={() => handleNavigation(2)}
            />
            
            <SimpleCard
              title="Visitor Requests"
              subtitle="Approve & pre-register visitors"
              icon="shield-checkmark"
              gradient={['#ff416c', '#ff4b2b']}
              onPress={() => handleNavigation(3)}
            />
            
            <SimpleCard
              title="Staff"
              subtitle="Employee records"
              icon="people-circle"
              gradient={['#ff9a9e', '#fecfef']}
              onPress={() => handleNavigation(4)}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingBottom: 80, // Adjusted to prevent overlap with footer
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },

  // Welcome Header Styles
  welcomeHeader: {
    margin: 20,
    marginTop: 10,
    borderRadius: 24,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
  },
  welcomeGradient: {
    padding: 24,
  },
  welcomeContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  welcomeText: {
    flex: 1,
  },
  greeting: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
    marginBottom: 4,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  welcomeSubtext: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    fontWeight: '400',
  },
  welcomeIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 16,
  },

  // Navigation Container
  navigationContainer: {
    padding: 20,
    paddingTop: 0,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#2d3748',
    marginBottom: 16,
    fontFamily: 'outfit-bold',
  },
  cardsGrid: {
    gap: 12,
  },

  // Card Styles
  liquidCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 16,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    backgroundColor: '#ffffff',
  },
  cardTouchable: {
    width: '100%',
  },
  cardGradient: {
    padding: 20,
    height: 100,
    justifyContent: 'center',
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  cardTextContainer: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
    fontFamily: 'outfit-bold',
  },
  cardSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'outfit-medium',
  },
  cardArrow: {
    marginLeft: 12,
  },

  // Support Container
  supportContainer: {
    padding: 20,
    paddingTop: 0,
  },

  // Footer Styles
  footerContainer: {
    padding: 20,
    paddingTop: 0,
  },
  footerCard: {
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  footerGradient: {
    padding: 24,
  },
  madeInIndiaSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  flagContainer: {
    marginRight: 8,
  },
  flagEmoji: {
    fontSize: 24,
  },
  madeInIndiaText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3748',
    fontFamily: 'outfit-bold',
  },
  developerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  developerText: {
    fontSize: 16,
    color: '#4a5568',
    marginLeft: 8,
    fontFamily: 'outfit-medium',
  },
  linksSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  linkButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  linkText: {
    fontSize: 14,
    color: '#667eea',
    fontWeight: '500',
    fontFamily: 'outfit-medium',
  },
  linkDivider: {
    width: 1,
    height: 12,
    backgroundColor: '#e2e8f0',
    marginHorizontal: 8,
  },
  versionSection: {
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 16,
  },
  versionText: {
    fontSize: 12,
    color: '#718096',
    marginBottom: 4,
    fontFamily: 'outfit-regular',
  },
  copyrightText: {
    fontSize: 12,
    color: '#a0aec0',
    fontFamily: 'outfit-regular',
  },

  // Enhanced Modal Styles
  modalOverlayContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContent: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    overflow: 'hidden',
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    zIndex: 1001,
  },
  modalGradient: {
    padding: 24,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 12,
    marginBottom: 8,
    fontFamily: 'outfit-bold',
  },
  modalSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    fontFamily: 'outfit-medium',
  },
  modalButtons: {
    width: '100%',
    gap: 12,
    marginBottom: 20,
  },
  modalButtonContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  modalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  modalButtonIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  modalButtonContent: {
    flex: 1,
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 2,
    fontFamily: 'outfit-semibold',
  },
  modalButtonSubtext: {
    fontSize: 12,
    color: '#718096',
    fontFamily: 'outfit-regular',
  },
  modalCloseButton: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
  },
  modalCloseGradient: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  modalCloseText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: 'outfit-medium',
    fontWeight: '600',
  },
});