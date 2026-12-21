import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatDateShort, formatDateTime, formatTimeRange } from '../lib/date';
import { colors, statusMeta } from '../theme';
import type { Schedule } from '../types';

interface Props {
  schedule: Schedule;
  showEmployee?: boolean;
  actions?: ReactNode;
}

export default function ScheduleCard({ schedule, showEmployee = true, actions }: Props) {
  const meta = statusMeta(schedule.status_kehadiran);
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          {showEmployee ? (
            <Text style={styles.employeeName}>{schedule.employee_name || 'Karyawan'}</Text>
          ) : null}
          <Text style={styles.dateText}>
            {formatDateShort(schedule.work_date)} · {formatTimeRange(schedule.start_time, schedule.end_time)}
          </Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: meta.background, borderColor: meta.border }]}>
          <Text style={[styles.statusText, { color: meta.text }]}>{meta.label}</Text>
        </View>
      </View>

      {schedule.notes ? <Text style={styles.notes}>{schedule.notes}</Text> : null}

      <View style={styles.timesBox}>
        <View style={styles.timeItem}>
          <Text style={styles.timeLabel}>Check-in</Text>
          <Text style={styles.timeValue}>
            {schedule.check_in_at ? formatDateTime(schedule.check_in_at) : 'Belum check-in'}
          </Text>
        </View>
        <View style={styles.timeItem}>
          <Text style={styles.timeLabel}>Check-out</Text>
          <Text style={styles.timeValue}>
            {schedule.check_out_at ? formatDateTime(schedule.check_out_at) : 'Belum check-out'}
          </Text>
        </View>
      </View>

      {schedule.status_kehadiran === 'telat' && schedule.terlambat_menit > 0 ? (
        <Text style={styles.lateText}>Terlambat {schedule.terlambat_menit} menit dari jadwal.</Text>
      ) : null}

      <Text style={styles.versionText}>Versi jadwal {schedule.version}</Text>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerText: {
    flex: 1,
  },
  employeeName: {
    color: colors.navy,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 3,
  },
  dateText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  notes: {
    color: colors.navy,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  timesBox: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  timeItem: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 10,
  },
  timeLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  timeValue: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  lateText: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 8,
  },
  versionText: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 10,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
});
