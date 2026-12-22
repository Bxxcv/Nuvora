-- Panel Merchant perlu membaca jadwal & event absensi.
-- RLS per tenant sudah aktif; ini hanya grant SELECT, tanpa akses tulis.
grant select on public.attendance_schedules to authenticated;
grant select on public.attendance_events to authenticated;
