\set ON_ERROR_STOP on

-- Izin karyawan baru (void/discount/purchase/debt) + sesi per aplikasi.

begin;

insert into auth.users (id, email) values
  ('a1000000-0000-4000-8000-000000000001', 'owner-access@test.local'),
  ('a1000000-0000-4000-8000-000000000002', 'emp-access@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Access Test') as access_tenant \gset
select set_config('test.access_tenant', :'access_tenant', false);
reset role;

insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode)
values ('a1000000-0000-4000-8000-000000000002', :'access_tenant', 'employee', 'Karyawan Access', 'emp-access@test.local', true, 'password');

-- Bawaan mati untuk izin baru.
select 1 / (case when (select void_access from public.profiles where user_id = 'a1000000-0000-4000-8000-000000000002') = false
  and (select debt_access from public.profiles where user_id = 'a1000000-0000-4000-8000-000000000002') = false then 1 else 0 end) as assert_default_access_false;

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', false);
select public.panel_employee_set_access('a1000000-0000-4000-8000-000000000002', true, true, false, true, false) as granted_access \gset
select 1 / (case when (:'granted_access'::jsonb ->> 'void_access')::boolean
  and (:'granted_access'::jsonb ->> 'purchase_access')::boolean
  and not (:'granted_access'::jsonb ->> 'debt_access')::boolean then 1 else 0 end) as assert_set_access_payload;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', false);
select 1 / (case when public.current_user_has_void_access() and public.current_user_has_kasir_access()
  and not public.current_user_has_debt_access() then 1 else 0 end) as assert_employee_helpers;
do $$
begin
  begin
    perform public.panel_employee_set_access('a1000000-0000-4000-8000-000000000002', p_void_access := true);
    raise exception 'Karyawan berhasil mengubah izin sendiri';
  exception when others then
    if sqlerrm not like '%AKSES_KHUSUS_PEMILIK%' then raise; end if;
  end;
end $$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', false);
select 1 / (case when ((public.panel_employees_list() -> 'employees') -> 0) ? 'login_terakhir'
  and ((public.panel_employees_list() -> 'employees') -> 0) ? 'void_access' then 1 else 0 end) as assert_list_has_new_fields;
reset role;

-- Sesi per aplikasi: register POS perangkat B mencabut perangkat A di pos, bukan di absensi.
set role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', false);
select public.app_session_register('pos', 'tablet-a', 'Tablet A') ->> 'id' as session_a \gset
select public.app_session_register('absensi', 'tablet-a', 'HP A') ->> 'id' as session_absensi \gset
select public.app_session_register('pos', 'tablet-b', 'Tablet B') ->> 'id' as session_b \gset
select set_config('test.session_a', :'session_a', false);
select set_config('test.session_b', :'session_b', false);
select set_config('test.session_absensi', :'session_absensi', false);
select 1 / (case when not (public.app_session_status(:'session_a'::uuid) ->> 'valid')::boolean
  and (public.app_session_status(:'session_b'::uuid) ->> 'valid')::boolean
  and (public.app_session_status(:'session_absensi'::uuid) ->> 'valid')::boolean then 1 else 0 end) as assert_session_per_app;
reset role;

select 1 / (case when not has_table_privilege('authenticated', 'public.user_app_sessions', 'SELECT') then 1 else 0 end) as assert_no_direct_select_sessions;

-- Pemilik mencabut semua sesi karyawan.
set role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', false);
select public.panel_employee_revoke_sessions('a1000000-0000-4000-8000-000000000002') as revoked_sessions \gset
select 1 / (case when (:'revoked_sessions'::jsonb ->> 'sesi_dicabut')::int >= 2 then 1 else 0 end) as assert_revoke_count;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', false);
select 1 / (case when not (public.app_session_status(:'session_b'::uuid) ->> 'valid')::boolean then 1 else 0 end) as assert_sessions_revoked;
reset role;

rollback;

select 1 as specs_employee_access_test_pass;
