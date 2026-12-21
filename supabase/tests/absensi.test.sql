\set ON_ERROR_STOP on

begin;

insert into auth.users (id, email) values
  ('e0000000-0000-4000-8000-000000000001', 'owner-absensi@test.local'),
  ('e0000000-0000-4000-8000-000000000002', 'spv-absensi@test.local'),
  ('e0000000-0000-4000-8000-000000000003', 'emp-absensi-1@test.local'),
  ('e0000000-0000-4000-8000-000000000004', 'emp-absensi-2@test.local'),
  ('e0000000-0000-4000-8000-000000000005', 'owner-absensi-lain@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Absensi Test') as absensi_tenant \gset
reset role;

update public.tenant_admin_meta
set plan = 'Pro'
where tenant_id = :'absensi_tenant';

set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000005', false);
select public.create_tenant('Usaha Absensi Lain') as absensi_tenant_lain \gset
reset role;

insert into public.profiles (
  user_id, tenant_id, role, full_name, email, is_active, supervisor_absensi, access_mode
) values
  ('e0000000-0000-4000-8000-000000000002', :'absensi_tenant', 'employee', 'Supervisor Absensi', 'spv-absensi@test.local', true, true, 'password'),
  ('e0000000-0000-4000-8000-000000000003', :'absensi_tenant', 'employee', 'Karyawan Satu', 'emp-absensi-1@test.local', true, false, 'password'),
  ('e0000000-0000-4000-8000-000000000004', :'absensi_tenant', 'employee', 'Karyawan Dua', 'emp-absensi-2@test.local', true, false, 'password')
on conflict (user_id) do update
  set full_name = excluded.full_name,
      supervisor_absensi = excluded.supervisor_absensi,
      is_active = excluded.is_active;

select 1 / (case when (select relrowsecurity from pg_class where oid = 'public.attendance_schedules'::regclass) then 1 else 0 end) as assert_schedules_rls;
select 1 / (case when (select relrowsecurity from pg_class where oid = 'public.attendance_schedule_history'::regclass) then 1 else 0 end) as assert_history_rls;
select 1 / (case when (select relrowsecurity from pg_class where oid = 'public.attendance_events'::regclass) then 1 else 0 end) as assert_events_rls;
select 1 / (case when not has_table_privilege('authenticated', 'public.attendance_schedules', 'SELECT') then 1 else 0 end) as assert_no_direct_select;
select 1 / (case when not has_table_privilege('anon', 'public.attendance_events', 'INSERT') then 1 else 0 end) as assert_no_anon_insert;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000003', false);
do $$
begin
  begin
    perform count(*) from public.attendance_schedules;
    raise exception 'Karyawan dapat membaca tabel attendance_schedules langsung';
  exception when insufficient_privilege then
    null;
  end;
  begin
    perform public.absensi_karyawan_list();
    raise exception 'Karyawan biasa dapat membuka daftar karyawan supervisor';
  exception when others then
    if sqlerrm not like '%AKSES_KHUSUS_SUPERVISOR%' then
      raise;
    end if;
  end;
  begin
    perform public.absensi_jadwal_simpan(
      'e0000000-0000-4000-8000-000000000003',
      current_date + 1,
      time '08:00',
      time '12:00'
    );
    raise exception 'Karyawan biasa dapat membuat jadwal';
  exception when others then
    if sqlerrm not like '%AKSES_KHUSUS_SUPERVISOR%' then
      raise;
    end if;
  end;
end $$;
reset role;

-- H1: supervisor (team leader) membuat, mengubah, dan membatalkan jadwal dengan histori.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000002', false);
select 1 / (case when jsonb_array_length(public.absensi_karyawan_list()) >= 2 then 1 else 0 end) as assert_supervisor_can_list_employees;
select public.absensi_jadwal_simpan(
  'e0000000-0000-4000-8000-000000000003',
  date '2026-12-22',
  time '08:00',
  time '12:00',
  'Shift pagi'
) as jadwal_histori \gset
select set_config('test.jadwal_histori', :'jadwal_histori', false);

select 1 / (case when (:'jadwal_histori'::jsonb ->> 'id') is not null then 1 else 0 end) as assert_schedule_created;
select 1 / (case when (:'jadwal_histori'::jsonb ->> 'version')::int = 1 then 1 else 0 end) as assert_schedule_version_1;
select 1 / (case when jsonb_array_length(public.absensi_jadwal_riwayat((:'jadwal_histori'::jsonb ->> 'id')::uuid) -> 'history') = 1 then 1 else 0 end) as assert_history_initial;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000002', false);
select public.absensi_jadwal_simpan(
  'e0000000-0000-4000-8000-000000000003',
  date '2026-12-22',
  time '09:00',
  time '13:00',
  'Shift pagi diperbarui',
  (:'jadwal_histori'::jsonb ->> 'id')::uuid
) as jadwal_histori_update \gset
select set_config('test.jadwal_histori_update', :'jadwal_histori_update', false);
select 1 / (case when (:'jadwal_histori_update'::jsonb ->> 'version')::int = 2 then 1 else 0 end) as assert_schedule_version_2;
select 1 / (case when (public.absensi_jadwal_riwayat((:'jadwal_histori'::jsonb ->> 'id')::uuid) -> 'history' -> 0 ->> 'start_time') = '08:00:00' then 1 else 0 end) as assert_history_original_preserved;
select 1 / (case when (public.absensi_jadwal_riwayat((:'jadwal_histori'::jsonb ->> 'id')::uuid) -> 'history' -> 1 ->> 'start_time') = '09:00:00' then 1 else 0 end) as assert_history_updated_preserved;
select 1 / (case when jsonb_array_length(public.absensi_jadwal_riwayat((:'jadwal_histori'::jsonb ->> 'id')::uuid) -> 'history') = 2 then 1 else 0 end) as assert_history_two_versions;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000003', false);
do $$
begin
  begin
    perform public.absensi_jadwal_simpan(
      'e0000000-0000-4000-8000-000000000003',
      date '2026-12-22',
      time '09:00',
      time '13:00',
      'Tidak boleh berubah',
      ((((current_setting('test.jadwal_histori')::jsonb ->> 'id'))::uuid))::uuid
    );
    raise exception 'Karyawan biasa dapat mengubah jadwal';
  exception when others then
    if sqlerrm not like '%AKSES_KHUSUS_SUPERVISOR%' then
      raise;
    end if;
  end;
end $$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000001', false);
select public.absensi_jadwal_batal((:'jadwal_histori'::jsonb ->> 'id')::uuid) as jadwal_histori_batal \gset
select 1 / (case when (:'jadwal_histori_batal'::jsonb ->> 'status') = 'dibatalkan' then 1 else 0 end) as assert_schedule_cancelled;
select 1 / (case when jsonb_array_length(public.absensi_jadwal_riwayat((:'jadwal_histori'::jsonb ->> 'id')::uuid) -> 'history') = 3 then 1 else 0 end) as assert_history_three_versions;
select 1 / (case when (public.absensi_jadwal_riwayat((:'jadwal_histori'::jsonb ->> 'id')::uuid) -> 'history' -> 2 ->> 'action') = 'dibatalkan' then 1 else 0 end) as assert_history_cancel_action;
select public.absensi_jadwal_batal((:'jadwal_histori'::jsonb ->> 'id')::uuid) as jadwal_histori_batal_ulang \gset
select 1 / (case when jsonb_array_length(public.absensi_jadwal_riwayat((:'jadwal_histori'::jsonb ->> 'id')::uuid) -> 'history') = 3 then 1 else 0 end) as assert_cancel_idempotent;

do $$
begin
  begin
    perform public.absensi_jadwal_simpan(
      'e0000000-0000-4000-8000-000000000003',
      date '2026-12-22',
      time '10:00',
      time '14:00',
      'Tidak boleh berubah',
      ((current_setting('test.jadwal_histori')::jsonb ->> 'id'))::uuid
    );
    raise exception 'Jadwal dibatalkan masih dapat diubah';
  exception when others then
    if sqlerrm not like '%JADWAL_DIBATALKAN%' then
      raise;
    end if;
  end;
end $$;
reset role;

-- H1/H2: banyak shift sehari diperbolehkan, duplikat persis ditolak database.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000002', false);
select public.absensi_jadwal_simpan(
  'e0000000-0000-4000-8000-000000000003',
  current_date,
  time '08:00',
  time '12:00',
  'Shift 1'
) as jadwal_hari_ini_1 \gset
select set_config('test.jadwal_hari_ini_1', :'jadwal_hari_ini_1', false);
select public.absensi_jadwal_simpan(
  'e0000000-0000-4000-8000-000000000003',
  current_date,
  time '13:00',
  time '17:00',
  'Shift 2'
) as jadwal_hari_ini_2 \gset
select set_config('test.jadwal_hari_ini_2', :'jadwal_hari_ini_2', false);
select 1 / (case when jsonb_array_length(public.absensi_jadwal_list(current_date, current_date) -> 'schedules') >= 2 then 1 else 0 end) as assert_multiple_shifts_same_day;

do $$
begin
  begin
    perform public.absensi_jadwal_simpan(
      'e0000000-0000-4000-8000-000000000003',
      current_date,
      time '08:00',
      time '12:00',
      'Duplikat'
    );
    raise exception 'Jadwal duplikat berhasil dibuat';
  exception when others then
    if sqlerrm not like '%JADWAL_DUPLIKAT%' then
      raise;
    end if;
  end;
  begin
    perform public.absensi_jadwal_simpan(
      'e0000000-0000-4000-8000-000000000003',
      current_date,
      time '18:00',
      time '17:00'
    );
    raise exception 'Jadwal dengan jam selesai sebelum mulai berhasil dibuat';
  exception when others then
    if sqlerrm not like '%WAKTU_TIDAK_VALID%' then
      raise;
    end if;
  end;
end $$;
reset role;

-- H2: check-in/out hanya untuk jadwal milik sendiri, satu kali per jadwal.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000004', false);
do $$
begin
  begin
    perform public.absensi_check_in(((current_setting('test.jadwal_hari_ini_1')::jsonb ->> 'id'))::uuid);
    raise exception 'Karyawan lain berhasil check-in pada jadwal bukan miliknya';
  exception when others then
    if sqlerrm not like '%JADWAL_TIDAK_DITEMUKAN%' then
      raise;
    end if;
  end;
  begin
    perform public.absensi_check_out(((current_setting('test.jadwal_hari_ini_1')::jsonb ->> 'id'))::uuid);
    raise exception 'Karyawan lain berhasil check-out pada jadwal bukan miliknya';
  exception when others then
    if sqlerrm not like '%JADWAL_TIDAK_DITEMUKAN%' then
      raise;
    end if;
  end;
end $$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000003', false);
do $$
begin
  begin
    perform public.absensi_check_out(((current_setting('test.jadwal_hari_ini_1')::jsonb ->> 'id'))::uuid);
    raise exception 'Check-out berhasil sebelum check-in';
  exception when others then
    if sqlerrm not like '%BELUM_CHECK_IN%' then
      raise;
    end if;
  end;
end $$;
select public.absensi_check_in((:'jadwal_hari_ini_1'::jsonb ->> 'id')::uuid) as checkin_1 \gset
select set_config('test.checkin_1', :'checkin_1', false);
select 1 / (case when (:'checkin_1'::jsonb ->> 'check_in_at') is not null then 1 else 0 end) as assert_checkin_saved;
select 1 / (case when (:'checkin_1'::jsonb ->> 'status_kehadiran') in ('hadir', 'telat') then 1 else 0 end) as assert_checkin_status;

do $$
begin
  begin
    perform public.absensi_check_in(((current_setting('test.jadwal_hari_ini_1')::jsonb ->> 'id'))::uuid);
    raise exception 'Check-in duplikat berhasil';
  exception when others then
    if sqlerrm not like '%SUDAH_CHECK_IN%' then
      raise;
    end if;
  end;
end $$;

select public.absensi_check_in((:'jadwal_hari_ini_2'::jsonb ->> 'id')::uuid) as checkin_2 \gset
select 1 / (case when (:'checkin_2'::jsonb ->> 'check_in_at') is not null then 1 else 0 end) as assert_second_shift_checkin_saved;
select public.absensi_check_out((:'jadwal_hari_ini_1'::jsonb ->> 'id')::uuid) as checkout_1 \gset
select set_config('test.checkout_1', :'checkout_1', false);
select 1 / (case when (:'checkout_1'::jsonb ->> 'check_out_at') is not null then 1 else 0 end) as assert_checkout_saved;

do $$
begin
  begin
    perform public.absensi_check_out(((current_setting('test.jadwal_hari_ini_1')::jsonb ->> 'id'))::uuid);
    raise exception 'Check-out duplikat berhasil';
  exception when others then
    if sqlerrm not like '%SUDAH_CHECK_OUT%' then
      raise;
    end if;
  end;
end $$;
reset role;

select 1 / (case when (select count(*) from public.attendance_events where schedule_id = (:'jadwal_hari_ini_1'::jsonb ->> 'id')::uuid and event_type = 'check_in') = 1 then 1 else 0 end) as assert_single_checkin_row;
select 1 / (case when (select count(*) from public.attendance_events where schedule_id = (:'jadwal_hari_ini_1'::jsonb ->> 'id')::uuid and event_type = 'check_out') = 1 then 1 else 0 end) as assert_single_checkout_row;

-- H3: rekap hadir/telat/belum check-in/selesai/dibatalkan cocok dengan data mentah.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000002', false);
select public.absensi_jadwal_simpan(
  'e0000000-0000-4000-8000-000000000004',
  date '2026-12-20',
  time '08:00',
  time '17:00',
  'Rekap hadir'
) as rekap_a \gset
select set_config('test.rekap_a', :'rekap_a', false);
select public.absensi_jadwal_simpan(
  'e0000000-0000-4000-8000-000000000004',
  date '2026-12-20',
  time '09:00',
  time '12:00',
  'Rekap telat'
) as rekap_b \gset
select set_config('test.rekap_b', :'rekap_b', false);
select public.absensi_jadwal_simpan(
  'e0000000-0000-4000-8000-000000000004',
  date '2026-12-20',
  time '13:00',
  time '18:00',
  'Rekap belum'
) as rekap_c \gset
select set_config('test.rekap_c', :'rekap_c', false);
select public.absensi_jadwal_simpan(
  'e0000000-0000-4000-8000-000000000004',
  date '2026-12-20',
  time '19:00',
  time '21:00',
  'Rekap batal'
) as rekap_d \gset
select set_config('test.rekap_d', :'rekap_d', false);
select public.absensi_jadwal_batal((:'rekap_d'::jsonb ->> 'id')::uuid) as rekap_d_batal \gset
select public.absensi_jadwal_simpan(
  'e0000000-0000-4000-8000-000000000004',
  date '2026-12-21',
  time '08:00',
  time '12:00',
  'Di luar rentang'
) as rekap_luar \gset
reset role;

insert into public.attendance_events (tenant_id, schedule_id, employee_id, event_type, occurred_at, created_by) values
  (:'absensi_tenant', (:'rekap_a'::jsonb ->> 'id')::uuid, 'e0000000-0000-4000-8000-000000000004', 'check_in', timestamptz '2026-12-20 07:55:00+07', 'e0000000-0000-4000-8000-000000000004'),
  (:'absensi_tenant', (:'rekap_a'::jsonb ->> 'id')::uuid, 'e0000000-0000-4000-8000-000000000004', 'check_out', timestamptz '2026-12-20 17:05:00+07', 'e0000000-0000-4000-8000-000000000004'),
  (:'absensi_tenant', (:'rekap_b'::jsonb ->> 'id')::uuid, 'e0000000-0000-4000-8000-000000000004', 'check_in', timestamptz '2026-12-20 09:10:00+07', 'e0000000-0000-4000-8000-000000000004');

set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000002', false);
select public.absensi_rekap(date '2026-12-20', date '2026-12-20') as rekap_hasil \gset
select set_config('test.rekap_hasil', :'rekap_hasil', false);
select 1 / (case when (:'rekap_hasil'::jsonb -> 'summary' ->> 'total_semua')::int = 4 then 1 else 0 end) as assert_rekap_total_semua;
select 1 / (case when (:'rekap_hasil'::jsonb -> 'summary' ->> 'total_jadwal')::int = 3 then 1 else 0 end) as assert_rekap_total_jadwal;
select 1 / (case when (:'rekap_hasil'::jsonb -> 'summary' ->> 'hadir')::int = 1 then 1 else 0 end) as assert_rekap_hadir;
select 1 / (case when (:'rekap_hasil'::jsonb -> 'summary' ->> 'telat')::int = 1 then 1 else 0 end) as assert_rekap_telat;
select 1 / (case when (:'rekap_hasil'::jsonb -> 'summary' ->> 'belum_checkin')::int = 1 then 1 else 0 end) as assert_rekap_belum;
select 1 / (case when (:'rekap_hasil'::jsonb -> 'summary' ->> 'selesai')::int = 1 then 1 else 0 end) as assert_rekap_selesai;
select 1 / (case when (:'rekap_hasil'::jsonb -> 'summary' ->> 'dibatalkan')::int = 1 then 1 else 0 end) as assert_rekap_dibatalkan;
select 1 / (case when jsonb_array_length(:'rekap_hasil'::jsonb -> 'items') = 4 then 1 else 0 end) as assert_rekap_items;
select 1 / (case when (:'rekap_hasil'::jsonb -> 'items' -> 1 ->> 'terlambat_menit')::int = 10 then 1 else 0 end) as assert_rekap_terlambat_menit;
reset role;

select 1 / (case when (:'rekap_hasil'::jsonb -> 'summary') = (
  select jsonb_build_object(
    'total_semua', count(*),
    'total_jadwal', count(*) filter (where s.status = 'aktif'),
    'hadir', count(*) filter (where s.status = 'aktif' and e.check_in_at is not null and e.check_in_at <= ((s.work_date + s.start_time) at time zone 'Asia/Jakarta')),
    'telat', count(*) filter (where s.status = 'aktif' and e.check_in_at is not null and e.check_in_at > ((s.work_date + s.start_time) at time zone 'Asia/Jakarta')),
    'belum_checkin', count(*) filter (where s.status = 'aktif' and e.check_in_at is null),
    'selesai', count(*) filter (where s.status = 'aktif' and e.check_out_at is not null),
    'dibatalkan', count(*) filter (where s.status = 'dibatalkan')
  )
  from public.attendance_schedules s
  left join (
    select schedule_id,
      max(occurred_at) filter (where event_type = 'check_in') as check_in_at,
      max(occurred_at) filter (where event_type = 'check_out') as check_out_at
    from public.attendance_events
    group by schedule_id
  ) e on e.schedule_id = s.id
  where s.tenant_id = :'absensi_tenant'
    and s.work_date between date '2026-12-20' and date '2026-12-20'
) then 1 else 0 end) as assert_rekap_matches_raw;
reset role;

-- Rekap biasa (bukan supervisor) hanya boleh melihat rekap dirinya sendiri.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000003', false);
do $$
begin
  begin
    perform public.absensi_rekap(null, null, 'e0000000-0000-4000-8000-000000000004');
    raise exception 'Karyawan biasa dapat melihat rekap karyawan lain';
  exception when others then
    if sqlerrm not like '%AKSES_DITOLAK%' then
      raise;
    end if;
  end;
end $$;
select 1 / (case when (public.absensi_rekap(current_date, current_date) -> 'employee_id') = 'e0000000-0000-4000-8000-000000000003' then 1 else 0 end) as assert_self_recap_only;
reset role;

-- Isolasi lintas tenant.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000005', false);
select 1 / (case when jsonb_array_length(public.absensi_jadwal_list(date '2026-12-20', date '2026-12-21') -> 'schedules') = 0 then 1 else 0 end) as assert_other_tenant_no_schedules;
do $$
begin
  begin
    perform public.absensi_jadwal_riwayat(((current_setting('test.rekap_a')::jsonb ->> 'id'))::uuid);
    raise exception 'Pemilik tenant lain dapat membaca riwayat jadwal';
  exception when others then
    if sqlerrm not like '%JADWAL_TIDAK_DITEMUKAN%' then
      raise;
    end if;
  end;
  begin
    perform public.absensi_jadwal_simpan(
      'e0000000-0000-4000-8000-000000000003',
      date '2026-12-23',
      time '08:00',
      time '12:00',
      'Lintas tenant'
    );
    raise exception 'Pemilik tenant lain dapat membuat jadwal karyawan tenant lain';
  exception when others then
    if sqlerrm not like '%KARYAWAN_TIDAK_DITEMUKAN%' then
      raise;
    end if;
  end;
end $$;
reset role;

-- Dashboard Panel Merchant memakai kehadiran nyata.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000001', false);
select 1 / (case when (public.panel_dashboard() -> 'summary' -> 'attendance_available')::boolean is true then 1 else 0 end) as assert_panel_attendance_available;
select 1 / (case when (public.panel_dashboard() -> 'summary' -> 'kehadiran_hari_ini') ?& array['hadir', 'telat', 'belum_checkin'] then 1 else 0 end) as assert_panel_attendance_fields;
reset role;

rollback;
