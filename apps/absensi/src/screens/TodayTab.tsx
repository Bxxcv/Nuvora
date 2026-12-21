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
import { apiFetch, apiPost, formatApiError } from '../lib/api';
import {
  addDays,
  formatDateLong,
  formatDateShort,
  jakartaDateString,
  monthStart,
} from '../lib/date';
import { colors, statusMeta } from '../theme';
import type {
  ApiError,
  Profile,
  RecapResponse,
  Schedule,
  ScheduleListResponse,
  ScheduleMutationResponse,
} from '../types';

interface Props {
  profile: Profile;
  onOpenSchedule: () => void;
  onOpenRecap: () => void;
}

function weekRange(dateText: string): { from: string; to: string } {
  const day = new Date(`${dateText}T00:00:00Z`).getUTCDay();
  const offset = (day + 6) % 7;
  return { from: addDays(dateText, -offset), to: addDays(dateText, 6 - offset) };
}

export default function TodayTab({ profile, onOpenSchedule, onOpenRecap }: Props) {
  const today = jakartaDateString();
  const week = weekRange(today);
  const [data, setData] = useState<ScheduleListResponse | null>(null);
  const [weekData, setWeekData] = useState<ScheduleListResponse | null>(null);
  const [recent, setRecent] = useState<RecapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<ApiError | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const [dayResponse, weekResponse, recapResponse] = await Promise.all([
          apiFetch<ScheduleListResponse>(`/api/v2/absensi/jadwal?from=${today}&to=${today}`),
          apiFetch<ScheduleListResponse>(`/api/v2/absensi/jadwal?from=${week.from}&to=${week.to}`),
          apiFetch<RecapResponse>(`/api/v2/absensi/rekap?from=${monthStart(today)}&to=${today}`),
        ]);
        setData(dayResponse);
        setWeekData(weekResponse);
        setRecent(recapResponse);
        setError(null);
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [today, week]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const runCheck = async (schedule: Schedule, type: 'checkin' | 'checkout') => {
    if (actionId) return;
    setActionId(schedule.id);
    setActionError(null);
    try {
      const response = await apiPost<ScheduleMutationResponse>(`/api/v2/absensi/${type}`, {
        schedule_id: schedule.id,
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              schedules: prev.schedules.map((item) => (item.id === response.schedule.id ? response.schedule : item)),
            }
          : prev
      );
      setWeekData((prev) =>
        prev
          ? {
              ...prev,
              schedules: prev.schedules.map((item) => (item.id === response.schedule.id ? response.schedule : item)),
            }
          : prev
      );
    } catch (err) {
      setActionError(formatApiError(err));
    } finally {
      setActionId(null);
    }
  };

  const daySchedules = data?.schedules || [];
  const ownDay = daySchedules.find((schedule) => schedule.employee_id === profile.user_id);
  const ownActiveWithoutCheckIn = daySchedules.find(
    (schedule) => schedule.employee_id === profile.user_id && schedule.status === 'aktif' && !schedule.check_in_at
  );
  const canAbsenMasuk = Boolean(ownActiveWithoutCheckIn);
  const todayStatus = ownDay
    ? ownDay.check_in_at && ownDay.check_out_at
      ? 'Selesai'
      : ownDay.check_in_at
        ? 'Masuk kerja'
        : 'Belum absen'
    : 'Belum absen';

  const liveTime = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(now);

  const recentItems = (recent?.items || []).slice(-3).reverse();

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.blue} />
      }
    >
      <Text style={styles.greeting}>Halo, {profile.nama || profile.email}!</Text>
      <Text style={styles.subtitle}>{formatDateLong(today)} · zona waktu WIB</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>HARI KERJA</Text>
        <Text style={styles.cardText}>Selamat bekerja hari ini.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Absensi hari ini</Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Status</Text>
          <Text style={styles.rowValue}>{todayStatus}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Waktu sekarang</Text>
          <Text style={styles.rowValue}>{liveTime} WIB</Text>
        </View>
        {daySchedules.length > 0 ? (
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Shift</Text>
            <Text style={styles.rowValue}>
              {daySchedules[0].start_time} – {daySchedules[0].end_time} WIB
            </Text>
          </View>
        ) : null}
        <TouchableOpacity
          style={[styles.absenButton, !canAbsenMasuk && styles.disabledButton]}
          onPress={() => {
            if (ownActiveWithoutCheckIn) void runCheck(ownActiveWithoutCheckIn, 'checkin');
          }}
          disabled={!canAbsenMasuk || Boolean(actionId)}
          accessibilityRole="button"
          accessibilityLabel="Absen masuk"
        >
          {actionId === ownActiveWithoutCheckIn?.id ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.absenButtonText}>Absen masuk</Text>
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Jadwal minggu ini</Text>
      {weekData?.schedules.length ? (
        weekData.schedules.map((schedule) => (
          <ScheduleCard key={schedule.id} schedule={schedule} showEmployee={false} />
        ))
      ) : (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>Belum ada jadwal minggu ini</Text>
        </View>
      )}

      <View style={styles.recentHeader}>
        <Text style={styles.sectionTitle}>Riwayat terbaru</Text>
        <TouchableOpacity onPress={onOpenRecap} accessibilityRole="button">
          <Text style={styles.link}>Lihat semua absensi</Text>
        </TouchableOpacity>
      </View>
      {recentItems.length ? (
        recentItems.map((item) => {
          const meta = statusMeta(item.status_kehadiran);
          return (
            <View key={item.id} style={styles.recentRow}>
              <Text style={styles.recentDate}>{formatDateShort(item.work_date)}</Text>
              <View style={[styles.statusPill, { backgroundColor: meta.background, borderColor: meta.border }]}>
                <Text style={[styles.statusText, { color: meta.text }]}>{meta.label}</Text>
              </View>
            </View>
          );
        })
      ) : (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>Belum ada absensi terbaru</Text>
        </View>
      )}

      {error ? <ErrorNotice error={error} onRetry={() => void load(true)} /> : null}
      {actionError ? <ErrorNotice error={actionError} onRetry={() => void load(true)} /> : null}
      {loading && !data ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.blue} size="large" />
          <Text style={styles.loadingText}>Memuat jadwal hari ini...</Text>
        </View>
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
  greeting: {
    color: colors.navy,
    fontSize: 22,
    fontWeight: '900',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
    marginBottom: 16,
  },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  cardTitle: {
    color: colors.navy,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 8,
  },
  cardText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 6,
  },
  rowLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  rowValue: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  absenButton: {
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 8,
    alignItems: 'center',
  },
  absenButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.6,
  },
  sectionTitle: {
    color: colors.navy,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  link: {
    color: colors.blue,
    fontSize: 12,
    fontWeight: '800',
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    marginTop: 8,
  },
  recentDate: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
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
    fontSize: 14,
    fontWeight: '800',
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
});
