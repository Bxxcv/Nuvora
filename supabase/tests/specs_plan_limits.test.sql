\set ON_ERROR_STOP on

-- Batas paket v1: Free = pemilik + 5 karyawan aktif; nonaktif tidak dihitung;
-- reaktivasi dicek; diskon aktif Free maks 20; Pro tanpa batas.

begin;

insert into auth.users (id, email) values
  ('f0000000-0000-4000-8000-000000000001', 'owner-plan@test.local'),
  ('f0000000-0000-4000-8000-000000000002', 'emp-plan-1@test.local'),
  ('f0000000-0000-4000-8000-000000000003', 'emp-plan-2@test.local'),
  ('f0000000-0000-4000-8000-000000000004', 'emp-plan-3@test.local'),
  ('f0000000-0000-4000-8000-000000000005', 'emp-plan-4@test.local'),
  ('f0000000-0000-4000-8000-000000000006', 'emp-plan-5@test.local'),
  ('f0000000-0000-4000-8000-000000000007', 'emp-plan-6@test.local'),
  ('f0000000-0000-4000-8000-000000000008', 'emp-plan-7@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'f0000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Plan Test') as plan_tenant \gset
select set_config('test.plan_tenant', :'plan_tenant', false);
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'f0000000-0000-4000-8000-000000000001', false);
select 1 / (case when (public.panel_context() -> 'tenant' ->> 'user_limit')::int = 6 then 1 else 0 end) as assert_free_user_limit_6;
select 1 / (case when (public.panel_context() -> 'packageInfo' ->> 'batas_diskon')::int = 20 then 1 else 0 end) as assert_free_diskon_limit_20;
reset role;

-- Pemilik + 5 karyawan aktif = penuh.
insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode)
select ('f0000000-0000-4000-8000-00000000000' || (n + 1))::uuid, :'plan_tenant'::uuid, 'employee',
       'Karyawan Paket ' || n, 'emp-plan-' || n || '@test.local', true, 'password'
from generate_series(1, 5) as n;

do $$
declare v_tenant uuid := current_setting('test.plan_tenant', true)::uuid;
begin
  begin
    insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode)
    values ('f0000000-0000-4000-8000-000000000007', v_tenant, 'employee', 'Karyawan Paket 6', 'emp-plan-6@test.local', true, 'password');
    raise exception 'Batas pengguna tidak menolak karyawan aktif ke-6';
  exception when others then
    if sqlerrm not like '%BATAS_PENGGUNA_TERCAPAI%' then raise; end if;
  end;
end $$;

-- Karyawan nonaktif tidak dihitung: boleh ditambah saat penuh.
insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode)
values ('f0000000-0000-4000-8000-000000000007', :'plan_tenant', 'employee', 'Karyawan Paket 6', 'emp-plan-6@test.local', false, 'password');

-- Nonaktifkan karyawan 1, lalu aktifkan kembali karyawan 6: boleh (total aktif tetap 6).
update public.profiles set is_active = false where user_id = 'f0000000-0000-4000-8000-000000000002';
update public.profiles set is_active = true where user_id = 'f0000000-0000-4000-8000-000000000007';

do $$
begin
  begin
    update public.profiles set is_active = true where user_id = 'f0000000-0000-4000-8000-000000000002';
    raise exception 'Reaktivasi melewati batas pengguna tidak ditolak';
  exception when others then
    if sqlerrm not like '%BATAS_PENGGUNA_TERCAPAI%' then raise; end if;
  end;
end $$;

-- Diskon aktif Free maks 20.
insert into public.products (tenant_id, name, price, discount_percent)
select :'plan_tenant'::uuid, 'Produk Diskon ' || n, 10000, 10 from generate_series(1, 20) as n;

do $$
declare v_tenant uuid := current_setting('test.plan_tenant', true)::uuid;
begin
  begin
    insert into public.products (tenant_id, name, price, discount_percent)
    values (v_tenant, 'Produk Diskon 21', 10000, 10);
    raise exception 'Batas diskon aktif tidak menolak diskon ke-21';
  exception when others then
    if sqlerrm not like '%BATAS_DISKON_TERCAPAI%' then raise; end if;
  end;
end $$;

-- Produk tanpa diskon tetap boleh; Pro bebas batas diskon dan pengguna.
insert into public.products (tenant_id, name, price) values (:'plan_tenant', 'Produk Biasa', 5000);
update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'plan_tenant';
insert into public.products (tenant_id, name, price, discount_percent)
values (:'plan_tenant', 'Produk Diskon Pro', 10000, 10);
insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode)
values ('f0000000-0000-4000-8000-000000000008', :'plan_tenant', 'employee', 'Karyawan Pro', 'emp-plan-7@test.local', true, 'password');

rollback;

select 1 as specs_plan_limits_test_pass;
