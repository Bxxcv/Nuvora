\set ON_ERROR_STOP on

-- Rapor Tutup Toko: agregasi tanggal itu, bertanda saat shift terbuka, gaji_lembur tidak dobel.

begin;

insert into auth.users (id, email) values
  ('a2000000-0000-4000-8000-000000000001', 'owner-rapor@test.local'),
  ('a2000000-0000-4000-8000-000000000002', 'emp-rapor@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Rapor Test') as rapor_tenant \gset
select set_config('test.rapor_tenant', :'rapor_tenant', false);
insert into public.products (tenant_id, name, price, stock, unit)
values (:'rapor_tenant', 'Burger Rapor', 25000, 10, 'pcs')
returning id as rapor_product \gset
insert into public.products (tenant_id, name, price, stock, unit)
values (:'rapor_tenant', 'Produk Biasa Rapor', 10000, 10, 'pcs')
returning id as rapor_product2 \gset
reset role;
select set_config('test.rapor_product', :'rapor_product', false);
select set_config('test.rapor_product2', :'rapor_product2', false);

update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'rapor_tenant';
update public.settings set tax_rate = 0, kasbon_enabled = true where tenant_id = :'rapor_tenant';
insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode, kasir_access, void_access, purchase_access, debt_access)
values ('a2000000-0000-4000-8000-000000000002', :'rapor_tenant', 'employee', 'Kasir Rapor', 'emp-rapor@test.local', true, 'password', true, true, true, true);
insert into public.customers (tenant_id, name, phone, credit_limit)
values (:'rapor_tenant', 'Pelanggan Rapor', '0812', 100000) returning id as rapor_customer \gset
select set_config('test.rapor_customer', :'rapor_customer', false);
insert into public.ingredients (tenant_id, name, unit_base, low_threshold) values
  (:'rapor_tenant', 'Beef Rapor', 'g', 900) returning id as rapor_beef \gset
select set_config('test.rapor_beef', :'rapor_beef', false);
insert into public.recipe_items (tenant_id, product_id, ingredient_id, qty_base)
values (:'rapor_tenant', :'rapor_product', :'rapor_beef', 100);
insert into public.products (tenant_id, name, price, stock, unit)
values (:'rapor_tenant', 'Produk Minus', 1000, -1, 'pcs');

set role authenticated;
select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000002', false);
select public.ingredient_purchase_record(current_setting('test.rapor_beef')::bigint, 1000, 'g', 90000, 'Pasar', 'pemilik', null, '', 'rapur-beef') as rapor_pur_beef \gset

select public.create_sale_v3('rapor-sale-tunai', jsonb_build_object(
  'occurred_at', '2026-12-07T10:00:00+07:00',
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.rapor_product')::bigint, 'qty', 1, 'price', 25000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 25000, 'payment_method', 'Tunai'
)) as rapor_sale_tunai \gset
select set_config('test.rapor_sale_tunai', (:'rapor_sale_tunai'::jsonb ->> 'id'), false);

select public.create_kasbon_sale('rapor-sale-kasbon', jsonb_build_object(
  'customer_id', current_setting('test.rapor_customer')::bigint,
  'occurred_at', '2026-12-07T11:00:00+07:00',
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.rapor_product')::bigint, 'qty', 1, 'price', 25000, 'discount_percent', 0)),
  'tax_rate', 0, 'payment_method', 'Kasbon'
)) as rapor_sale_kasbon \gset

select public.create_sale_v3('rapor-sale-qris', jsonb_build_object(
  'occurred_at', '2026-12-07T12:00:00+07:00',
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.rapor_product')::bigint, 'qty', 1, 'price', 25000, 'discount_percent', 0)),
  'tax_rate', 0, 'payment_method', 'QRIS'
)) as rapor_sale_qris \gset

select public.create_sale_v3('rapor-sale-void', jsonb_build_object(
  'occurred_at', '2026-12-07T13:00:00+07:00',
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.rapor_product2')::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 10000, 'payment_method', 'Tunai'
)) as rapor_sale_void \gset
select set_config('test.rapor_sale_void', (:'rapor_sale_void'::jsonb ->> 'id'), false);
select public.void_sale(current_setting('test.rapor_sale_void')::bigint, 'Salah input', 'rapor-void-1', '', 'return') as rapor_void \gset

select public.debt_payment(current_setting('test.rapor_customer')::bigint, 10000, 'Tunai', null, '', 'rapor-pay-1') as rapor_pay \gset

-- Pesanan ditahan dengan label meja.
select public.save_held_order('rapor-held-1', jsonb_build_object(
  'customer_name', 'Umum', 'table_label', 'Meja 5',
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.rapor_product2')::bigint, 'qty', 1)),
  'payment_method', 'Tunai'
)) as rapor_held \gset
select 1 / (case when (:'rapor_held'::jsonb ->> 'table_label') = 'Meja 5' then 1 else 0 end) as assert_held_table_label;

do $$
begin
  begin
    perform public.panel_daily_report(date '2026-12-07');
    raise exception 'Karyawan berhasil membuka rapor pemilik';
  exception when others then
    if sqlerrm not like '%AKSES_KHUSUS_PEMILIK%' then raise; end if;
  end;
end $$;
reset role;

-- Fixture backdoor untuk pengeluaran, gaji terbayar, shift terbuka, transaksi bertanda, tanggal bayar kasbon.
insert into public.expenses (tenant_id, expense_date, category, description, amount, idempotency_key, created_by)
values
  (:'rapor_tenant', date '2026-12-07', 'lain', 'Es batu', 5000, 'rap-exp-1', 'a2000000-0000-4000-8000-000000000002'),
  (:'rapor_tenant', date '2026-12-07', 'gaji_lembur', 'Lembur lama', 7000, 'rap-exp-2', 'a2000000-0000-4000-8000-000000000002');
insert into public.payroll_runs (tenant_id, period_start, period_end, status, created_by, paid_by, paid_at)
values (:'rapor_tenant', date '2026-12-01', date '2026-12-07', 'paid',
  'a2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', '2026-12-07T15:00:00+07:00')
returning id as rapor_run \gset;
insert into public.payroll_slips (tenant_id, run_id, user_id, net_amount)
values (:'rapor_tenant', :'rapor_run', 'a2000000-0000-4000-8000-000000000002', 30000);
insert into public.cash_shifts (tenant_id, device_id, opened_by, shift_date, opening_cash)
values (:'rapor_tenant', 'tablet-rapor', 'a2000000-0000-4000-8000-000000000002', date '2026-12-07', 100000);
insert into public.transactions (
  tenant_id, invoice, customer_name, items, subtotal, discount, tax, total,
  payment_method, status, payment_status, cash_received, change_amount, trx_date, trx_time,
  idempotency_key, created_by, sync_flags)
values (:'rapor_tenant', 'TRX-FLAG-1', 'Umum', '[]'::jsonb, 0, 0, 0, 0,
  'Tunai', 'Tersinkronisasi', 'lunas', 0, 0, date '2026-12-07', '09:00',
  'rapor-flag-tx', 'a2000000-0000-4000-8000-000000000002', '["harga_berubah"]'::jsonb);
update public.void_transactions set created_at = '2026-12-07T13:30:00+07:00'
where tenant_id = :'rapor_tenant';
update public.debt_payments set created_at = '2026-12-07T14:00:00+07:00'
where tenant_id = :'rapor_tenant' and idempotency_key = 'rapor-pay-1';
-- Transaksi bertanda di atas ikut omzet lunas (total 0) dan menambah transaction_count; sesuaikan hitungan di bawah.

set role authenticated;
select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000001', false);
select public.panel_daily_report(date '2026-12-07') as rapor \gset
select 1 / (case when (:'rapor'::jsonb ->> 'omzet')::numeric = 50000
  and (:'rapor'::jsonb ->> 'tunai')::numeric = 25000
  and (:'rapor'::jsonb ->> 'kasbon_baru')::numeric = 25000
  and (:'rapor'::jsonb ->> 'kasbon_bayar_tunai')::numeric = 10000
  and (:'rapor'::jsonb ->> 'hpp')::numeric = 18000
  and (:'rapor'::jsonb ->> 'laba_kotor')::numeric = 32000
  and (:'rapor'::jsonb ->> 'pengeluaran')::numeric = 5000
  and (:'rapor'::jsonb ->> 'gaji_paid')::numeric = 30000
  and (:'rapor'::jsonb ->> 'laba_bersih')::numeric = -3000
  and (:'rapor'::jsonb ->> 'void_total')::numeric = 10000
  and (:'rapor'::jsonb ->> 'pending_qris_count')::int = 1
  and (:'rapor'::jsonb ->> 'open_shift_count')::int = 1
  and (:'rapor'::jsonb ->> 'belum_lengkap')::boolean
  and (:'rapor'::jsonb ->> 'flagged_count')::int >= 1
  and ((:'rapor'::jsonb -> 'flagged_transactions')::text) like '%TRX-FLAG-1%'
  and ((:'rapor'::jsonb -> 'low_ingredients')::text) like '%Beef Rapor%'
  and ((:'rapor'::jsonb -> 'negative_stock_products')::text) like '%Produk Minus%'
  and ((:'rapor'::jsonb -> 'void_by_cashier')::text) like '%Kasir Rapor%'
  then 1 else 0 end) as assert_daily_report;
reset role;

rollback;

select 1 as specs_daily_report_test_pass;
