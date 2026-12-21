export interface ApiError {
  code: string;
  title: string;
  message: string;
  action: string;
}

export interface Profile {
  user_id: string;
  tenant_id: string;
  business_name: string;
  nama: string;
  email: string;
  role: 'owner' | 'employee';
  supervisor_absensi: boolean;
  can_manage: boolean;
}

export interface EmployeeOption {
  id: string;
  nama: string;
  email: string;
  supervisor_absensi: boolean;
}

export type ScheduleStatus = 'aktif' | 'dibatalkan';
export type AttendanceStatus = 'hadir' | 'telat' | 'belum_checkin' | 'dibatalkan';

export interface Schedule {
  id: string;
  tenant_id: string;
  employee_id: string;
  employee_name: string;
  work_date: string;
  start_time: string;
  end_time: string;
  notes: string;
  status: ScheduleStatus;
  version: number;
  check_in_at: string | null;
  check_out_at: string | null;
  status_kehadiran: AttendanceStatus;
  terlambat_menit: number;
  created_at?: string;
  updated_at?: string;
}

export interface ScheduleListResponse {
  from: string;
  to: string;
  can_manage: boolean;
  employee_id: string | null;
  schedules: Schedule[];
}

export interface ScheduleMutationResponse {
  ok: boolean;
  schedule: Schedule;
  message: string;
}

export interface ScheduleHistoryEntry {
  id: number;
  schedule_id: string;
  work_date: string;
  start_time: string;
  end_time: string;
  notes: string;
  status: ScheduleStatus;
  version: number;
  action: 'dibuat' | 'diubah' | 'dibatalkan';
  changed_by: string | null;
  changed_by_name: string;
  changed_at: string;
}

export interface ScheduleHistoryResponse {
  schedule_id: string;
  employee_id: string;
  history: ScheduleHistoryEntry[];
}

export interface RecapSummary {
  total_semua: number;
  total_jadwal: number;
  hadir: number;
  telat: number;
  belum_checkin: number;
  selesai: number;
  dibatalkan: number;
}

export interface RecapEmployee extends RecapSummary {
  employee_id: string;
  employee_name: string;
}

export interface RecapItem {
  id: string;
  tenant_id: string;
  employee_id: string;
  employee_name: string;
  work_date: string;
  start_time: string;
  end_time: string;
  notes: string;
  status: ScheduleStatus;
  version: number;
  check_in_at: string | null;
  check_out_at: string | null;
  status_kehadiran: AttendanceStatus;
  terlambat_menit: number;
}

export interface RecapResponse {
  from: string;
  to: string;
  can_manage: boolean;
  employee_id: string | null;
  summary: RecapSummary;
  employees: RecapEmployee[];
  items: RecapItem[];
}

export interface ScheduleSavePayload {
  id?: string;
  employee_id: string;
  work_date: string;
  start_time: string;
  end_time: string;
  notes: string;
}
