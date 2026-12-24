-- Test: izin "akses kasir" per karyawan (default: tidak aktif).
-- Catatan: ditulis dalam SQL polos (tanpa psql meta) agar bisa dijalankan
-- via MCP supabase tools dalam satu transaksi rollback.

begin;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owner-kasir@test.local'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'emp-nokasir@test.local'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'emp-kasir@test.local'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'owner-lain@test.local')
on conflict (id) do nothing;

-- Owner membuat dua tenant dan dua karyawan (satu tanpa izin, satu dengan izin).
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select public.create_tenant('Usaha Kasir Access') as tenant_a;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'dddddddd-dddd-dddd-dddd-dddddddddddd', false);
select public.create_tenant('Usaha Lain') as tenant_b;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select public.panel_employee_add('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'password') as emp_nokasir;
select public.panel_employee_add('cccccccc-cccc-cccc-cccc-cccccccccccc', 'password') as emp_kasir;
select public.panel_employee_set_kasir_access('cccccccc-cccc-cccc-cccc-cccccccccccc', true) as emp_kasir_granted;
reset role;

-- Seed transaksi & produk untuk tenant A.
insert into public.transactions (tenant_id, invoice, items, subtotal, total, idempotency_key, trx_date, payment_status)
values (
  (select id from public.tenants where name = 'Usaha Kasir Access' limit 1),
  'KASIR-TRX-1', '[]'::jsonb, 0, 0, 'kasir-trx-1', current_date, 'lunas'
);

insert into public.products (tenant_id, name, price, stock, unit)
values (
  (select id from public.tenants where name = 'Usaha Kasir Access' limit 1),
  'Kopi Kasir Test', 1000, 10, 'pcs'
);

-- assert: karyawan tanpa izin default kasir_access = false
select 1 / (case when (select kasir_access from public.profiles where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = false then 1 else 0 end) as assert_default_kasir_access_false;

-- assert: karyawan dengan izin memiliki kasir_access = true
select 1 / (case when (select kasir_access from public.profiles where user_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc') then 1 else 0 end) as assert_emp_kasir_access_true;

-- Owner dapat membaca transaksi.
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select 1 / (case when (select count(*) from public.transactions) = 1 then 1 else 0 end) as assert_owner_can_read_transactions;

-- Karyawan tanpa izin tidak dapat membaca transaksi (ditolak oleh RLS).
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
select 1 / (case when (select count(*) from public.transactions) = 0 then 1 else 0 end) as assert_nokasir_cannot_read_transactions;

-- Karyawan dengan izin dapat membaca transaksi.
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-cccc-cccc-cccccccccccc', false);
select 1 / (case when (select count(*) from public.transactions) = 1 then 1 else 0 end) as assert_kasir_access_can_read_transactions;

-- Karyawan tanpa izin: create_sale ditolak dengan AKSES_KASIR_DITOLAK.
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
do $$
begin
  begin
    select public.create_sale('kasir-key-nokasir', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', (select id from public.products limit 1), 'qty', 1))));
    raise exception 'Karyawan tanpa izin akses kasir berhasil membuat transaksi';
  exception when others then
    if sqlerrm not like '%AKSES_KASIR_DITOLAK%' then
      raise;
    end if;
  end;
end
$$;

-- Karyawan dengan izin: create_sale berhasil.
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-cccc-cccc-cccccccccccc', false);
select public.create_sale('kasir-key-emp-kasir', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', (select id from public.products limit 1), 'qty', 1)),
  'payment_method', 'Tunai',
  'cash_received', 5000
)) as emp_kasir_sale;

-- assert: karyawan dengan izin dapat membaca 2 transaksi.
select 1 / (case when (select count(*) from public.transactions) = 2 then 1 else 0 end) as assert_emp_kasir_can_read_two_transactions;

-- RLS tenant isolation: karyawan tenant A tidak melihat tenant Lain.
select 1 / (case when (select count(*) from public.profiles where tenant_id = (select id from public.tenants where name = 'Usaha Lain' limit 1)) = 0 then 1 else 0 end) as assert_nokasir_cannot_read_other_tenant_profiles;
select 1 / (case when (select count(*) from public.transactions where tenant_id = (select id from public.tenants where name = 'Usaha Lain' limit 1)) = 0 then 1 else 0 end) as assert_nokasir_cannot_read_other_tenant_transactions;

-- Toggle: pemilik mengaktifkan izin akses kasir untuk karyawan tanpa izin.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select public.panel_employee_set_kasir_access('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', true) as granted;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
select 1 / (case when (select count(*) from public.transactions) = 2 then 1 else 0 end) as assert_granted_b_can_read_transactions;

-- panel_employees_list menampilkan kasir_access per karyawan.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select 1 / (case when (select count(*) from jsonb_array_elements(public.panel_employees_list() -> 'employees') e where (e ->> 'kasir_access') is not null) = 2 then 1 else 0 end) as assert_employee_list_has_kasir_access;

rollback;
