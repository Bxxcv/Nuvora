import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ErrorNotice from '../components/ErrorNotice';
import ScheduleCard from '../components/ScheduleCard';
import SuccessNotice from '../components/SuccessNotice';
import { apiFetch, apiPost, formatApiError } from '../lib/api';
import { formatDateLong, jakartaDateString } from '../lib/date';
import { colors } from '../theme';
import type {
  ApiError,
  Profile,
  Schedule,
  ScheduleListResponse,
  ScheduleMutationResponse,
} from '../types';

interface Props {
  profile: Profile;
  onOpenSchedule: () => void;
}

export default function TodayTab({ profile, onOpenSchedule }: Props) {
  const [today, setToday] = useState(() => jakartaDateString());
  const [data, setData] = useState<ScheduleListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<ApiError | null>(null);
  const [success, setSuccess] = useState<{ title: string; message: string } | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const load = useCallback(async (date: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await apiFetch<ScheduleListResponse>(
        `/api/v2/absensi/jadwal?from=${date}&to=${date}`
      );
      setData(response);
      setError(null);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const current = jakartaDateString();
    const timer = setTimeout(() => {
      setToday(current);
      void load(current);
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const refresh = () => {
    const current = jakartaDateString();
    setToday(current);
    void load(current, true);
  };

  const replaceSchedule = (updated: Schedule) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            schedules: prev.schedules.map((item) => (item.id === updated.id ? updated : item)),
          }
        : prev
    );
  };

  const runCheck = async (schedule: Schedule, type: 'checkin' | 'checkout') => {
    if (actionId) return;
    setActionId(schedule.id);
    setActionError(null);
    setSuccess(null);
    try {
      const response = await apiPost<ScheduleMutationResponse>(`/api/v2/absensi/${type}`, {
        schedule_id: schedule.id,
      });
      replaceSchedule(response.schedule);
      setSuccess({
        title: type === 'checkin' ? 'Check-in Berhasil' : 'Check-out Berhasil',
        message:
          type === 'checkin'
            ? `${profile.nama}, check-in tercatat pukul ${new Intl.DateTimeFormat('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                timeZone: 'Asia/Jakarta',
              }).format(new Date(response.schedule.check_in_at || new Date()))} WIB.`
            : `${profile.nama}, check-out tercatat pukul ${new Intl.DateTimeFormat('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                timeZone: 'Asia/Jakarta',
              }).format(new Date(response.schedule.check_out_at || new Date()))} WIB.`,
      });
    } catch (err) {
      setActionError(formatApiError(err));
    } finally {
      setActionId(null);
    }
  };

  const schedules = data?.schedules || [];
  const isManager = profile.can_manage;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.blue} />
      }
    >
      <Text style={styles.title}>{isManager ? 'Kehadiran Tim Hari Ini' : 'Jadwal Saya Hari Ini'}</Text>
      <Text style={styles.subtitle}>{formatDateLong(today)} · zona waktu WIB</Text>

      {success ? (
        <View style={styles.noticeSpacing}>
          <SuccessNotice
            title={success.title}
            message={success.message}
            nextLabel="Selanjutnya"
            onNext={() => setSuccess(null)}
          />
        </View>
      ) : null}

      {actionError ? (
        <View style={styles.noticeSpacing}>
          <ErrorNotice error={actionError} />
        </View>
      ) : null}

      {loading && !data ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.blue} size="large" />
          <Text style={styles.loadingText}>Memuat jadwal hari ini...</Text>
        </View>
      ) : null}

      {error && !data ? <ErrorNotice error={error} onRetry={() => void load(today)} /> : null}

      {error && data ? (
        <View style={styles.noticeSpacing}>
          <ErrorNotice error={error} onRetry={() => void load(today)} />
        </View>
      ) : null}

      {!loading && data && schedules.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>Belum ada jadwal shift hari ini</Text>
          <Text style={styles.emptyText}>
            {isManager
              ? 'Buat jadwal shift karyawan melalui tab Jadwal agar kehadiran hari ini dapat dicatat.'
              : 'Minta Pemilik usaha atau Supervisor Absensi membuat jadwal shift untuk Anda hari ini.'}
          </Text>
          <TouchableOpacity
            style={styles.emptyButton}
            onPress={isManager ? onOpenSchedule : refresh}
            accessibilityRole="button"
          >
            <Text style={styles.emptyButtonText}>{isManager ? 'Buka Jadwal' : 'Muat Ulang'}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {data
        ? schedules.map((schedule) => {
            const isOwn = schedule.employee_id === profile.user_id;
            const canCheckIn =
              isOwn && schedule.status === 'aktif' && !schedule.check_in_at;
            const canCheckOut =
              isOwn &&
              schedule.status === 'aktif' &&
              Boolean(schedule.check_in_at) &&
              !schedule.check_out_at;
            return (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                showEmployee={isManager}
                actions={
                  canCheckIn || canCheckOut ? (
                    <>
                      {canCheckIn ? (
                        <TouchableOpacity
                          style={[styles.primaryButton, actionId ? styles.disabledButton : null]}
                          onPress={() => void runCheck(schedule, 'checkin')}
                          disabled={Boolean(actionId)}
                          accessibilityRole="button"
                        >
                          {actionId === schedule.id ? (
                            <ActivityIndicator color="#FFFFFF" size="small" />
                          ) : (
                            <Text style={styles.primaryButtonText}>Masuk Kerja</Text>
                          )}
                        </TouchableOpacity>
                      ) : null}
                      {canCheckOut ? (
                        <TouchableOpacity
                          style={[styles.secondaryButton, actionId ? styles.disabledButton : null]}
                          onPress={() => void runCheck(schedule, 'checkout')}
                          disabled={Boolean(actionId)}
                          accessibilityRole="button"
                        >
                          {actionId === schedule.id ? (
                            <ActivityIndicator color={colors.blue} size="small" />
                          ) : (
                            <Text style={styles.secondaryButtonText}>Check-out</Text>
                          )}
                        </TouchableOpacity>
                      ) : null}
                    </>
                  ) : undefined
                }
              />
            );
          })
        : null}

      {isManager && schedules.length > 0 ? (
        <Text style={styles.footnote}>
          Tombol Masuk Kerja dan Check-out hanya tampil pada jadwal milik akun yang sedang masuk. Minta
          karyawan melakukan absensi dari perangkatnya masing-masing.
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 36,
  },
  title: {
    color: colors.navy,
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  noticeSpacing: {
    marginBottom: 2,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 10,
  },
  emptyBox: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
  },
  emptyTitle: {
    color: colors.navy,
    fontSize: 15,
    fontWeight: '800',
  },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  emptyButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 12,
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  primaryButton: {
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 110,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryButton: {
    backgroundColor: colors.blueSoft,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 100,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.65,
  },
  footnote: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },
});
