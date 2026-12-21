-- Foto absensi wajib + lokasi GPS untuk check-in.

alter table public.attendance_events
  add column if not exists photo_path text,
  add column if not exists lat double precision,
  add column if not exists lng double precision,
  add column if not exists distance_m integer;
