\set ON_ERROR_STOP on

-- Gaji: contoh spec 415.000; toleransi; tanpa check-out menahan persetujuan; setelan berubah tidak mengubah slip;
-- slip orang lain tidak terlihat; bayar dari laci sekali.

begin;

insert into auth.users (id, email) values
  ('d2000000-0000-4000-8000-000000000001', 'owner-payroll@test.local'),
  ('d2000000-0000-4000-8000-000000000002', 'emp-payroll-1@test.local'),
  ('d2000000-0000-4000-8000-000000000003', 'emp-payroll-2@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'd2000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Gaji Test') as payroll_tenant \gset
select set_config('test.payroll_tenant', :'payroll_tenant', false);
reset role;

update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'payroll_tenant';
insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode)
values
  ('d2000000-0000-4000-8000-000000000002', :'payroll_tenant', 'employee', 'Karyawan Gaji 1', 'emp-payroll-1@test.local', true, 'password'),
  ('d2000000-0000-4000-8000-000000000003', :'payroll_tenant', 'employee', 'Karyawan Gaji 2', 'emp-payroll-2@test.local', true, 'password');

-- Jadwal seminggu 7-12 Des 2026 jam 08:00-16:00.
insert into public.attendance_schedules (tenant_id, employee_id, work_date, start_time, end_time, created_by)
select :'payroll_tenant', 'd2000000-0000-4000-8000-000000000002',
  date '2026-12-07' + n, '08:00', '16:00', 'd2000000-0000-4000-8000-000000000001'
from generate_series(0, 5) as n;

insert into public.attendance_events (tenant_id, schedule_id, employee_id, event_type, occurred_at, created_by)
select :'payroll_tenant', s.id, s.employee_id, 'check_in',
  (s.work_date + s.start_time) at time zone 'Asia/Jakarta' + (case when s.work_date = date '2026-12-07' then interval '20 minutes' else interval '0' end),
  s.employee_id
from public.attendance_schedules s
where s.tenant_id = :'payroll_tenant' and s.employee_id = 'd2000000-0000-4000-8000-000000000002';
insert into public.attendance_events (tenant_id, schedule_id, employee_id, event_type, occurred_at, created_by)
select :'payroll_tenant', s.id, s.employee_id, 'check_out',
  (s.work_date + s.end_time) at time zone 'Asia/Jakarta', s.employee_id
from public.attendance_schedules s
where s.tenant_id = :'payroll_tenant' and s.employee_id = 'd2000000-0000-4000-8000-000000000002';

-- Karyawan 2: dua hari, satu telat tepat 10 menit (toleransi), hari kedua belum check-out di draf pertama.
insert into public.attendance_schedules (tenant_id, employee_id, work_date, start_time, end_time, created_by)
values
  (:'payroll_tenant', 'd2000000-0000-4000-8000-000000000003', date '2026-12-07', '08:00', '16:00', 'd2000000-0000-4000-8000-000000000001'),
  (:'payroll_tenant', 'd2000000-0000-4000-8000-000000000003', date '2026-12-08', '08:00', '16:00', 'd2000000-0000-4000-8000-000000000001');
insert into public.attendance_events (tenant_id, schedule_id, employee_id, event_type, occurred_at, created_by)
select :'payroll_tenant', s.id, s.employee_id, 'check_in',
  (s.work_date + s.start_time) at time zone 'Asia/Jakarta' + (case when s.work_date = date '2026-12-08' then interval '10 minutes' else interval '0' end),
  s.employee_id
from public.attendance_schedules s
where s.tenant_id = :'payroll_tenant' and s.employee_id = 'd2000000-0000-4000-8000-000000000003';
insert into public.attendance_events (tenant_id, schedule_id, employee_id, event_type, occurred_at, created_by)
select :'payroll_tenant', s.id, s.employee_id, 'check_out',
  (s.work_date + s.end_time) at time zone 'Asia/Jakarta', s.employee_id
from public.attendance_schedules s
where s.tenant_id = :'payroll_tenant' and s.employee_id = 'd2000000-0000-4000-8000-000000000003'
  and s.work_date = date '2026-12-07';

set role authenticated;
select set_config('request.jwt.claim.sub', 'd2000000-0000-4000-8000-000000000001', false);
select public.payroll_setting_set(
  'd2000000-0000-4000-8000-000000000002', 'harian', 60000, 'mingguan',
  'per_kejadian', 5000, 1, 10, null, 0, 10000, '[]'::jsonb) as payroll_setting_1 \gset
select public.payroll_setting_set(
  'd2000000-0000-4000-8000-000000000003', 'harian', 50000, 'mingguan',
  'per_kejadian', 5000, 1, 10, null, 0, 0,
  jsonb_build_array(jsonb_build_object('label', 'Tambahan rutin', 'amount', 7000))) as payroll_setting_2 \gset

select public.payroll_draft(date '2026-12-07', date '2026-12-12') ->> 'id' as payroll_run_1 \gset
select set_config('test.payroll_run_1', :'payroll_run_1', false);
select 1 / (case when (select net_amount from public.payroll_slips where run_id = :'payroll_run_1' and user_id = 'd2000000-0000-4000-8000-000000000002') = 415000
  and (select blocked from public.payroll_slips where run_id = :'payroll_run_1' and user_id = 'd2000000-0000-4000-8000-000000000002') = false then 1 else 0 end) as assert_spec_example_415000;
select 1 / (case when (select blocked from public.payroll_slips where run_id = :'payroll_run_1' and user_id = 'd2000000-0000-4000-8000-000000000003') = true
  and (select late_cut from public.payroll_slips where run_id = :'payroll_run_1' and user_id = 'd2000000-0000-4000-8000-000000000003') = 0 then 1 else 0 end) as assert_blocked_and_tolerance;

do $$
begin
  begin
    perform public.payroll_approve(current_setting('test.payroll_run_1')::uuid);
    raise exception 'Persetujuan berhasil saat ada slip terblokir';
  exception when others then
    if sqlerrm not like '%DATA_BELUM_LENGKAP%' then raise; end if;
  end;
end $$;
reset role;

-- Lengkapi check-out karyawan 2, hapus draf, buat ulang.
insert into public.attendance_events (tenant_id, schedule_id, employee_id, event_type, occurred_at, created_by)
select :'payroll_tenant', s.id, s.employee_id, 'check_out',
  (s.work_date + s.end_time) at time zone 'Asia/Jakarta', s.employee_id
from public.attendance_schedules s
where s.tenant_id = :'payroll_tenant' and s.employee_id = 'd2000000-0000-4000-8000-000000000003'
  and s.work_date = date '2026-12-08';

set role authenticated;
select set_config('request.jwt.claim.sub', 'd2000000-0000-4000-8000-000000000001', false);
select public.payroll_draft_delete(:'payroll_run_1'::uuid) as payroll_deleted \gset
select public.payroll_draft(date '2026-12-07', date '2026-12-12') ->> 'id' as payroll_run_2 \gset
select set_config('test.payroll_run_2', :'payroll_run_2', false);

-- Penyesuaian manual dengan alasan sebelum setujui.
select public.payroll_adjust(
  (select id from public.payroll_slips where run_id = :'payroll_run_2' and user_id = 'd2000000-0000-4000-8000-000000000002'),
  5000, 'Bonus lembur manual') as payroll_adjusted \gset
select 1 / (case when (:'payroll_adjusted'::jsonb ->> 'net_amount')::numeric = 420000 then 1 else 0 end) as assert_manual_adjustment;

-- Ubah setelan setelah draf: slip lama tidak berubah.
select public.payroll_setting_set(
  'd2000000-0000-4000-8000-000000000002', 'harian', 99999, 'mingguan',
  'per_kejadian', 5000, 1, 10, null, 0, 10000, '[]'::jsonb) as payroll_setting_changed \gset
select public.payroll_approve(:'payroll_run_2'::uuid) as payroll_approved \gset
do $$
begin
  begin
    perform public.payroll_adjust(
      (select id from public.payroll_slips where run_id = current_setting('test.payroll_run_2')::uuid and user_id = 'd2000000-0000-4000-8000-000000000002'),
      1000, 'Terlalu lambat');
    raise exception 'Penyesuaian pada slip terkunci berhasil';
  exception when others then
    if sqlerrm not like '%SLIP_TERKUNCI%' then raise; end if;
  end;
end $$;
reset role;

-- Slip sendiri saja yang terlihat karyawan.
set role authenticated;
select set_config('request.jwt.claim.sub', 'd2000000-0000-4000-8000-000000000002', false);
select 1 / (case when jsonb_array_length(public.payroll_my_slips() -> 'slips') = 1
  and ((public.payroll_my_slips() -> 'slips') -> 0 ->> 'user_id') = 'd2000000-0000-4000-8000-000000000002'
  and ((public.payroll_my_slips() -> 'slips') -> 0 ->> 'net_amount')::numeric = 420000 then 1 else 0 end) as assert_own_slip_only_unchanged;
reset role;

-- Bayar dari laci sekali: 420.000 + 107.000 = 527.000.
set role authenticated;
select set_config('request.jwt.claim.sub', 'd2000000-0000-4000-8000-000000000001', false);
select public.shift_open('tablet-gaji', 1000000, false, 'shift-gaji-1') ->> 'id' as payroll_shift \gset
select set_config('test.payroll_shift', :'payroll_shift', false);
select public.payroll_mark_paid(:'payroll_run_2'::uuid, 'laci', current_setting('test.payroll_shift')::uuid, '') as payroll_paid \gset
select 1 / (case when (:'payroll_paid'::jsonb ->> 'total_paid')::numeric = 527000
  and (:'payroll_paid'::jsonb ->> 'status') = 'paid' then 1 else 0 end) as assert_paid_total;
select public.payroll_mark_paid(:'payroll_run_2'::uuid, 'laci', current_setting('test.payroll_shift')::uuid, '') as payroll_paid_replay \gset
reset role;
select 1 / (case when (select count(*) from public.cash_movements m where m.kind = 'payroll_out') = 1
  and (public.cash_shift_components(:'payroll_shift') ->> 'expected_cash')::numeric = 473000 then 1 else 0 end) as assert_paid_once_from_drawer;

rollback;

select 1 as specs_payroll_test_pass;
