import { useEffect, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { Session } from '@supabase/supabase-js';
import ErrorNotice from './src/components/ErrorNotice';
import { ApiRequestError, apiFetch, formatApiError } from './src/lib/api';
import { getSupabase, isSupabaseConfigured } from './src/lib/supabase';
import IntroScreen from './src/screens/IntroScreen';
import LoginScreen from './src/screens/LoginScreen';
import MainScreen from './src/screens/MainScreen';
import { colors } from './src/theme';
import type { ApiError, Profile } from './src/types';

const INTRO_SEEN_KEY = 'nuvora_absensi_intro_seen';

interface ProfileResponse {
  profile: Profile;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [introSeen, setIntroSeen] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(INTRO_SEEN_KEY)
      .then((value) => {
        if (active) setIntroSeen(value === '1');
      })
      .catch(() => {
        if (active) setIntroSeen(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const [booting, setBooting] = useState(() => isSupabaseConfigured());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setBooting(false);
      return;
    }
    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const supabase = getSupabase();
      const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (!active) return;
        setSession(nextSession);
        setBooting(false);
      });
      unsubscribe = () => data.subscription.unsubscribe();

      void supabase.auth
        .getSession()
        .then(({ data: sessionData }) => {
          if (!active) return;
          setSession(sessionData.session);
          setBooting(false);
        })
        .catch(() => {
          if (active) setBooting(false);
        });
    } catch {
      setBooting(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const sessionToken = session?.access_token || '';

  useEffect(() => {
    if (!sessionToken) {
      setProfile(null);
      setProfileError(null);
      return;
    }
    let active = true;
    setProfileError(null);

    const loadProfile = async () => {
      try {
        const response = await apiFetch<ProfileResponse>('/api/v2/absensi/profil');
        if (!active) return;
        setProfile(response.profile);
      } catch (err) {
        if (!active) return;
        const appError = formatApiError(err);
        if (err instanceof ApiRequestError && err.status === 401) {
          try {
            const { error: signOutError } = await getSupabase().auth.signOut();
            if (!active) return;
            if (signOutError) {
              setProfileError(appError);
            } else {
              setSession(null);
              setProfile(null);
            }
          } catch {
            if (active) setProfileError(appError);
          }
          return;
        }
        setProfileError(appError);
      }
    };

    void loadProfile();
    return () => {
      active = false;
    };
  }, [sessionToken, reloadKey]);

  const forceLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await getSupabase().auth.signOut();
    } catch {
      setSigningOut(false);
      return;
    }
    setSigningOut(false);
  };

  let content: ReactNode;
  if (booting) {
    content = (
      <View style={styles.center}>
        <ActivityIndicator color={colors.blue} size="large" />
        <Text style={styles.loadingText}>Memeriksa sesi masuk...</Text>
      </View>
    );
  } else if (!session) {
    content = <LoginScreen />;
  } else if (!profile) {
    if (profileError) {
      content = (
        <View style={styles.center}>
          <View style={styles.errorCard}>
            <Text style={styles.errorHeading}>Profil Absensi Tidak Dapat Dimuat</Text>
            <Text style={styles.errorSubheading}>
              Aplikasi belum dapat memastikan akun dan izin absensi Anda.
            </Text>
            <ErrorNotice
              error={profileError}
              onRetry={() => setReloadKey((value) => value + 1)}
              retryLabel="Coba Muat Ulang"
            />
            <TouchableOpacity
              style={styles.logoutButton}
              onPress={() => void forceLogout()}
              disabled={signingOut}
              accessibilityRole="button"
            >
              {signingOut ? (
                <ActivityIndicator color={colors.blue} size="small" />
              ) : (
                <Text style={styles.logoutText}>Keluar dari Akun</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      );
    } else {
      content = (
        <View style={styles.center}>
          <ActivityIndicator color={colors.blue} size="large" />
          <Text style={styles.loadingText}>Memuat profil dan izin absensi...</Text>
        </View>
      );
    }
  } else {
    content = <MainScreen profile={profile} />;
  }

  if (!introSeen) {
    return (
      <IntroScreen
        onDone={() => {
          void AsyncStorage.setItem(INTRO_SEEN_KEY, '1').catch(() => {});
          setIntroSeen(true);
        }}
      />
    );
  }

  return (
    <SafeAreaView
      style={[
        styles.safe,
        Platform.OS === 'android' ? { paddingTop: StatusBar.currentHeight || 0 } : null,
      ]}
    >
      <StatusBar barStyle="light-content" />
      {content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.navy,
  },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 12,
    textAlign: 'center',
  },
  errorCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorHeading: {
    color: colors.navy,
    fontSize: 18,
    fontWeight: '800',
  },
  errorSubheading: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
    marginBottom: 14,
  },
  logoutButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  logoutText: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
  },
});
