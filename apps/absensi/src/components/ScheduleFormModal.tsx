import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import ErrorNotice from './ErrorNotice';
import { isValidDateText, isValidTimeText, jakartaDateString } from '../lib/date';
import { colors } from '../theme';
import type { ApiError, EmployeeOption, Schedule, ScheduleSavePayload } from '../types';

interface Props {
  initial: Schedule | null;
  employees: EmployeeOption[];
  saving: boolean;
  serverError: ApiError | null;
  onClose: () => void;
  onSubmit: (payload: ScheduleSavePayload) => void;
}

function validationError(title: string, message: string, action: string): ApiError {
  return { code: 'VAL-01', title, message, action };
}

export default function ScheduleFormModal({
  initial,
  employees,
  saving,
  serverError,
  onClose,
  onSubmit,
}: Props) {
  const [employeeId, setEmployeeId] = useState(initial?.employee_id || employees[0]?.id || '');
  const [workDate, setWorkDate] = useState(initial?.work_date || jakartaDateString());
  const [startTime, setStartTime] = useState(initial?.start_time?.slice(0, 5) || '08:00');
  const [endTime, setEndTime] = useState(initial?.end_time?.slice(0, 5) || '17:00');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [localError, setLocalError] = useState<ApiError | null>(null);

  const visibleError = localError || serverError;
  const editing = Boolean(initial);

  const submit = () => {
    const cleanDate = workDate.trim();
    const cleanStart = startTime.trim();
    const cleanEnd = endTime.trim();
    const cleanNotes = notes.trim();

    if (!employeeId) {
      setLocalError(
        validationError(
          'Karyawan Belum Dipilih',
          'Pilih salah satu karyawan yang akan mendapatkan jadwal shift.',
          'Ketuk nama karyawan pada daftar lalu simpan kembali.'
        )
      );
      return;
    }
    if (!isValidDateText(cleanDate)) {
      setLocalError(
        validationError(
          'Tanggal Jadwal Tidak Valid',
          'Gunakan format tanggal YYYY-MM-DD, contoh 2026-12-21.',
          'Perbaiki kolom tanggal lalu simpan kembali.'
        )
      );
      return;
    }
    if (!isValidTimeText(cleanStart) || !isValidTimeText(cleanEnd)) {
      setLocalError(
        validationError(
          'Jam Shift Tidak Valid',
          'Gunakan format jam 24 jam HH:MM, contoh 08:00 atau 17:30.',
          'Perbaiki jam mulai dan jam selesai lalu simpan kembali.'
        )
      );
      return;
    }
    if (cleanEnd <= cleanStart) {
      setLocalError(
        validationError(
          'Jam Selesai Tidak Valid',
          'Jam selesai harus lebih lambat daripada jam mulai shift.',
          'Ubah jam mulai atau jam selesai lalu simpan kembali.'
        )
      );
      return;
    }
    if (cleanNotes.length > 500) {
      setLocalError(
        validationError(
          'Catatan Terlalu Panjang',
          'Catatan jadwal maksimal 500 karakter.',
          'Persingkat catatan jadwal lalu simpan kembali.'
        )
      );
      return;
    }

    setLocalError(null);
    onSubmit({
      ...(initial ? { id: initial.id } : {}),
      employee_id: employeeId,
      work_date: cleanDate,
      start_time: cleanStart,
      end_time: cleanEnd,
      notes: cleanNotes,
    });
  };

  const selectedEmployee = employees.find((item) => item.id === employeeId);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderText}>
              <Text style={styles.sheetTitle}>{editing ? 'Edit Jadwal Shift' : 'Buat Jadwal Shift'}</Text>
              <Text style={styles.sheetSubtitle}>
                {editing
                  ? 'Versi lama tetap tersimpan di riwayat jadwal.'
                  : 'Jadwal manual untuk karyawan. Banyak shift dalam sehari diperbolehkan.'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} disabled={saving} accessibilityRole="button">
              <Text style={styles.closeText}>Tutup</Text>
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.formContent}>
            {visibleError ? <ErrorNotice error={visibleError} /> : null}

            <Text style={styles.label}>Karyawan</Text>
            {editing ? (
              <View style={styles.readonlyBox}>
                <Text style={styles.readonlyName}>
                  {initial?.employee_name || selectedEmployee?.nama || 'Karyawan'}
                </Text>
                <Text style={styles.readonlyHint}>
                  Karyawan pada jadwal yang sudah dibuat tidak dapat diganti. Batalkan jadwal lalu buat
                  jadwal baru bila perlu.
                </Text>
              </View>
            ) : employees.length === 0 ? (
              <View style={styles.readonlyBox}>
                <Text style={styles.readonlyName}>Belum ada karyawan aktif</Text>
                <Text style={styles.readonlyHint}>
                  Tambahkan atau aktifkan karyawan terlebih dahulu melalui Panel Merchant.
                </Text>
              </View>
            ) : (
              <View style={styles.employeeList}>
                {employees.map((employee) => {
                  const selected = employee.id === employeeId;
                  return (
                    <TouchableOpacity
                      key={employee.id}
                      style={[styles.employeeChip, selected && styles.employeeChipSelected]}
                      onPress={() => setEmployeeId(employee.id)}
                      disabled={saving}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.employeeChipText, selected && styles.employeeChipTextSelected]}>
                        {employee.nama}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={styles.label}>Tanggal (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={workDate}
              onChangeText={setWorkDate}
              placeholder="2026-12-21"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!saving}
              accessibilityLabel="Tanggal jadwal"
            />

            <View style={styles.timeRow}>
              <View style={styles.timeColumn}>
                <Text style={styles.label}>Jam Mulai (HH:MM)</Text>
                <TextInput
                  style={styles.input}
                  value={startTime}
                  onChangeText={setStartTime}
                  placeholder="08:00"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!saving}
                  accessibilityLabel="Jam mulai"
                />
              </View>
              <View style={styles.timeColumn}>
                <Text style={styles.label}>Jam Selesai (HH:MM)</Text>
                <TextInput
                  style={styles.input}
                  value={endTime}
                  onChangeText={setEndTime}
                  placeholder="17:00"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!saving}
                  accessibilityLabel="Jam selesai"
                />
              </View>
            </View>

            <Text style={styles.label}>Catatan (opsional)</Text>
            <TextInput
              style={[styles.input, styles.notesInput]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Contoh: shift pagi, serah terima kasir"
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
              editable={!saving}
              accessibilityLabel="Catatan jadwal"
            />
            <Text style={styles.counter}>{notes.trim().length}/500 karakter</Text>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.secondaryButton, saving && styles.disabled]}
                onPress={onClose}
                disabled={saving}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryButtonText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, (saving || employees.length === 0) && styles.disabled]}
                onPress={submit}
                disabled={saving || employees.length === 0}
                accessibilityRole="button"
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {editing ? 'Simpan Perubahan' : 'Simpan Jadwal'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
    maxHeight: '92%',
  },
  sheetHeader: {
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
  sheetHeaderText: {
    flex: 1,
  },
  sheetTitle: {
    color: colors.navy,
    fontSize: 18,
    fontWeight: '800',
  },
  sheetSubtitle: {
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
  formContent: {
    padding: 18,
    paddingBottom: 28,
  },
  label: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: colors.navy,
  },
  notesInput: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  counter: {
    color: colors.muted,
    fontSize: 10,
    textAlign: 'right',
    marginTop: 4,
  },
  employeeList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  employeeChip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  employeeChipSelected: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  employeeChipText: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  employeeChipTextSelected: {
    color: '#FFFFFF',
  },
  readonlyBox: {
    backgroundColor: colors.bg,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  readonlyName: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  readonlyHint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  timeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timeColumn: {
    flex: 1,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  primaryButton: {
    flex: 1.4,
    backgroundColor: colors.blue,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.6,
  },
});
