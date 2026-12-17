\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner-a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'owner-b@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'employee-a@test.local');

-- Owner A membuat tenant dan produk.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.create_tenant('Usaha A') as tenant_a \gset
insert into public.products (tenant_id, category_id, name, price, stock, unit, sku)
values (:'tenant_a', (select id from public.categories where name = 'Kopi' limit 1), 'Kopi A', 10000, 5, 'pcs', 'A-1')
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

-- Owner A menjual 2 unit Kopi A: subtotal 20000, diskon 10% = 2000, PPN 11% = 1980, total 19980.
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

select 1 / (case when :'sale_total'::numeric = 19980 then 1 else 0 end) as assert_server_total;
select 1 / (case when :'sale_discount'::numeric = 2000 then 1 else 0 end) as assert_server_discount;
select 1 / (case when :'sale_tax'::numeric = 1980 then 1 else 0 end) as assert_server_tax;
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
select 1 / (case when :'b_sale_total'::numeric = 5550 then 1 else 0 end) as assert_b_sale_tax_from_own_settings;
select 1 / (case when (select count(*) from public.transactions) = 1 then 1 else 0 end) as assert_b_transaction_created;
select 1 / (case when (select stock from public.products where id = :'product_b') = 9 then 1 else 0 end) as assert_b_stock_decremented;
reset role;

-- Pastikan data A tetap utuh setelah B mencoba menghapus.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select 1 / (case when (select count(*) from public.transactions) = 2 then 1 else 0 end) as assert_a_transactions_intact;
reset role;

select 'ALL_MVP_RLS_TESTS_PASSED' as result;
