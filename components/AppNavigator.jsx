
import AsyncStorage from '@react-native-async-storage/async-storage'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import React, { useEffect, useRef, useState } from 'react'
import { auth, db } from '../config/firebase'
import { buildFlatKey, membersService } from '../services/membersService'

import AuthScreen from './AuthScreen'
import GatekeeperDashboard from './GatekeeperDashboard'
import OnboardingScreen from './OnboardingScreen'
import PrimaryDashboard from './PrimaryDashboard'
import SecondaryDashboard from './SecondaryDashboard'
import SplashScreen from './SplashScreen'

const AUTH_STORAGE_KEYS = ['isLoggedIn', 'userData', 'userType']
const VALID_USER_TYPES = ['primary', 'secondary', 'gatekeeper']

export default function AppNavigator() {
  const [currentScreen, setCurrentScreen] = useState('splash')
  const [userData, setUserData] = useState(null)

  const currentScreenRef = useRef('splash')
  const splashFinishedRef = useRef(false)
  const pendingScreenRef = useRef(null)

  const setScreen = (screen) => {
    currentScreenRef.current = screen
    setCurrentScreen(screen)
  }

  const clearAuthStorage = async () => {
    await AsyncStorage.multiRemove(AUTH_STORAGE_KEYS)
  }

  useEffect(() => {
    let isMounted = true

    const hasOnboardedPromise = AsyncStorage.getItem('hasOnboarded')
      .then((value) => value === 'true')
      .catch(() => false)

    const navigateAfterInit = (targetScreen) => {
      if (!isMounted) return
      pendingScreenRef.current = targetScreen
      if (currentScreenRef.current !== 'splash' || splashFinishedRef.current) {
        setScreen(targetScreen)
      }
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        const onboardingCompleted = await hasOnboardedPromise
        if (!isMounted) return

        if (!onboardingCompleted) {
          if (!firebaseUser) {
            await clearAuthStorage()
            if (isMounted) setUserData(null)
          }
          navigateAfterInit('onboarding')
          return
        }

        if (!firebaseUser) {
          await clearAuthStorage()
          if (isMounted) setUserData(null)
          navigateAfterInit('auth')
          return
        }

        // When on the login screen, AuthScreen handles role validation and calls onLogin()
        // only after verifying the user's Firestore profile and selected userType.
        if (currentScreenRef.current === 'auth') {
          const isLoggedIn = await AsyncStorage.getItem('isLoggedIn')
          if (isLoggedIn !== 'true') {
            return
          }
        }

        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid))
          if (!isMounted) return

          if (userDoc.exists()) {
            let profileData = userDoc.data()
            if (
              profileData?.isActive !== false &&
              VALID_USER_TYPES.includes(profileData?.userType)
            ) {
              if (
                profileData.userType === 'secondary' &&
                (!profileData.tower || !profileData.flatNumber)
              ) {
                const autoRes = await membersService.autoLinkCurrentResident()
                if (autoRes?.linked && autoRes.profile) {
                  profileData = autoRes.profile
                }
              }

              const computedFlatKey =
                profileData.flatKey || buildFlatKey(profileData.tower, profileData.flatNumber)
              const verifiedUser = {
                uid: firebaseUser.uid,
                ...profileData,
                ...(computedFlatKey ? { flatKey: computedFlatKey } : {})
              }

              await AsyncStorage.setItem('isLoggedIn', 'true')
              await AsyncStorage.setItem('userData', JSON.stringify(verifiedUser))
              await AsyncStorage.setItem('userType', verifiedUser.userType)

              if (isMounted) {
                setUserData(verifiedUser)
              }
              navigateAfterInit('main')
              return
            }
          }

          // Missing or invalid Firestore profile -> force sign out
          await signOut(auth)
          await clearAuthStorage()
          if (isMounted) setUserData(null)
          navigateAfterInit('auth')
        } catch (firestoreError) {
          // Allow offline fallback only if Firebase Auth is valid and cached data matches UID
          if (firestoreError?.code === 'unavailable') {
            const [isLoggedIn, storedUserData] = await Promise.all([
              AsyncStorage.getItem('isLoggedIn'),
              AsyncStorage.getItem('userData')
            ])

            if (isLoggedIn === 'true' && storedUserData) {
              const parsedUser = JSON.parse(storedUserData)
              if (
                parsedUser?.uid === firebaseUser.uid &&
                VALID_USER_TYPES.includes(parsedUser?.userType)
              ) {
                if (isMounted) setUserData(parsedUser)
                navigateAfterInit('main')
                return
              }
            }
          }

          await signOut(auth)
          await clearAuthStorage()
          if (isMounted) setUserData(null)
          navigateAfterInit('auth')
        }
      } catch (error) {
        console.error('Authentication state error:', error)
        await clearAuthStorage()
        if (isMounted) setUserData(null)
        navigateAfterInit('auth')
      }
    })

    return () => {
      isMounted = false
      unsubscribe()
    }
  }, [])

  const handleSplashFinish = () => {
    splashFinishedRef.current = true
    if (pendingScreenRef.current) {
      setScreen(pendingScreenRef.current)
    }
  }

  const handleOnboardingComplete = async () => {
    try {
      await AsyncStorage.setItem('hasOnboarded', 'true')
    } catch (error) {
      console.error('Error saving onboarding status:', error)
    }

    if (auth.currentUser && VALID_USER_TYPES.includes(userData?.userType)) {
      setScreen('main')
    } else {
      setScreen('auth')
    }
  }

  const handleLogin = async (user) => {
    try {
      await AsyncStorage.setItem('isLoggedIn', 'true')
      await AsyncStorage.setItem('userData', JSON.stringify(user))
      if (user?.userType) {
        await AsyncStorage.setItem('userType', user.userType)
      }

      setUserData(user)
      setScreen('main')
    } catch (error) {
      console.error('Error saving login data:', error)
    }
  }

  const handleLogout = async () => {
    try {
      await signOut(auth)
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      await clearAuthStorage()
      setUserData(null)
      setScreen('auth')
    }
  }

  switch (currentScreen) {
    case 'splash':
      return <SplashScreen onFinish={handleSplashFinish} />

    case 'onboarding':
      return <OnboardingScreen onComplete={handleOnboardingComplete} />

    case 'auth':
      return <AuthScreen onLogin={handleLogin} />

    case 'main':
      if (userData?.userType === 'primary') {
        return (
          <PrimaryDashboard
            userData={userData}
            onLogout={handleLogout}
          />
        )
      }

      if (userData?.userType === 'secondary') {
        return (
          <SecondaryDashboard
            userData={userData}
            onLogout={handleLogout}
          />
        )
      }

      if (userData?.userType === 'gatekeeper') {
        return (
          <GatekeeperDashboard
            userData={userData}
            onLogout={handleLogout}
          />
        )
      }

      return <AuthScreen onLogin={handleLogin} />

    default:
      return <SplashScreen onFinish={handleSplashFinish} />
  }
}
