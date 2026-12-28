\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner-a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'owner-b@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'employee-a@test.local');

-- Owner A membuat tenant dan produk.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.create_tenant('Usaha A') as tenant_a \gset
insert into public.products (tenant_id, category_id, name, price, stock, unit, sku, discount_percent)
values (:'tenant_a', (select id from public.categories where name = 'Kopi' limit 1), 'Kopi A', 10000, 5, 'pcs', 'A-1', 10)
returning id as product_a \gset
reset role;

-- Owner B membuat tenant dan produk.
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select public.create_tenant('Usaha B') as tenant_b \gset
insert into public.products (tenant_id, category_id, name, price, stock, unit, sku)
values (:'tenant_b', (select id from public.categories where name = 'Kopi' limit 1), 'Kopi B', 5000, 10, 'pcs', 'B-1')
returning id as product_b \gset
reset role;

-- Profil karyawan untuk tenant A.
insert into public.profiles (user_id, tenant_id, role)
values ('33333333-3333-3333-3333-333333333333', :'tenant_a', 'employee');

select set_config('test.product_a', :'product_a', false);
select set_config('test.product_b', :'product_b', false);
select set_config('test.sale_id', '', false);

-- Seed tenant: 7 kategori + 1 settings.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select 1 / (case when (select count(*) from public.categories) = 7 then 1 else 0 end) as assert_a_has_7_categories;
select 1 / (case when (select count(*) from public.settings) = 1 then 1 else 0 end) as assert_a_has_settings;
select 1 / (case when (select role from public.profiles where user_id = auth.uid()) = 'owner' then 1 else 0 end) as assert_a_is_owner;

-- Owner A tidak bisa melihat tenant/produk B.
select 1 / (case when (select count(*) from public.products where id = :'product_b') = 0 then 1 else 0 end) as assert_a_cannot_read_b_product;
select 1 / (case when (select count(*) from public.categories where tenant_id = :'tenant_b') = 0 then 1 else 0 end) as assert_a_cannot_read_b_categories;
update public.products set price = 1 where id = :'product_b';
reset role;

-- Owner B tidak bisa melihat/mengubah produk A.
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select 1 / (case when (select count(*) from public.products where id = :'product_a') = 0 then 1 else 0 end) as assert_b_cannot_read_a_product;
update public.products set price = 1 where id = :'product_a';
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select 1 / (case when (select price from public.products where id = :'product_a') = 10000 then 1 else 0 end) as assert_a_price_untouched_by_b;
reset role;

-- Karyawan A tidak boleh mengubah harga produk, tetapi boleh update stok.
set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$
declare
  v_blocked boolean := false;
  v_price numeric;
  v_stock integer;
begin
  begin
    update public.products set price = 99999 where id = current_setting('test.product_a')::bigint;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'Harga produk berhasil diubah oleh karyawan';
  end if;
  select price, stock into v_price, v_stock
  from public.products where id = current_setting('test.product_a')::bigint;
  if v_price <> 10000 or v_stock <> 5 then
    raise exception 'Produk berubah setelah perubahan harga ditolak';
  end if;
end $$;
update public.products set stock = 5 where id = :'product_a';
reset role;

-- Owner A menjual 2 unit Kopi A: subtotal 20000, diskon produk 10% = 2000, PPN terkunci 0, total 18000.
-- Client mengirim total palsu 1; server wajib mengabaikannya.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select
  (sale->>'id')::bigint as sale_id,
  (sale->>'total')::numeric as sale_total,
  (sale->>'discount')::numeric as sale_discount,
  (sale->>'tax')::numeric as sale_tax,
  (sale->>'stock_flag')::boolean as sale_stock_flag
from (
  select public.create_sale('test-key-1', jsonb_build_object(
    'customer_name', 'Budi',
    'items', jsonb_build_array(jsonb_build_object('product_id', :'product_a'::bigint, 'qty', 2)),
    'discount_pct', 10,
    'cash_received', 50000,
    'total', 1,
    'payment_method', 'Tunai'
  )) as sale
) s \gset

select 1 / (case when :'sale_total'::numeric = 18000 then 1 else 0 end) as assert_server_total;
select 1 / (case when :'sale_discount'::numeric = 2000 then 1 else 0 end) as assert_server_discount;
select 1 / (case when :'sale_tax'::numeric = 0 then 1 else 0 end) as assert_server_tax;
select 1 / (case when :'sale_stock_flag'::boolean is false then 1 else 0 end) as assert_first_sale_not_negative;
select 1 / (case when (select stock from public.products where id = :'product_a') = 3 then 1 else 0 end) as assert_stock_decremented_once;
select 1 / (case when (select count(*) from public.transactions) = 1 then 1 else 0 end) as assert_one_transaction;

-- Idempotency: key sama dengan payload berbeda mengembalikan transaksi yang sama, stok tidak berkurang lagi.
select public.create_sale('test-key-1', jsonb_build_object(
  'customer_name', 'Budi',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'product_a'::bigint, 'qty', 1)),
  'discount_pct', 0,
  'cash_received', 99999,
  'payment_method', 'Tunai'
))->>'id' as duplicate_sale_id \gset
select 1 / (case when :'duplicate_sale_id'::bigint = :'sale_id'::bigint then 1 else 0 end) as assert_idempotent_same_sale;
select 1 / (case when (select count(*) from public.transactions) = 1 then 1 else 0 end) as assert_idempotent_single_row;
select 1 / (case when (select stock from public.products where id = :'product_a') = 3 then 1 else 0 end) as assert_idempotent_stock_unchanged;

-- Karyawan A tidak bisa menghapus transaksi.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
delete from public.transactions where id = :'sale_id'::bigint;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select 1 / (case when (select count(*) from public.transactions where id = :'sale_id'::bigint) = 1 then 1 else 0 end) as assert_employee_cannot_delete_sale;

-- Penjualan melebihi stok: stok boleh negatif dan stock_flag true.
select
  (sale->>'id')::bigint as sale2_id,
  (sale->>'stock_flag')::boolean as sale2_flag
from (
  select public.create_sale('test-key-2', jsonb_build_object(
    'customer_name', 'Sari',
    'items', jsonb_build_array(jsonb_build_object('product_id', :'product_a'::bigint, 'qty', 4)),
    'discount_pct', 0,
    'cash_received', 50000,
    'payment_method', 'Tunai'
  )) as sale
) s \gset
select 1 / (case when :'sale2_flag'::boolean is true then 1 else 0 end) as assert_negative_stock_flagged;
select 1 / (case when (select stock from public.products where id = :'product_a') = -1 then 1 else 0 end) as assert_stock_negative;
select 1 / (case when (select count(*) from public.transactions) = 2 then 1 else 0 end) as assert_two_transactions;
reset role;

-- Tenant B tidak bisa melihat transaksi A.
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select 1 / (case when (select count(*) from public.transactions) = 0 then 1 else 0 end) as assert_b_cannot_read_a_transactions;
delete from public.transactions where id = :'sale_id'::bigint;
reset role;

-- Idempotency per tenant: key yang sama di tenant B adalah transaksi baru.
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select
  (sale->>'id')::bigint as b_sale_id,
  (sale->>'total')::numeric as b_sale_total
from (
  select public.create_sale('test-key-1', jsonb_build_object(
    'customer_name', 'Pelanggan B',
    'items', jsonb_build_array(jsonb_build_object('product_id', :'product_b'::bigint, 'qty', 1)),
    'discount_pct', 0,
    'cash_received', 10000,
    'payment_method', 'Tunai'
  )) as sale
) s \gset
select 1 / (case when :'b_sale_total'::numeric = 5000 then 1 else 0 end) as assert_b_sale_tax_from_own_settings;
select 1 / (case when (select count(*) from public.transactions) = 1 then 1 else 0 end) as assert_b_transaction_created;
select 1 / (case when (select stock from public.products where id = :'product_b') = 9 then 1 else 0 end) as assert_b_stock_decremented;
reset role;

-- Pastikan data A tetap utuh setelah B mencoba menghapus.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select 1 / (case when (select count(*) from public.transactions) = 2 then 1 else 0 end) as assert_a_transactions_intact;
reset role;


-- Chat layanan: tenant hanya melihat pesannya sendiri; anon tidak dapat insert.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.send_support_message('Halo support, ini dari tenant A');
select 1 / (case when (select count(*) from public.support_messages) = 1 then 1 else 0 end) as assert_a_support_message_insert;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select 1 / (case when (select count(*) from public.support_messages) = 0 then 1 else 0 end) as assert_b_cannot_read_a_support_message;
select public.send_support_message('Halo dari tenant B');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select 1 / (case when (select count(*) from public.support_messages) = 1 then 1 else 0 end) as assert_a_only_reads_own_support_message;
reset role;

-- Bucket foto produk + policy folder tenant.
select 1 / (case when (select count(*) from storage.buckets where id = 'product-images' and public is true) = 1 then 1 else 0 end) as assert_product_images_bucket;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into storage.objects (bucket_id, name) values ('product-images', :'tenant_a' || '/foto-a.jpg');
select 1 / (case when (select count(*) from storage.objects where name = :'tenant_a' || '/foto-a.jpg') = 1 then 1 else 0 end) as assert_a_can_upload_product_photo;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$
begin
  begin
    insert into storage.objects (bucket_id, name) values ('product-images', 'tenant-a-palsu/foto.jpg');
    raise exception 'Tenant B berhasil upload folder tenant lain';
  exception when insufficient_privilege then
    null;
  end;
end $$;
reset role;

-- Ledger stok v2: item duplikat digabung, ledger tercatat, idempotency dan konflik hash bekerja.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select
  (sale->>'id')::bigint as v2_sale_id,
  (sale->>'total')::numeric as v2_sale_total
from (
  select public.create_sale_v2('test-v2-1', jsonb_build_object(
    'customer_name', 'Sari',
    'items', jsonb_build_array(
      jsonb_build_object('product_id', :'product_a'::bigint, 'qty', 1),
      jsonb_build_object('product_id', :'product_a'::bigint, 'qty', 1)
    ),
    'discount_pct', 0,
    'cash_received', 50000,
    'payment_method', 'Tunai'
  )) as sale
) s \gset
select 1 / (case when :'v2_sale_total'::numeric = 18000 then 1 else 0 end) as assert_v2_duplicate_items_total;
select 1 / (case when (select stock from public.products where id = :'product_a') = -3 then 1 else 0 end) as assert_v2_duplicate_stock;
select 1 / (case when (select count(*) from public.transactions) = 3 then 1 else 0 end) as assert_v2_transaction_created;

reset role;
select 1 / (case when (
  select count(*) = 1 and min(delta) = -2 and min(reason) = 'sale'
  from public.stock_movements
  where operation = 'sale' and idempotency_key = 'test-v2-1'
) then 1 else 0 end) as assert_v2_ledger_written;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

select public.create_sale_v2('test-v2-1', jsonb_build_object(
  'customer_name', 'Sari',
  'items', jsonb_build_array(
    jsonb_build_object('product_id', :'product_a'::bigint, 'qty', 1),
    jsonb_build_object('product_id', :'product_a'::bigint, 'qty', 1)
  ),
  'discount_pct', 0,
  'cash_received', 50000,
  'payment_method', 'Tunai'
))->>'id' as v2_duplicate_id \gset
select 1 / (case when :'v2_duplicate_id'::bigint = :'v2_sale_id'::bigint then 1 else 0 end) as assert_v2_idempotent_same_sale;
select 1 / (case when (select stock from public.products where id = :'product_a') = -3 then 1 else 0 end) as assert_v2_idempotent_stock_unchanged;
reset role;
select 1 / (case when (
  select count(*) = 1 from public.stock_movements where idempotency_key = 'test-v2-1'
) then 1 else 0 end) as assert_v2_idempotent_single_ledger;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

do $$
begin
  begin
    perform public.create_sale_v2('test-v2-1', jsonb_build_object(
      'customer_name', 'Sari',
      'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.product_a')::bigint, 'qty', 1)),
      'discount_pct', 0,
      'cash_received', 50000,
      'payment_method', 'Tunai'
    ));
    raise exception 'Konflik hash idempotency penjualan tidak ditolak';
  exception when others then
    if sqlerrm <> 'IDEMPOTENCY_CONFLICT' then raise; end if;
  end;
end $$;

-- Restok idempotent.
select (public.restock_product('restock-1', :'product_a'::bigint, 5)->>'stock')::integer as restocked_stock \gset
select 1 / (case when :'restocked_stock'::integer = 2 then 1 else 0 end) as assert_restock_stock;
select 1 / (case when (select stock from public.products where id = :'product_a') = 2 then 1 else 0 end) as assert_restock_persisted;
reset role;
select 1 / (case when (
  select count(*) = 1 and min(delta) = 5 and min(reason) = 'restock' and min(operation) = 'stock.restock'
  from public.stock_movements
  where idempotency_key = 'restock-1'
) then 1 else 0 end) as assert_restock_ledger;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

select (public.restock_product('restock-1', :'product_a'::bigint, 5)->>'stock')::integer as restocked_again_stock \gset
select 1 / (case when :'restocked_again_stock'::integer = 2 then 1 else 0 end) as assert_restock_idempotent_stock;
reset role;
select 1 / (case when (
  select count(*) = 1 from public.stock_movements where idempotency_key = 'restock-1'
) then 1 else 0 end) as assert_restock_idempotent_ledger;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

do $$
begin
  begin
    perform public.restock_product('restock-1', current_setting('test.product_a')::bigint, 7);
    raise exception 'Konflik hash idempotency restok tidak ditolak';
  exception when others then
    if sqlerrm <> 'IDEMPOTENCY_CONFLICT' then raise; end if;
  end;
end $$;
reset role;

-- Tenant B tidak bisa restok produk tenant A.
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$
begin
  begin
    perform public.restock_product('restock-b-1', current_setting('test.product_a')::bigint, 5);
    raise exception 'Tenant B berhasil restok produk tenant A';
  exception when others then
    if sqlerrm <> 'PRODUK_TIDAK_DITEMUKAN' then raise; end if;
  end;
end $$;
reset role;
select 1 / (case when (select count(*) from public.stock_movements where idempotency_key = 'restock-b-1') = 0 then 1 else 0 end) as assert_cross_tenant_restock_no_ledger;
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
reset role;

-- Ledger append-only: UPDATE/DELETE ditolak.
do $$
begin
  begin
    update public.stock_movements set reference = 'ubah' where idempotency_key = 'restock-1';
    raise exception 'Ledger stok bisa diubah';
  exception when others then
    if sqlerrm <> 'STOCK_LEDGER_APPEND_ONLY' then raise; end if;
  end;
  begin
    delete from public.stock_movements where idempotency_key = 'restock-1';
    raise exception 'Ledger stok bisa dihapus';
  exception when others then
    if sqlerrm <> 'STOCK_LEDGER_APPEND_ONLY' then raise; end if;
  end;
end $$;

select 'ALL_MVP_RLS_TESTS_PASSED' as result;
