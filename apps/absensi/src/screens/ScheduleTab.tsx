import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ErrorNotice from '../components/ErrorNotice';
import HistoryModal from '../components/HistoryModal';
import ScheduleCard from '../components/ScheduleCard';
import ScheduleFormModal from '../components/ScheduleFormModal';
import SuccessNotice from '../components/SuccessNotice';
import { apiFetch, apiPost, apiPut, formatApiError } from '../lib/api';
import { addDays, formatDateShort, jakartaDateString } from '../lib/date';
import { colors } from '../theme';
import type {
  ApiError,
  EmployeeOption,
  Profile,
  Schedule,
  ScheduleListResponse,
  ScheduleMutationResponse,
  ScheduleSavePayload,
} from '../types';

interface Props {
  profile: Profile;
}

interface EmployeeListResponse {
  employees: EmployeeOption[];
}

export default function ScheduleTab({ profile }: Props) {
  const initialToday = jakartaDateString();
  const [weekStart, setWeekStart] = useState(initialToday);
  const [weekEnd, setWeekEnd] = useState(() => addDays(initialToday, 6));
  const [employeeFilter, setEmployeeFilter] = useState<string | null>(null);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [data, setData] = useState<ScheduleListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [success, setSuccess] = useState<{ title: string; message: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<ApiError | null>(null);

  const [confirmCancel, setConfirmCancel] = useState<Schedule | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState<ApiError | null>(null);

  const [historySchedule, setHistorySchedule] = useState<Schedule | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams({ from: weekStart, to: weekEnd });
        if (employeeFilter) params.set('employee_id', employeeFilter);
        const [scheduleData, employeeData] = await Promise.all([
          apiFetch<ScheduleListResponse>(`/api/v2/absensi/jadwal?${params.toString()}`),
          profile.can_manage
            ? apiFetch<EmployeeListResponse>('/api/v2/absensi/karyawan')
            : Promise.resolve<EmployeeListResponse>({ employees: [] }),
        ]);
        setData(scheduleData);
        if (profile.can_manage) setEmployees(employeeData.employees || []);
        setError(null);
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [weekStart, weekEnd, employeeFilter, profile.can_manage]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const shiftWeek = (delta: number) => {
    setWeekStart((prev) => addDays(prev, delta));
    setWeekEnd((prev) => addDays(prev, delta));
  };

  const goToday = () => {
    const today = jakartaDateString();
    setWeekStart(today);
    setWeekEnd(addDays(today, 6));
  };

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (schedule: Schedule) => {
    setEditing(schedule);
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    if (formSaving) return;
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  };

  const saveSchedule = async (payload: ScheduleSavePayload) => {
    if (formSaving) return;
    setFormSaving(true);
    setFormError(null);
    try {
      const response = await apiPost<ScheduleMutationResponse>('/api/v2/absensi/jadwal', payload);
      setFormOpen(false);
      setEditing(null);
      setSuccess({
        title: payload.id ? 'Jadwal Diperbarui' : 'Jadwal Dibuat',
        message: payload.id
          ? response.message || 'Jadwal shift berhasil diperbarui dan versi lama tersimpan di riwayat.'
          : response.message || 'Jadwal shift berhasil dibuat.',
      });
      await load();
    } catch (err) {
      setFormError(formatApiError(err));
    } finally {
      setFormSaving(false);
    }
  };

  const askCancel = (schedule: Schedule) => {
    setCancelError(null);
    setConfirmCancel(schedule);
  };

  const closeCancel = () => {
    if (cancelBusy) return;
    setConfirmCancel(null);
    setCancelError(null);
  };

  const runCancel = async () => {
    if (!confirmCancel || cancelBusy) return;
    setCancelBusy(true);
    setCancelError(null);
    try {
      const response = await apiPut<ScheduleMutationResponse>('/api/v2/absensi/jadwal', {
        id: confirmCancel.id,
        action: 'batal',
      });
      setConfirmCancel(null);
      setSuccess({
        title: 'Jadwal Dibatalkan',
        message: response.message || 'Jadwal shift berhasil dibatalkan; riwayat jadwal tetap tersimpan.',
      });
      await load();
    } catch (err) {
      setCancelError(formatApiError(err));
    } finally {
      setCancelBusy(false);
    }
  };

  const schedules = data?.schedules || [];
  const canManage = data?.can_manage ?? profile.can_manage;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.blue} />
        }
      >
        <View style={styles.titleRow}>
          <View style={styles.titleText}>
            <Text style={styles.title}>Jadwal Shift</Text>
            <Text style={styles.subtitle}>
              {formatDateShort(weekStart)} – {formatDateShort(weekEnd)}
            </Text>
          </View>
          {canManage ? (
            <TouchableOpacity style={styles.createButton} onPress={openCreate} accessibilityRole="button">
              <Text style={styles.createButtonText}>+ Buat Jadwal</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.weekNav}>
          <TouchableOpacity style={styles.navButton} onPress={() => shiftWeek(-7)} accessibilityRole="button">
            <Text style={styles.navButtonText}>‹ Minggu Lalu</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.todayButton} onPress={goToday} accessibilityRole="button">
            <Text style={styles.todayButtonText}>Hari Ini</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.navButton} onPress={() => shiftWeek(7)} accessibilityRole="button">
            <Text style={styles.navButtonText}>Minggu Depan ›</Text>
          </TouchableOpacity>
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

        {canManage && data && employees.length === 0 ? (
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Belum ada karyawan aktif</Text>
            <Text style={styles.infoText}>
              Tambahkan atau aktifkan akun karyawan melalui Panel Merchant sebelum membuat jadwal shift.
            </Text>
          </View>
        ) : null}

        {success ? (
          <SuccessNotice
            title={success.title}
            message={success.message}
            nextLabel="Selanjutnya"
            onNext={() => setSuccess(null)}
          />
        ) : null}

        {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}

        {loading && !data ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.blue} size="large" />
            <Text style={styles.loadingText}>Memuat jadwal shift...</Text>
          </View>
        ) : null}

        {data && schedules.length === 0 && !loading ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Belum ada jadwal pada minggu ini</Text>
            <Text style={styles.emptyText}>
              {canManage
                ? 'Tekan Buat Jadwal untuk menambahkan jadwal shift karyawan. Banyak shift dalam sehari diperbolehkan selama jamnya berbeda.'
                : 'Jadwal shift yang dibuat Pemilik usaha atau Supervisor Absensi akan tampil di sini.'}
            </Text>
            {canManage ? (
              <TouchableOpacity style={styles.emptyButton} onPress={openCreate} accessibilityRole="button">
                <Text style={styles.emptyButtonText}>Buat Jadwal</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {schedules.map((schedule) => (
          <ScheduleCard
            key={schedule.id}
            schedule={schedule}
            showEmployee={canManage}
            actions={
              <>
                {canManage && schedule.status === 'aktif' ? (
                  <>
                    <TouchableOpacity
                      style={styles.cardButton}
                      onPress={() => openEdit(schedule)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.cardButtonText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.cardDangerButton}
                      onPress={() => askCancel(schedule)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.cardDangerText}>Batalkan</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
                <TouchableOpacity
                  style={styles.cardButton}
                  onPress={() => setHistorySchedule(schedule)}
                  accessibilityRole="button"
                >
                  <Text style={styles.cardButtonText}>Riwayat</Text>
                </TouchableOpacity>
              </>
            }
          />
        ))}

        {data ? (
          <Text style={styles.footnote}>
            Jadwal yang dibatalkan tetap tersimpan sebagai riwayat dan tidak dihapus. Edit jadwal
            membuat versi baru tanpa menghilangkan versi lama.
          </Text>
        ) : null}
      </ScrollView>

      {formOpen ? (
        <ScheduleFormModal
          key={editing?.id || 'new'}
          initial={editing}
          employees={employees}
          saving={formSaving}
          serverError={formError}
          onClose={closeForm}
          onSubmit={(payload) => void saveSchedule(payload)}
        />
      ) : null}

      {historySchedule ? (
        <HistoryModal schedule={historySchedule} onClose={() => setHistorySchedule(null)} />
      ) : null}

      {confirmCancel ? (
        <Modal visible transparent animationType="fade" onRequestClose={closeCancel}>
          <View style={styles.confirmOverlay}>
            <View style={styles.confirmCard}>
              <Text style={styles.confirmTitle}>Batalkan Jadwal Shift?</Text>
              <Text style={styles.confirmText}>
                Jadwal {confirmCancel.employee_name || 'karyawan'} pada{' '}
                {formatDateShort(confirmCancel.work_date)} akan ditandai dibatalkan. Riwayat versi
                jadwal tetap tersimpan, dan jadwal yang dibatalkan tidak dapat diedit atau dipakai
                check-in.
              </Text>
              {cancelError ? <ErrorNotice error={cancelError} /> : null}
              <View style={styles.confirmActions}>
                <TouchableOpacity
                  style={[styles.confirmSecondary, cancelBusy && styles.disabled]}
                  onPress={closeCancel}
                  disabled={cancelBusy}
                  accessibilityRole="button"
                >
                  <Text style={styles.confirmSecondaryText}>Pertahankan</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmDanger, cancelBusy && styles.disabled]}
                  onPress={() => void runCancel()}
                  disabled={cancelBusy}
                  accessibilityRole="button"
                >
                  {cancelBusy ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.confirmDangerText}>Ya, Batalkan</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleText: {
    flex: 1,
  },
  title: {
    color: colors.navy,
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 3,
  },
  createButton: {
    backgroundColor: colors.blue,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  weekNav: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    marginBottom: 14,
  },
  navButton: {
    flex: 1,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  navButtonText: {
    color: colors.navy,
    fontSize: 11,
    fontWeight: '800',
  },
  todayButton: {
    backgroundColor: colors.blueSoft,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  todayButtonText: {
    color: colors.blue,
    fontSize: 11,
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
  infoBox: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  infoTitle: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  infoText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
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
  cardButton: {
    backgroundColor: colors.blueSoft,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  cardButtonText: {
    color: colors.blue,
    fontSize: 12,
    fontWeight: '800',
  },
  cardDangerButton: {
    backgroundColor: colors.dangerBg,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  cardDangerText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '800',
  },
  footnote: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 2,
  },
  confirmOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 21, 54, 0.55)',
    justifyContent: 'center',
    padding: 22,
  },
  confirmCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 20,
  },
  confirmTitle: {
    color: colors.navy,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 8,
  },
  confirmText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  confirmSecondary: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmSecondaryText: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  confirmDanger: {
    flex: 1,
    backgroundColor: colors.danger,
    borderRadius: 11,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmDangerText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.65,
  },
});
