import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Platform, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  Easing,
  ZoomIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming
} from 'react-native-reanimated';
import VisitorsTab from './tabs/primary/VisitorsTab/VisitorsTab';

export default function GatekeeperDashboard({ userData, onLogout }) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isOnline, setIsOnline] = useState(true);
  const [retrySpinning, setRetrySpinning] = useState(false);

  const headerAnimation = useSharedValue(0);
  const pulseAnimation = useSharedValue(1);
  const retrySpinAnimation = useSharedValue(0);

  useEffect(() => {
    headerAnimation.value = withTiming(1, { duration: 1000 });
    pulseAnimation.value = withRepeat(
      withTiming(1.1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [headerAnimation, pulseAnimation]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const checkConnectivity = useCallback(async () => {
    if (Platform.OS === 'web') {
      const online = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
      setIsOnline(online);
      return online;
    }

    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 4000);
      const res = await fetch('https://clients3.google.com/generate_204', {
        method: 'HEAD',
        cache: 'no-cache',
        signal: controller.signal,
      });
      clearTimeout(id);
      const ok = res.ok || res.status === 204;
      setIsOnline(ok);
      return ok;
    } catch (_err) {
      setIsOnline(false);
      return false;
    }
  }, []);

  useEffect(() => {
    checkConnectivity();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const on = () => setIsOnline(true);
      const off = () => setIsOnline(false);
      window.addEventListener('online', on);
      window.addEventListener('offline', off);
      return () => {
        window.removeEventListener('online', on);
        window.removeEventListener('offline', off);
      };
    }

    const interval = setInterval(checkConnectivity, isOnline ? 15000 : 10000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') checkConnectivity();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [checkConnectivity, isOnline]);

  const handleRetry = async () => {
    if (retrySpinning) return;
    setRetrySpinning(true);
    retrySpinAnimation.value = withRepeat(
      withTiming(360, { duration: 1000, easing: Easing.linear }),
      -1,
      false
    );
    try {
      await checkConnectivity();
    } finally {
      setTimeout(() => {
        setRetrySpinning(false);
        retrySpinAnimation.value = 0;
      }, 600);
    }
  };

  const handleLogout = () => {
    Alert.alert('Confirm Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: onLogout },
    ]);
  };

  const getUserName = () => {
    const full = [userData?.firstName, userData?.lastName].filter(Boolean).join(' ').trim();
    return full || userData?.name || userData?.userName || userData?.email || 'Security Gatekeeper';
  };

  const headerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(headerAnimation.value, [0, 1], [0, 1]),
    transform: [{ translateY: interpolate(headerAnimation.value, [0, 1], [-30, 0]) }],
  }));

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnimation.value }],
  }));

  const retrySpinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${retrySpinAnimation.value}deg` }],
  }));

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      <LinearGradient
        colors={['#1e3a8a', '#3b82f6', '#667eea']}
        style={styles.compactHeader}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Animated.View style={[styles.headerContent, headerAnimatedStyle]}>
          <View style={styles.headerLeft}>
            <Text style={styles.welcomeText}>Security Gate Portal</Text>
            <Text style={styles.userName}>{getUserName()}</Text>
            <Text style={styles.userRole}>Gatekeeper • Visitor Management</Text>
          </View>

          <View style={styles.rightSection}>
            <View style={styles.timeSection}>
              <Text style={styles.timeText}>
                {currentTime.toLocaleTimeString('en-US', {
                  hour12: false,
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>

            <Animated.View entering={ZoomIn.delay(400)} style={pulseStyle}>
              <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                <Ionicons name="log-out-outline" size={16} color="#ffffff" />
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Animated.View>
      </LinearGradient>

      {!isOnline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>Offline — waiting for connection</Text>
          <TouchableOpacity onPress={handleRetry} style={styles.retryBtn}>
            <Animated.View style={retrySpinning ? retrySpinStyle : {}}>
              <Ionicons name="refresh-outline" size={14} color="#92400e" />
            </Animated.View>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.content}>
        <VisitorsTab userData={userData} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  compactHeader: { paddingTop: 45, paddingBottom: 16, paddingHorizontal: 20 },
  headerContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft: { flex: 1 },
  welcomeText: { color: '#fff', fontSize: 12, opacity: 0.9 },
  userName: { color: '#fff', fontSize: 18, fontWeight: '700', marginTop: 2 },
  userRole: { color: '#fff', fontSize: 12, opacity: 0.9, marginTop: 2 },
  rightSection: { alignItems: 'flex-end', gap: 8 },
  timeSection: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  timeText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  logoutButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  offlineBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  offlineText: { color: '#92400e', fontSize: 12, fontWeight: '600' },
  retryBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  retryText: { color: '#92400e', fontSize: 12, fontWeight: '700' },
  content: { flex: 1 },
});
