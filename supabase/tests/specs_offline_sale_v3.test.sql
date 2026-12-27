\set ON_ERROR_STOP on

-- Offline v3: salinan struk diterima, ditandai bila berubah; idempotent; QRIS menunggu tidak kurangi stok.

begin;

insert into auth.users (id, email) values
  ('c1000000-0000-4000-8000-000000000001', 'owner-offline@test.local'),
  ('c1000000-0000-4000-8000-000000000002', 'emp-offline@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Offline Test') as offline_tenant \gset
select set_config('test.offline_tenant', :'offline_tenant', false);
insert into public.products (tenant_id, name, price, stock, unit)
values (:'offline_tenant', 'Produk Offline', 10000, 5, 'pcs') returning id as offline_product \gset
select set_config('test.offline_product', :'offline_product', false);
reset role;

insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode, kasir_access)
values ('c1000000-0000-4000-8000-000000000002', :'offline_tenant', 'employee', 'Kasir Offline', 'emp-offline@test.local', true, 'password', true);
update public.settings set tax_rate = 0 where tenant_id = :'offline_tenant';

set role authenticated;
select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000002', false);

-- 1) Transaksi offline kemarin, harga sama dengan server.
select public.create_sale_v3('offline-key-1', jsonb_build_object(
  'invoice_no', 'TRX-261227-A3-0001', 'device_id', 'dev-a',
  'occurred_at', (now() - interval '1 day')::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'offline_product'::bigint, 'qty', 2, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 20000, 'payment_method', 'Tunai'
)) as offline_sale_1 \gset
select set_config('test.offline_sale_1_id', (:'offline_sale_1'::jsonb ->> 'id'), false);
select 1 / (case when (:'offline_sale_1'::jsonb ->> 'total')::numeric = 20000
  and (:'offline_sale_1'::jsonb ->> 'client_invoice_no') = 'TRX-261227-A3-0001'
  and (:'offline_sale_1'::jsonb ->> 'sync_flags') = '[]'
  and (:'offline_sale_1'::jsonb ->> 'occurred_at') is not null
  and (:'offline_sale_1'::jsonb ->> 'received_at') is not null then 1 else 0 end) as assert_offline_sale_plain;
select 1 / (case when (select stock from public.products where id = :'offline_product') = 3 then 1 else 0 end) as assert_stock_after_offline_1;

-- Kirim ulang persis sama: tidak dobel.
select public.create_sale_v3('offline-key-1', jsonb_build_object(
  'invoice_no', 'TRX-261227-A3-0001', 'device_id', 'dev-a',
  'occurred_at', (now() - interval '1 day')::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'offline_product'::bigint, 'qty', 2, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 20000, 'payment_method', 'Tunai'
)) ->> 'id' as offline_replay_id \gset
select 1 / (case when :'offline_replay_id' = (:'offline_sale_1'::jsonb ->> 'id') then 1 else 0 end) as assert_replay_same_id;
select 1 / (case when (select stock from public.products where id = :'offline_product') = 3 then 1 else 0 end) as assert_replay_no_double_stock;

-- 2) Harga di struk lebih lama dari harga server sekarang: total mengikuti struk, ditandai.
select public.create_sale_v3('offline-key-2', jsonb_build_object(
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'offline_product'::bigint, 'qty', 1, 'price', 9000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 9000, 'payment_method', 'Tunai'
)) as offline_sale_2 \gset
select 1 / (case when (:'offline_sale_2'::jsonb ->> 'total')::numeric = 9000
  and (:'offline_sale_2'::jsonb ->> 'sync_flags') like '%harga_berubah%' then 1 else 0 end) as assert_price_changed_flagged;

-- 3) Waktu lama dan waktu masa depan ditandai; tanggal kejadian dipertahankan.
select public.create_sale_v3('offline-key-3', jsonb_build_object(
  'occurred_at', (now() - interval '8 days')::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'offline_product'::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 10000, 'payment_method', 'Tunai'
)) as offline_sale_3 \gset
select 1 / (case when (:'offline_sale_3'::jsonb ->> 'sync_flags') like '%waktu_lama%'
  and (:'offline_sale_3'::jsonb ->> 'trx_date')::date = ((now() - interval '8 days') at time zone 'Asia/Jakarta')::date then 1 else 0 end) as assert_old_sale_flagged_with_date;

select public.create_sale_v3('offline-key-4', jsonb_build_object(
  'occurred_at', (now() + interval '3 days')::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'offline_product'::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 10000, 'payment_method', 'Tunai'
)) as offline_sale_4 \gset
select 1 / (case when (:'offline_sale_4'::jsonb ->> 'sync_flags') like '%waktu_masa_depan%' then 1 else 0 end) as assert_future_sale_flagged;
reset role;

select 1 / (case when (select stock from public.products where id = :'offline_product') = 0 then 1 else 0 end) as assert_stock_zero_before_qris;

-- 4) QRIS menunggu tidak mengurangi stok.
set role authenticated;
select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000002', false);
select public.create_sale_v3('offline-key-5', jsonb_build_object(
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'offline_product'::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'payment_method', 'QRIS'
)) as offline_sale_5 \gset
select 1 / (case when (:'offline_sale_5'::jsonb ->> 'payment_status') = 'menunggu' then 1 else 0 end) as assert_qris_pending;
reset role;
select 1 / (case when (select stock from public.products where id = :'offline_product') = 0 then 1 else 0 end) as assert_qris_no_stock_cut;

-- 5) Izin dicabut saat offline: tetap masuk dan ditandai; stok boleh minus dan ditandai.
update public.profiles set kasir_access = false where user_id = 'c1000000-0000-4000-8000-000000000002';
set role authenticated;
select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000002', false);
select public.create_sale_v3('offline-key-6', jsonb_build_object(
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'offline_product'::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 10000, 'payment_method', 'Tunai'
)) as offline_sale_6 \gset
select 1 / (case when (:'offline_sale_6'::jsonb ->> 'sync_flags') like '%izin_berubah%'
  and (:'offline_sale_6'::jsonb ->> 'stock_flag')::boolean then 1 else 0 end) as assert_revoked_access_flagged_negative_stock;
reset role;
select 1 / (case when (select stock from public.products where id = :'offline_product') = -1 then 1 else 0 end) as assert_stock_minus_one;
update public.profiles set kasir_access = true where user_id = 'c1000000-0000-4000-8000-000000000002';

-- 6) Usaha disuspend: tetap ditolak.
update public.tenant_admin_meta set status = 'suspended' where tenant_id = :'offline_tenant';
set role authenticated;
select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000002', false);
do $$
begin
  begin
    perform public.create_sale_v3('offline-key-7', jsonb_build_object(
      'occurred_at', now()::text,
      'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.offline_product')::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
      'tax_rate', 0, 'cash_received', 10000, 'payment_method', 'Tunai'
    ));
    raise exception 'Usaha suspend menerima penjualan offline';
  exception when others then
    if sqlerrm not like '%TENANT_DISUSPEND%' then raise; end if;
  end;
end $$;
reset role;
update public.tenant_admin_meta set status = 'aktif' where tenant_id = :'offline_tenant';

rollback;

select 1 as specs_offline_sale_v3_test_pass;
