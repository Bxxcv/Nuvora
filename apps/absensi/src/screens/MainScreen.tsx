import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ErrorNotice from '../components/ErrorNotice';
import PermissionModal from '../components/PermissionModal';
import { getSupabase } from '../lib/supabase';
import { colors } from '../theme';
import type { ApiError, Profile } from '../types';
import RecapTab from './RecapTab';
import ScheduleTab from './ScheduleTab';
import TodayTab from './TodayTab';

interface Props {
  profile: Profile;
}

type TabKey = 'today' | 'schedule' | 'recap';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'today', label: 'Beranda' },
  { key: 'recap', label: 'Riwayat' },
  { key: 'schedule', label: 'Jadwal' },
];

function roleLabel(profile: Profile): string {
  if (profile.role === 'owner') return 'Pemilik';
  if (profile.supervisor_absensi) return 'Supervisor Absensi';
  return 'Karyawan';
}

export default function MainScreen({ profile }: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<ApiError | null>(null);
  const [permissionVisible, setPermissionVisible] = useState(true);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      const { error } = await getSupabase().auth.signOut();
      if (error) {
        const text = String(error.message || '').toLowerCase();
        const network = text.includes('network') || text.includes('fetch');
        setLogoutError({
          code: network ? 'SYNC-01' : 'SYS-00',
          title: 'Gagal Keluar dari Aplikasi',
          message: network
            ? 'Aplikasi tidak dapat terhubung ke server untuk menutup sesi Anda.'
            : 'Permintaan keluar belum berhasil diproses oleh layanan login.',
          action: 'Periksa koneksi internet lalu tekan Keluar kembali.',
        });
      }
    } catch {
      setLogoutError({
        code: 'SYNC-01',
        title: 'Gagal Keluar dari Aplikasi',
        message: 'Aplikasi tidak dapat menghubungi server untuk menutup sesi Anda.',
        action: 'Periksa koneksi internet lalu tekan Keluar kembali.',
      });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <View style={styles.root}>
      <PermissionModal visible={permissionVisible} onClose={() => setPermissionVisible(false)} />
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Image
            source={require('../../assets/nuvora-mark.png')}
            style={styles.brandLogo}
            accessibilityLabel="Logo Nuvora"
          />
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {}}
            accessibilityRole="button"
            accessibilityLabel="Notifikasi"
          >
            <Text style={styles.iconGlyph}></Text>
            <View style={styles.notifDot} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() => void handleLogout()}
            disabled={loggingOut}
            accessibilityRole="button"
            accessibilityLabel="Keluar"
          >
            {loggingOut ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.logoutText}>Keluar</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.businessName}>{profile.business_name || 'Usaha Nuvora'}</Text>
        <View style={styles.userRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(profile.nama || profile.email).charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{profile.nama || profile.email}</Text>
            <View style={styles.rolePill}>
              <Text style={styles.roleText}>{roleLabel(profile)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.tabs}>
          {TABS.map((tab) => {
            const active = tab.key === activeTab;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setActiveTab(tab.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {logoutError ? (
        <View style={styles.logoutErrorWrap}>
          <ErrorNotice error={logoutError} />
        </View>
      ) : null}

      <View style={styles.content}>
        {activeTab === 'today' ? (
          <TodayTab
            profile={profile}
            onOpenSchedule={() => setActiveTab('schedule')}
            onOpenRecap={() => setActiveTab('recap')}
          />
        ) : null}
        {activeTab === 'schedule' ? <ScheduleTab profile={profile} /> : null}
        {activeTab === 'recap' ? <RecapTab profile={profile} /> : null}
      </View>

      <View style={styles.bottomNav}>
        {TABS.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.bottomTab, active && styles.bottomTabActive]}
              onPress={() => setActiveTab(tab.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.bottomTabText, active && styles.bottomTabTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    backgroundColor: colors.navy,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandLogo: {
    width: 30,
    height: 30,
  },
  iconButton: {
    position: 'relative',
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    marginLeft: 8,
  },
  iconGlyph: {
    color: '#D7E4FF',
    fontSize: 17,
  },
  notifDot: {
    position: 'absolute',
    top: 4,
    right: 5,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EDBC8F',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFDB72',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#282A29',
    fontSize: 14,
    fontWeight: '900',
  },
  userInfo: {
    flex: 1,
  },
  logoutButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderColor: 'rgba(255, 255, 255, 0.24)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
    minWidth: 66,
    alignItems: 'center',
  },
  logoutText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  businessName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 12,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  userName: {
    color: '#D7E4FF',
    fontSize: 12,
    fontWeight: '700',
  },
  rolePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  roleText: {
    color: '#D7E4FF',
    fontSize: 10,
    fontWeight: '800',
  },
  tabs: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  tab: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: '#FFFFFF',
  },
  tabText: {
    color: '#D7E4FF',
    fontSize: 12,
    fontWeight: '800',
  },
  tabTextActive: {
    color: colors.navy,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#EDEBF7',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  bottomTabActive: {
    backgroundColor: colors.blueSoft,
  },
  bottomTabText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '800',
  },
  bottomTabTextActive: {
    color: colors.blue,
  },
  logoutErrorWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  content: {
    flex: 1,
  },
});
