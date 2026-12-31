import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import React, { useCallback, useEffect, useState } from 'react'
import { Alert, AppState, Platform, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import Animated, {
  Easing,
  ZoomIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming
} from 'react-native-reanimated'

// Import tab components
import DashboardTab from './tabs/primary/DashboardTab/DashboardTab'
import AmenitiesTab from './tabs/primary/AmenitiesTab/AmenitiesTab'
import MembersTab from './tabs/primary/MembersTab/MembersTab'
import StaffTab from './tabs/primary/StaffTab/StaffTab'
import VisitorsTab from './tabs/primary/VisitorsTab/VisitorsTab'

export default function PrimaryDashboard({ userData, onLogout }) {
  const [selectedTab, setSelectedTab] = useState(0)
  const [currentTime, setCurrentTime] = useState(new Date())
  const [isOnline, setIsOnline] = useState(true) // Start with true assumption
  const [retrySpinning, setRetrySpinning] = useState(false)
  const headerAnimation = useSharedValue(0)
  const pulseAnimation = useSharedValue(1)
  const retrySpinAnimation = useSharedValue(0)

  React.useEffect(() => {
    headerAnimation.value = withTiming(1, { duration: 1200 })
    pulseAnimation.value = withRepeat(
      withTiming(1.1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    )
  }, [headerAnimation, pulseAnimation])

  // Real-time clock update
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // Check internet connectivity reliably without blocking the dashboard
  const checkConnectivity = useCallback(async () => {
    if (Platform.OS === 'web') {
      const online = typeof navigator !== 'undefined' ? navigator.onLine !== false : true
      setIsOnline(online)
      return online
    }

    const endpoints = [
      'https://clients3.google.com/generate_204',
      'https://www.cloudflare.com/cdn-cgi/trace'
    ]

    for (const endpoint of endpoints) {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 4000)

      try {
        const response = await fetch(endpoint, {
          method: 'HEAD',
          cache: 'no-cache',
          signal: controller.signal
        })
        clearTimeout(timeoutId)

        if (response.ok || response.status === 204) {
          setIsOnline(true)
          return true
        }
      } catch (_error) {
        clearTimeout(timeoutId)
      }
    }

    setIsOnline(false)
    return false
  }, [])

  useEffect(() => {
    checkConnectivity()

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleOnline = () => setIsOnline(true)
      const handleOffline = () => setIsOnline(false)

      window.addEventListener('online', handleOnline)
      window.addEventListener('offline', handleOffline)

      return () => {
        window.removeEventListener('online', handleOnline)
        window.removeEventListener('offline', handleOffline)
      }
    }

    const intervalMs = isOnline ? 15000 : 10000
    const connectivityInterval = setInterval(checkConnectivity, intervalMs)

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkConnectivity()
      }
    })

    return () => {
      clearInterval(connectivityInterval)
      appStateSubscription.remove()
    }
  }, [checkConnectivity, isOnline])

  // Handle manual retry with animation
  const handleRetry = async () => {
    if (retrySpinning) return

    setRetrySpinning(true)
    retrySpinAnimation.value = withRepeat(
      withTiming(360, { duration: 1000, easing: Easing.linear }),
      -1,
      false
    )

    try {
      await checkConnectivity()
    } finally {
      setTimeout(() => {
        setRetrySpinning(false)
        retrySpinAnimation.value = 0
      }, 600)
    }
  }

  const handleLogout = () => {
    Alert.alert(
      "Confirm Logout",
      "Are you sure you want to logout?",
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: "Logout",
          style: "destructive",
          onPress: onLogout
        }
      ]
    )
  }

  const welcomeGreeting = () => {
    const hours = new Date().getHours();
    if ( hours >= 5 && hours < 12) {
      return 'Good Morning'
    } else if (hours >= 12 && hours < 18) {
      return 'Good Afternoon'
    } else {
      return 'Good Evening'
    }
  }

  const formatTime = () => {
    return currentTime.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  const formatDate = () => {
    return currentTime.toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric' 
    })
  }

  const getUserStatus = () => {
    return userData?.status || 'active'
  }

  const getUserName = () => {
    const fullName = [userData?.firstName, userData?.lastName].filter(Boolean).join(' ').trim()
    return fullName || userData?.userName || userData?.name || userData?.email || 'Society Administrator'
  }

  const getUserRole = () => {
    if (userData?.role) return userData.role
    if (userData?.userType === 'primary') return 'Society Administrator'
    if (userData?.userType === 'secondary') return 'Security / Reception'
    return 'Society Administrator'
  }

  const renderOfflineBanner = () => {
    if (isOnline) return null

    return (
      <View style={styles.offlineBanner}>
        <View style={styles.offlineBannerLeft}>
          <Ionicons name="cloud-offline-outline" size={16} color="#92400e" />
          <Text style={styles.offlineBannerText}>
            No internet connection. Some live updates may be delayed.
          </Text>
        </View>
        <TouchableOpacity
          style={styles.offlineRetryButton}
          onPress={handleRetry}
          disabled={retrySpinning}
        >
          <Animated.View style={retrySpinning ? retrySpinStyle : {}}>
            <Ionicons name="refresh-outline" size={14} color="#92400e" />
          </Animated.View>
          <Text style={styles.offlineRetryText}>
            {retrySpinning ? 'Checking...' : 'Retry'}
          </Text>
        </TouchableOpacity>
      </View>
    )
  }

  const bottomTabs = [
    { name: 'Dashboard', icon: 'grid', id: 0 },
    { name: 'Members', icon: 'people', id: 1 },
    { name: 'Amenities', icon: 'calendar', id: 2 },
    { name: 'Visitors', icon: 'car-sport', id: 3 },
    { name: 'Staff', icon: 'people-circle', id: 4 },
  ]

  const renderTabContent = () => {
    switch(selectedTab) {
      case 0:
        return <DashboardTab userData={userData} onTabChange={setSelectedTab} />
      case 1:
        return <MembersTab userData={userData} />
      case 2:
        return <AmenitiesTab userData={userData} />
      case 3:
        return <VisitorsTab userData={userData} />
      case 4:
        return <StaffTab userData={userData} />
      default:
        return <DashboardTab userData={userData} onTabChange={setSelectedTab} />
    }
  }

  const headerAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(headerAnimation.value, [0, 1], [0, 1])
    const translateY = interpolate(headerAnimation.value, [0, 1], [-30, 0])
    
    return {
      opacity,
      transform: [{ translateY }]
    }
  })

  const pulseStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: pulseAnimation.value }]
    }
  })

  const retrySpinStyle = useAnimatedStyle(() => {
    return {
      transform: [{ rotate: `${retrySpinAnimation.value}deg` }]
    }
  })

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      
      {/* Compact Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2', '#f093fb']}
        style={styles.compactHeader}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Animated.View style={[styles.headerContent, headerAnimatedStyle]}>
          <View style={styles.headerLeft}>
            <View style={styles.userInfo}>
              <Text style={styles.welcomeText}>{welcomeGreeting()}</Text>
              <Text style={styles.userName}>{getUserName()}</Text>
              <Text style={styles.userRole}>{getUserRole()}</Text>
            </View>
            
            {/* Status Section */}
            <View style={styles.statusSection}>
              <View style={styles.statusContainer}>
                <View style={[
                  styles.statusDot, 
                  { backgroundColor: getUserStatus() === 'active' ? '#4ade80' : '#f87171' }
                ]} />
                <Text style={styles.statusText}>
                  {getUserStatus() === 'active' ? 'Active' : 'Inactive'}
                </Text>
                {/* Connection Status Indicator */}
                <View style={[styles.connectionContainer, { marginTop: 4 }]}>
                  <View style={[
                    styles.connectionDot, 
                    { backgroundColor: isOnline ? '#10b981' : '#ef4444' }
                  ]} />
                  <Text style={styles.connectionText}>
                    {isOnline ? 'Connected' : 'Offline'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
          
          {/* Time and Logout Section */}
          <View style={styles.rightSection}>
            <View style={styles.timeSection}>
              <Text style={styles.timeText}>{formatTime()}</Text>
              <Text style={styles.dateText}>{formatDate()}</Text>
            </View>
            
            <Animated.View entering={ZoomIn.delay(600)} style={[pulseStyle, styles.logoutButtonContainer]}>
              <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                <Ionicons name="log-out-outline" size={16} color="#ffffff" />
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Animated.View>
      </LinearGradient>

      {renderOfflineBanner()}

      {/* Tab Content */}
      <View style={styles.tabContent}>
        {renderTabContent()}
      </View>

      {/* Bottom Tab Bar */}
      <View style={styles.bottomTabContainer}>
        <LinearGradient
          colors={['#ffffff', '#f8f9fa']}
          style={styles.bottomTabGradient}
        >
          {bottomTabs.map((tab) => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabButton, selectedTab === tab.id && styles.activeTab]}
              onPress={() => setSelectedTab(tab.id)}
            >
              <Ionicons
                name={tab.icon}
                size={24}
                color={selectedTab === tab.id ? '#667eea' : '#999'}
              />
              <Text style={[
                styles.tabText,
                selectedTab === tab.id && styles.activeTabText
              ]}>
                {tab.name}
              </Text>
            </TouchableOpacity>
          ))}
        </LinearGradient>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  compactHeader: {
    paddingTop: 45,
    paddingBottom: 18,
    paddingHorizontal: 18,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerLeft: {
    flex: 1,
    marginRight: 12,
  },
  userInfo: {
    marginBottom: 8,
  },
  welcomeText: {
    color: '#ffffff',
    fontSize: 13,
    opacity: 0.9,
    fontWeight: '500',
    fontFamily: 'outfit-medium',
  },
  userName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'outfit-bold',
    marginTop: 1,
    marginBottom: 1,
  },
  userRole: {
    color: '#ffffff',
    fontSize: 11,
    opacity: 0.8,
    fontWeight: '500',
    fontFamily: 'outfit-regular',
  },
  statusSection: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    alignSelf: 'flex-start',
    gap: 10,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 5,
  },
  statusText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'outfit-medium',
  },
  connectionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
    gap: 4,
  },
  connectionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  connectionText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '500',
    fontFamily: 'outfit-medium',
    opacity: 0.9,
  },
  rightSection: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 75,
  },
  timeSection: {
    alignItems: 'flex-end',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 6,
  },
  timeText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'outfit-bold',
  },
  dateText: {
    color: '#ffffff',
    fontSize: 10,
    opacity: 0.9,
    fontFamily: 'outfit-medium',
    marginTop: 1,
  },
  logoutButtonContainer: {
    marginTop: 'auto',
  },
  logoutButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#fde68a',
  },
  offlineBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  offlineBannerText: {
    color: '#92400e',
    fontSize: 12,
    fontFamily: 'outfit-medium',
    marginLeft: 6,
    flexShrink: 1,
  },
  offlineRetryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fde68a',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  offlineRetryText: {
    color: '#92400e',
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'outfit-semibold',
    marginLeft: 4,
  },
  tabContent: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  bottomTabContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomTabGradient: {
    flexDirection: 'row',
    paddingTop: 15,
    paddingBottom: 30,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  activeTab: {
    backgroundColor: 'rgba(102, 126, 234, 0.1)',
    borderRadius: 12,
  },
  tabText: {
    fontSize: 10,
    color: '#999',
    marginTop: 4,
    fontFamily: 'outfit-medium',
  },
  activeTabText: {
    color: '#667eea',
    fontWeight: '600',
    fontFamily: 'outfit-bold',
  },
})