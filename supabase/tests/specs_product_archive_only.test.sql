\set ON_ERROR_STOP on

-- Semua hapus menjadi arsip, termasuk DELETE langsung dari aplikasi versi lama.
-- Produk arsip tersembunyi dari katalog, tetapi penjualan offline yang masih antre
-- tetap diterima server dan ditandai 'produk_diarsipkan'.

begin;

insert into auth.users (id, email) values
  ('d1000000-0000-4000-8000-000000000001', 'owner-arsip@test.local'),
  ('d1000000-0000-4000-8000-000000000002', 'kasir-arsip@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Arsip Saja') as arsip_tenant \gset
select set_config('test.arsip_tenant', :'arsip_tenant', false);
reset role;

insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode, kasir_access)
values ('d1000000-0000-4000-8000-000000000002', :'arsip_tenant', 'employee', 'Kasir Arsip', 'kasir-arsip@test.local', true, 'password', true);
update public.settings set tax_rate = 0 where tenant_id = :'arsip_tenant';

insert into public.products (tenant_id, name, price, stock, unit, image)
values
  (:'arsip_tenant', 'Produk Arsip RPC', 10000, 5, 'pcs', 'https://example.test/storage/v1/object/public/product-images/rpc.jpg'),
  (:'arsip_tenant', 'Produk Arsip Lama', 12000, 4, 'pcs', 'https://example.test/storage/v1/object/public/product-images/lama.jpg'),
  (:'arsip_tenant', 'Produk Aktif', 15000, 3, 'pcs', '')
returning id;

select id as rpc_product from public.products where tenant_id = :'arsip_tenant' and name = 'Produk Arsip RPC' \gset
select id as old_product from public.products where tenant_id = :'arsip_tenant' and name = 'Produk Arsip Lama' \gset
select id as active_product from public.products where tenant_id = :'arsip_tenant' and name = 'Produk Aktif' \gset

-- 1) Hapus lewat RPC: selalu arsip walau belum pernah terjual/dipakai resep.
set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000001', false);
select public.product_delete_preview(:rpc_product) as rpc_preview \gset
select 1 / (case when (:'rpc_preview'::jsonb ->> 'action') = 'archive' then 1 else 0 end) as assert_preview_always_archive;

select public.product_delete(:rpc_product) as rpc_result \gset
select 1 / (case when (:'rpc_result'::jsonb ->> 'action') = 'archive' then 1 else 0 end) as assert_rpc_action_archive;
reset role;
select 1 / (case when exists (
  select 1 from public.products p
  where p.id = :rpc_product and p.archived_at is not null and p.image = ''
) then 1 else 0 end) as assert_rpc_archived_row_kept;
select 1 / (case when (select stock from public.products where id = :rpc_product) = 5 then 1 else 0 end) as assert_rpc_archive_keeps_stock;

-- Produk arsip tidak terlihat lewat select biasa (aplikasi baru maupun lama).
set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000001', false);
select 1 / (case when not exists (select 1 from public.products p where p.id = :rpc_product) then 1 else 0 end) as assert_rpc_archived_hidden_from_catalog;

-- 2) Aplikasi lama masih memanggil DELETE langsung: baris tetap ada sebagai arsip.
delete from public.products where id = :old_product;
reset role;
select 1 / (case when exists (
  select 1 from public.products p
  where p.id = :old_product and p.archived_at is not null and p.image = ''
) then 1 else 0 end) as assert_direct_delete_archived_not_removed;
select 1 / (case when (select stock from public.products where id = :old_product) = 4 then 1 else 0 end) as assert_direct_delete_keeps_stock;
set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000002', false);
select 1 / (case when not exists (select 1 from public.products p where p.id = :old_product) then 1 else 0 end) as assert_direct_delete_hidden_from_catalog;

-- 3) Penjualan offline produk arsip tetap diterima dan ditandai.
select public.create_sale_v3('arsip-offline-key-1', jsonb_build_object(
  'invoice_no', 'TRX-ARSIP-0001', 'device_id', 'dev-arsip',
  'occurred_at', (now() - interval '1 hour')::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :rpc_product::bigint, 'qty', 2, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 20000, 'payment_method', 'Tunai'
)) as archived_sale \gset
select 1 / (case when (:'archived_sale'::jsonb ->> 'sync_flags') like '%produk_diarsipkan%'
  and (:'archived_sale'::jsonb ->> 'total')::numeric = 20000 then 1 else 0 end) as assert_archived_offline_sale_accepted_and_flagged;
reset role;
select 1 / (case when (select stock from public.products where id = :rpc_product) = 3 then 1 else 0 end) as assert_archived_sale_reduces_stock;
set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000002', false);

-- Penjualan produk aktif tidak membawa tanda arsip.
select public.create_sale_v3('aktif-offline-key-1', jsonb_build_object(
  'invoice_no', 'TRX-AKTIF-0001', 'device_id', 'dev-arsip',
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :active_product::bigint, 'qty', 1, 'price', 15000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 15000, 'payment_method', 'Tunai'
)) as active_sale \gset
select 1 / (case when (:'active_sale'::jsonb ->> 'sync_flags') not like '%produk_diarsipkan%' then 1 else 0 end) as assert_active_sale_not_flagged;

-- Idempotensi: kirim ulang penjualan arsip tidak menggandakan stok.
select public.create_sale_v3('arsip-offline-key-1', jsonb_build_object(
  'invoice_no', 'TRX-ARSIP-0001', 'device_id', 'dev-arsip',
  'occurred_at', (now() - interval '1 hour')::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :rpc_product::bigint, 'qty', 2, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 20000, 'payment_method', 'Tunai'
)) ->> 'id' as archived_replay_id \gset
select 1 / (case when :'archived_replay_id' = (:'archived_sale'::jsonb ->> 'id') then 1 else 0 end) as assert_archived_sale_idempotent;
reset role;
select 1 / (case when (select stock from public.products where id = :rpc_product) = 3 then 1 else 0 end) as assert_archived_replay_no_double_stock;

rollback;

select 1 as specs_product_archive_only_test_pass;
