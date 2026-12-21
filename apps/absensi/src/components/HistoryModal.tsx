import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ErrorNotice from './ErrorNotice';
import { apiFetch, formatApiError } from '../lib/api';
import { formatDateShort, formatDateTime, formatTimeRange } from '../lib/date';
import { colors, statusMeta } from '../theme';
import type { ApiError, Schedule, ScheduleHistoryResponse } from '../types';

interface Props {
  schedule: Schedule;
  onClose: () => void;
}

const ACTION_LABEL: Record<string, string> = {
  dibuat: 'Dibuat',
  diubah: 'Diubah',
  dibatalkan: 'Dibatalkan',
};

export default function HistoryModal({ schedule, onClose }: Props) {
  const [history, setHistory] = useState<ScheduleHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiFetch<ScheduleHistoryResponse>(
        `/api/v2/absensi/riwayat?schedule_id=${encodeURIComponent(schedule.id)}`
      );
      setHistory(response);
      setError(null);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [schedule.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const entries = history?.history || [];

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Riwayat Versi Jadwal</Text>
              <Text style={styles.subtitle}>
                {schedule.employee_name || 'Karyawan'} · {formatDateShort(schedule.work_date)} ·{' '}
                {formatTimeRange(schedule.start_time, schedule.end_time)}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} accessibilityRole="button">
              <Text style={styles.closeText}>Tutup</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}

            {loading && !history ? (
              <View style={styles.center}>
                <ActivityIndicator color={colors.blue} size="large" />
                <Text style={styles.loadingText}>Memuat riwayat jadwal...</Text>
              </View>
            ) : null}

            {history && entries.length === 0 ? (
              <Text style={styles.emptyText}>Belum ada riwayat untuk jadwal ini.</Text>
            ) : null}

            {entries.map((entry) => {
              const meta = statusMeta(
                entry.status === 'dibatalkan'
                  ? 'dibatalkan'
                  : entry.status === 'aktif' && entry.version === schedule.version
                    ? schedule.status_kehadiran
                    : 'belum_checkin'
              );
              return (
                <View key={entry.id} style={styles.entry}>
                  <View style={styles.entryTop}>
                    <Text style={styles.version}>Versi {entry.version}</Text>
                    <View style={styles.actionPill}>
                      <Text style={styles.actionText}>{ACTION_LABEL[entry.action] || entry.action}</Text>
                    </View>
                  </View>
                  <Text style={styles.entryDate}>
                    {formatDateShort(entry.work_date)} · {formatTimeRange(entry.start_time, entry.end_time)}
                  </Text>
                  {entry.notes ? <Text style={styles.entryNotes}>{entry.notes}</Text> : null}
                  <View style={styles.entryMetaRow}>
                    <Text style={styles.entryMeta}>
                      Status jadwal: {entry.status === 'aktif' ? 'Aktif' : 'Dibatalkan'}
                      {entry.version === schedule.version ? ` · ${meta.label} saat ini` : ''}
                    </Text>
                  </View>
                  <Text style={styles.entryMetaSmall}>
                    Diubah oleh {entry.changed_by_name || 'Sistem'} · {formatDateTime(entry.changed_at)}
                  </Text>
                </View>
              );
            })}

            <Text style={styles.footnote}>
              Setiap versi jadwal disimpan sebagai riwayat dan tidak diubah ulang. Versi lama tetap
              dapat dilihat walaupun jadwal sudah dibatalkan.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 21, 54, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: colors.navy,
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  closeText: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: '800',
  },
  content: {
    padding: 18,
    paddingBottom: 30,
  },
  center: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 8,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
  },
  entry: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
  },
  entryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  version: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  actionPill: {
    backgroundColor: colors.blueSoft,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  actionText: {
    color: colors.blue,
    fontSize: 10,
    fontWeight: '800',
  },
  entryDate: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  entryNotes: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  entryMetaRow: {
    marginTop: 6,
  },
  entryMeta: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  entryMetaSmall: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 2,
  },
  footnote: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },
});
