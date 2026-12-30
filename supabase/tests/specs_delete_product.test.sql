\set ON_ERROR_STOP on

-- Hapus produk = arsip untuk semua produk (pernah terjual, dipakai resep, atau belum pernah).
-- Laporan lama, resep, dan ledger stok tetap utuh; baris produk tidak dihapus.

begin;

insert into auth.users (id, email) values
  ('a1000000-0000-4000-8000-000000000001', 'owner-delete@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Hapus Produk') as del_tenant \gset
select set_config('test.del_tenant', :'del_tenant', false);
reset role;

update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'del_tenant';

insert into public.products (tenant_id, name, price, stock, image)
values
  (:'del_tenant', 'Produk Pernah Terjual', 15000, 4, 'https://example.test/storage/v1/object/public/product-images/sold.jpg'),
  (:'del_tenant', 'Produk Dipakai Resep', 20000, 3, 'https://example.test/storage/v1/object/public/product-images/recipe.jpg'),
  (:'del_tenant', 'Produk Belum Terpakai', 10000, 2, 'https://example.test/storage/v1/object/public/product-images/delete.jpg')
returning id;

select id as sold_id from public.products where tenant_id = :'del_tenant' and name = 'Produk Pernah Terjual' \gset
select id as recipe_id from public.products where tenant_id = :'del_tenant' and name = 'Produk Dipakai Resep' \gset
select id as delete_id from public.products where tenant_id = :'del_tenant' and name = 'Produk Belum Terpakai' \gset

insert into public.transactions (tenant_id, invoice, items, subtotal, total, idempotency_key)
values (
  :'del_tenant', 'TRX-DEL-001',
  jsonb_build_array(jsonb_build_object('product_id', :sold_id, 'name', 'Produk Pernah Terjual', 'price', 15000, 'qty', 1)),
  15000, 15000, 'del-sold-1'
);

insert into public.ingredients (tenant_id, name, unit_base)
values (:'del_tenant', 'Bahan Tes', 'g') returning id as ingredient_id \gset
insert into public.recipe_items (tenant_id, product_id, ingredient_id, qty_base)
values (:'del_tenant', :recipe_id, :ingredient_id, 10);

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', false);

-- Pratinjau aksi: semuanya arsip.
select 1 / (case when (public.product_delete_preview(:sold_id) ->> 'action') = 'archive' then 1 else 0 end) as assert_preview_sold_archive;
select 1 / (case when (public.product_delete_preview(:recipe_id) ->> 'action') = 'archive' then 1 else 0 end) as assert_preview_recipe_archive;
select 1 / (case when (public.product_delete_preview(:delete_id) ->> 'action') = 'archive' then 1 else 0 end) as assert_preview_delete_archive;

-- Pernah terjual: arsip, transaksi dan item lama utuh.
select public.product_delete(:sold_id) as sold_result \gset
select 1 / (case when (:'sold_result'::jsonb ->> 'action') = 'archive' then 1 else 0 end) as assert_sold_archived;
reset role;
select 1 / (case when exists (
  select 1 from public.products p where p.id = :sold_id and p.archived_at is not null and p.image = ''
) then 1 else 0 end) as assert_sold_row_archived;
set role authenticated;
select 1 / (case when exists (
  select 1 from public.transactions t
  where t.tenant_id = :'del_tenant' and t.invoice = 'TRX-DEL-001'
    and t.items @> jsonb_build_array(jsonb_build_object('product_id', :sold_id))
) then 1 else 0 end) as assert_transaction_intact;

-- Dipakai resep: arsip, resep tetap ada.
select public.product_delete(:recipe_id) as recipe_result \gset
select 1 / (case when (:'recipe_result'::jsonb ->> 'action') = 'archive' then 1 else 0 end) as assert_recipe_archived;
reset role;
select 1 / (case when exists (
  select 1 from public.products p where p.id = :recipe_id and p.archived_at is not null
) then 1 else 0 end) as assert_recipe_row_archived;
select 1 / (case when exists (
  select 1 from public.recipe_items r where r.product_id = :recipe_id
) then 1 else 0 end) as assert_recipe_item_intact;
set role authenticated;

-- Belum pernah terpakai: tetap arsip (bukan hapus permanen), gambar dikembalikan untuk dibersihkan klien.
select public.product_delete(:delete_id) as delete_result \gset
select 1 / (case when (:'delete_result'::jsonb ->> 'action') = 'archive' then 1 else 0 end) as assert_delete_archived_action;
select 1 / (case when (:'delete_result'::jsonb ->> 'image') like '%/product-images/delete.jpg' then 1 else 0 end) as assert_delete_image_returned;
reset role;
select 1 / (case when exists (
  select 1 from public.products p where p.id = :delete_id and p.archived_at is not null and p.image = ''
) then 1 else 0 end) as assert_product_row_archived_not_deleted;
select 1 / (case when not exists (
  select 1 from public.stock_movements m
  where m.tenant_id = :'del_tenant' and m.product_id = :delete_id
    and m.reason = 'product.delete'
) then 1 else 0 end) as assert_no_delete_stock_ledger_entry;
select 1 / (case when exists (
  select 1 from public.stock_movements m
  where m.tenant_id = :'del_tenant' and m.product_id = :delete_id
    and m.reason = 'product.create'
) then 1 else 0 end) as assert_create_stock_ledger_intact;

rollback;

select 1 as specs_delete_product_test_pass;
