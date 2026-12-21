import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import ErrorNotice from '../components/ErrorNotice';
import ScheduleCard from '../components/ScheduleCard';
import { apiFetch, formatApiError } from '../lib/api';
import {
  formatDateShort,
  isValidDateText,
  jakartaDateString,
  monthStart,
} from '../lib/date';
import { colors } from '../theme';
import type {
  ApiError,
  EmployeeOption,
  Profile,
  RecapResponse,
} from '../types';

interface Props {
  profile: Profile;
}

interface EmployeeListResponse {
  employees: EmployeeOption[];
}

function rangeError(title: string, message: string, action: string): ApiError {
  return { code: 'VAL-01', title, message, action };
}

export default function RecapTab({ profile }: Props) {
  const [draftFrom, setDraftFrom] = useState(() => monthStart(jakartaDateString()));
  const [draftTo, setDraftTo] = useState(() => jakartaDateString());
  const [from, setFrom] = useState(() => monthStart(jakartaDateString()));
  const [to, setTo] = useState(() => jakartaDateString());
  const [employeeFilter, setEmployeeFilter] = useState<string | null>(null);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [data, setData] = useState<RecapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [formError, setFormError] = useState<ApiError | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams({ from, to });
        if (employeeFilter) params.set('employee_id', employeeFilter);
        const [recapData, employeeData] = await Promise.all([
          apiFetch<RecapResponse>(`/api/v2/absensi/rekap?${params.toString()}`),
          profile.can_manage
            ? apiFetch<EmployeeListResponse>('/api/v2/absensi/karyawan')
            : Promise.resolve<EmployeeListResponse>({ employees: [] }),
        ]);
        setData(recapData);
        if (profile.can_manage) setEmployees(employeeData.employees || []);
        setError(null);
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [from, to, employeeFilter, profile.can_manage]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const applyRange = () => {
    const cleanFrom = draftFrom.trim();
    const cleanTo = draftTo.trim();
    if (!isValidDateText(cleanFrom) || !isValidDateText(cleanTo)) {
      setFormError(
        rangeError(
          'Tanggal Rekap Tidak Valid',
          'Gunakan format tanggal YYYY-MM-DD, contoh 2026-12-01 dan 2026-12-21.',
          'Perbaiki tanggal mulai atau tanggal selesai lalu tekan Terapkan kembali.'
        )
      );
      return;
    }
    const start = Date.parse(`${cleanFrom}T00:00:00Z`);
    const end = Date.parse(`${cleanTo}T00:00:00Z`);
    if (end < start) {
      setFormError(
        rangeError(
          'Urutan Tanggal Terbalik',
          'Tanggal selesai rekap harus sama atau lebih lambat daripada tanggal mulai.',
          'Ubah tanggal mulai atau tanggal selesai lalu tekan Terapkan kembali.'
        )
      );
      return;
    }
    if (Math.round((end - start) / 86400000) > 366) {
      setFormError(
        rangeError(
          'Rentang Tanggal Terlalu Jauh',
          'Satu kali rekap maksimal mencakup 366 hari.',
          'Persempit rentang tanggal, misalnya satu bulan atau satu minggu, lalu tekan Terapkan.'
        )
      );
      return;
    }
    setFormError(null);
    if (cleanFrom === from && cleanTo === to) {
      void load();
    } else {
      setFrom(cleanFrom);
      setTo(cleanTo);
    }
  };

  const resetMonth = () => {
    const today = jakartaDateString();
    const start = monthStart(today);
    setDraftFrom(start);
    setDraftTo(today);
    setFormError(null);
    if (start === from && today === to) {
      void load();
    } else {
      setFrom(start);
      setTo(today);
    }
  };

  const canManage = data?.can_manage ?? profile.can_manage;
  const summary = data?.summary;
  const cards = summary
    ? [
        { label: 'Hadir', value: summary.hadir, color: colors.success, bg: colors.successBg },
        { label: 'Telat', value: summary.telat, color: colors.warning, bg: colors.warningBg },
        {
          label: 'Belum Check-in',
          value: summary.belum_checkin,
          color: colors.navy,
          bg: colors.blueSoft,
        },
        { label: 'Selesai', value: summary.selesai, color: colors.blue, bg: colors.blueSoft },
        { label: 'Dibatalkan', value: summary.dibatalkan, color: colors.danger, bg: colors.dangerBg },
        { label: 'Total Jadwal', value: summary.total_jadwal, color: colors.navy, bg: colors.bg },
        { label: 'Total Semua', value: summary.total_semua, color: colors.navy, bg: colors.bg },
      ]
    : [];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.blue} />
      }
    >
      <Text style={styles.title}>{canManage ? 'Riwayat Kehadiran Tim' : 'Riwayat Kehadiran Saya'}</Text>
      <Text style={styles.subtitle}>
        {formatDateShort(from)} – {formatDateShort(to)} · dihitung dari jadwal dan catatan check-in
      </Text>

      <View style={styles.filterCard}>
        <Text style={styles.filterTitle}>Rentang Tanggal Rekap</Text>
        {formError ? <ErrorNotice error={formError} /> : null}
        <View style={styles.dateRow}>
          <View style={styles.dateCol}>
            <Text style={styles.fieldLabel}>Dari Tanggal</Text>
            <TextInput
              style={styles.input}
              value={draftFrom}
              onChangeText={setDraftFrom}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Tanggal mulai rekap"
            />
          </View>
          <View style={styles.dateCol}>
            <Text style={styles.fieldLabel}>Sampai Tanggal</Text>
            <TextInput
              style={styles.input}
              value={draftTo}
              onChangeText={setDraftTo}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Tanggal selesai rekap"
            />
          </View>
        </View>
        <View style={styles.rangeActions}>
          <TouchableOpacity style={styles.secondaryButton} onPress={resetMonth} accessibilityRole="button">
            <Text style={styles.secondaryButtonText}>Bulan Ini</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryButton} onPress={applyRange} accessibilityRole="button">
            <Text style={styles.primaryButtonText}>Terapkan</Text>
          </TouchableOpacity>
        </View>
      </View>

      {canManage && employees.length > 0 ? (
        <View style={styles.filterBlock}>
          <Text style={styles.filterLabel}>Tampilkan karyawan</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <TouchableOpacity
              style={[styles.chip, employeeFilter === null && styles.chipSelected]}
              onPress={() => setEmployeeFilter(null)}
              accessibilityRole="button"
            >
              <Text style={[styles.chipText, employeeFilter === null && styles.chipTextSelected]}>
                Semua Karyawan
              </Text>
            </TouchableOpacity>
            {employees.map((employee) => {
              const selected = employeeFilter === employee.id;
              return (
                <TouchableOpacity
                  key={employee.id}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => setEmployeeFilter(employee.id)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {employee.nama}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}

      {loading && !data ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.blue} size="large" />
          <Text style={styles.loadingText}>Menghitung rekap kehadiran...</Text>
        </View>
      ) : null}

      {data && summary ? (
        <>
          <View style={styles.cardsGrid}>
            {cards.map((card) => (
              <View key={card.label} style={[styles.statCard, { backgroundColor: card.bg }]}>
                <Text style={[styles.statValue, { color: card.color }]}>{card.value}</Text>
                <Text style={styles.statLabel}>{card.label}</Text>
              </View>
            ))}
          </View>

          {canManage && data.employees.length > 0 ? (
            <View style={styles.breakdownBox}>
              <Text style={styles.sectionTitle}>Rekap per Karyawan</Text>
              {data.employees.map((employee) => (
                <View key={employee.employee_id} style={styles.breakdownRow}>
                  <Text style={styles.breakdownName}>{employee.employee_name}</Text>
                  <Text style={styles.breakdownText}>
                    Hadir {employee.hadir} · Telat {employee.telat} · Belum {employee.belum_checkin} ·
                    Selesai {employee.selesai} · Batal {employee.dibatalkan} · Total{' '}
                    {employee.total_semua}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>Rincian Jadwal</Text>
          {data.items.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>Belum ada jadwal pada rentang ini</Text>
              <Text style={styles.emptyText}>
                {canManage
                  ? 'Ubah rentang tanggal di atas, atau buat jadwal shift karyawan melalui tab Jadwal.'
                  : 'Jadwal yang dibuat untuk Anda akan muncul pada rekap ini setelah tanggalnya masuk rentang.'}
              </Text>
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={() => void load(true)}
                accessibilityRole="button"
              >
                <Text style={styles.emptyButtonText}>Muat Ulang</Text>
              </TouchableOpacity>
            </View>
          ) : (
            data.items.map((item) => (
              <ScheduleCard key={item.id} schedule={item} showEmployee={canManage} />
            ))
          )}
        </>
      ) : null}

      {data && loading ? (
        <View style={styles.inlineLoading}>
          <ActivityIndicator color={colors.blue} size="small" />
          <Text style={styles.inlineLoadingText}>Memperbarui rekap...</Text>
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
  title: {
    color: colors.navy,
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
    marginBottom: 14,
  },
  filterCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  filterTitle: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 8,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dateCol: {
    flex: 1,
  },
  fieldLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.navy,
  },
  rangeActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  secondaryButtonText: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '800',
  },
  primaryButton: {
    flex: 1.3,
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  filterBlock: {
    marginBottom: 12,
  },
  filterLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  chipRow: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipSelected: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  chipText: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  centerBox: {
    alignItems: 'center',
    paddingVertical: 44,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 8,
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  statCard: {
    width: '31%',
    flexGrow: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    minWidth: 92,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '900',
  },
  statLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  breakdownBox: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  sectionTitle: {
    color: colors.navy,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  breakdownRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 9,
    marginTop: 9,
  },
  breakdownName: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  breakdownText: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 2,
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
  inlineLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  inlineLoadingText: {
    color: colors.muted,
    fontSize: 11,
  },
});
