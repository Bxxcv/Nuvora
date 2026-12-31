\set ON_ERROR_STOP on

-- Bahan baku: resep memotong satuan dasar, HPP tersimpan, beli dari laci mengurangi seharusnya, void return/waste.

begin;

insert into auth.users (id, email) values
  ('e1000000-0000-4000-8000-000000000001', 'owner-ing@test.local'),
  ('e1000000-0000-4000-8000-000000000002', 'emp-ing@test.local'),
  ('e1000000-0000-4000-8000-000000000003', 'emp-ing-nopur@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Bahan Test') as ing_tenant \gset
select set_config('test.ing_tenant', :'ing_tenant', false);
insert into public.products (tenant_id, name, price, stock, unit)
values (:'ing_tenant', 'Burger', 25000, 10, 'pcs') returning id as ing_product \gset
select set_config('test.ing_product', :'ing_product', false);
reset role;

update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'ing_tenant';
update public.settings set tax_rate = 0 where tenant_id = :'ing_tenant';
insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode, kasir_access, void_access, purchase_access)
values
  ('e1000000-0000-4000-8000-000000000002', :'ing_tenant', 'employee', 'Kasir Bahan', 'emp-ing@test.local', true, 'password', true, true, true),
  ('e1000000-0000-4000-8000-000000000003', :'ing_tenant', 'employee', 'Tanpa Izin Beli', 'emp-ing-nopur@test.local', true, 'password', true, false, false);

set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000001', false);
select public.ingredient_create('Roti', 'pcs', 5) ->> 'id' as ing_roti \gset
select public.ingredient_create('Beef', 'g', 500) ->> 'id' as ing_beef \gset
select public.ingredient_create('Saus', 'g', 100) ->> 'id' as ing_saus \gset
select set_config('test.ing_roti', :'ing_roti', false);
select set_config('test.ing_beef', :'ing_beef', false);
select set_config('test.ing_saus', :'ing_saus', false);
select public.recipe_set(:'ing_product'::bigint, jsonb_build_array(
  jsonb_build_object('ingredient_id', current_setting('test.ing_roti')::bigint, 'qty_base', 1),
  jsonb_build_object('ingredient_id', current_setting('test.ing_beef')::bigint, 'qty_base', 100),
  jsonb_build_object('ingredient_id', current_setting('test.ing_saus')::bigint, 'qty_base', 10)
)) as ing_recipe \gset
reset role;

-- Pembelian: beef 2 kg = 2000 g @ total 180000 (90/g), roti 10 pcs @2000, saus 1000 g @150000 (150/g).
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000002', false);
select public.ingredient_purchase_record(current_setting('test.ing_beef')::bigint, 2, 'kg', 180000, 'Pasar', 'pemilik', null, '', 'pur-beef-1') as pur_beef \gset
select public.ingredient_purchase_record(current_setting('test.ing_roti')::bigint, 10, 'pcs', 20000, 'Toko Roti', 'pemilik', null, '', 'pur-roti-1') as pur_roti \gset
select public.ingredient_purchase_record(current_setting('test.ing_saus')::bigint, 1000, 'g', 150000, 'Pasar', 'pemilik', null, '', 'pur-saus-1') as pur_saus \gset
select 1 / (case when (:'pur_beef'::jsonb ->> 'qty_base')::numeric = 2000 then 1 else 0 end) as assert_purchase_kg_to_g;
reset role;
select 1 / (case when (select avg_cost from public.ingredients where id = :'ing_beef') = 90
  and (select stock_base from public.ingredients where id = :'ing_beef') = 2000 then 1 else 0 end) as assert_beef_avg_cost;

-- Tanpa purchase_access ditolak.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000003', false);
do $$
begin
  begin
    perform public.ingredient_purchase_record(current_setting('test.ing_roti')::bigint, 1, 'pcs', 2000, '', 'pemilik', null, '', 'pur-noperm-1');
    raise exception 'Pembelian tanpa purchase_access berhasil';
  exception when others then
    if sqlerrm not like '%PEMBELIAN_DITOLAK%' then raise; end if;
  end;
end $$;
reset role;

-- Jual 1 burger tunai: roti -1, beef -100 g, saus -10 g; HPP item 12500.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000002', false);
select public.create_sale_v3('ing-sale-1', jsonb_build_object(
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'ing_product'::bigint, 'qty', 1, 'price', 25000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 25000, 'payment_method', 'Tunai'
)) as ing_sale_1 \gset
select set_config('test.ing_sale_1', (:'ing_sale_1'::jsonb ->> 'id'), false);
select 1 / (case when (select stock_base from public.ingredients where id = :'ing_roti') = 9
  and (select stock_base from public.ingredients where id = :'ing_beef') = 1900
  and (select stock_base from public.ingredients where id = :'ing_saus') = 990 then 1 else 0 end) as assert_sale_cuts_ingredients;
reset role;
select 1 / (case when ((select items from public.transactions where id = current_setting('test.ing_sale_1')::bigint) -> 0 ->> 'cogs')::numeric = 12500 then 1 else 0 end) as assert_item_cogs_12500;
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000002', false);

-- Kirim ulang: tidak memotong dua kali.
select public.create_sale_v3('ing-sale-1', jsonb_build_object(
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'ing_product'::bigint, 'qty', 1, 'price', 25000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 25000, 'payment_method', 'Tunai'
)) ->> 'id' as ing_sale_replay \gset
select 1 / (case when :'ing_sale_replay' = current_setting('test.ing_sale_1') then 1 else 0 end) as assert_sale_replay_same;
select 1 / (case when (select stock_base from public.ingredients where id = :'ing_beef') = 1900 then 1 else 0 end) as assert_replay_no_double_cut;

-- QRIS menunggu belum memotong; setelah verifikasi baru memotong.
select public.create_sale_v3('ing-sale-2', jsonb_build_object(
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'ing_product'::bigint, 'qty', 1, 'price', 25000, 'discount_percent', 0)),
  'tax_rate', 0, 'payment_method', 'QRIS'
)) as ing_sale_2 \gset
select set_config('test.ing_sale_2', (:'ing_sale_2'::jsonb ->> 'id'), false);
select 1 / (case when (select stock_base from public.ingredients where id = :'ing_beef') = 1900 then 1 else 0 end) as assert_qris_pending_no_cut;
select public.verify_qris_payment('ing-verify-1', current_setting('test.ing_sale_2')::bigint) as ing_verified \gset
select 1 / (case when (select stock_base from public.ingredients where id = :'ing_beef') = 1800
  and (select stock_base from public.ingredients where id = :'ing_roti') = 8 then 1 else 0 end) as assert_qris_verified_cuts;

-- Harga beli naik: HPP lama tetap 12500.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000002', false);
select public.ingredient_purchase_record(current_setting('test.ing_beef')::bigint, 1, 'kg', 120000, 'Pasar', 'pemilik', null, '', 'pur-beef-2') as pur_beef2 \gset
reset role;
select 1 / (case when ((select items from public.transactions where id = current_setting('test.ing_sale_1')::bigint) -> 0 ->> 'cogs')::numeric = 12500 then 1 else 0 end) as assert_old_cogs_unchanged;

-- Void belum dibuat: bahan kembali.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000002', false);
select public.void_sale(current_setting('test.ing_sale_1')::bigint, 'Salah pesan', 'ing-void-1', '', 'return') as ing_void_1 \gset
select 1 / (case when (select stock_base from public.ingredients where id = :'ing_roti') = 9
  and (select stock_base from public.ingredients where id = :'ing_beef') = 2900 then 1 else 0 end) as assert_void_return_restores;

-- Void sudah dibuat: bahan tidak kembali, tercatat terbuang.
select public.create_sale_v3('ing-sale-3', jsonb_build_object(
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'ing_product'::bigint, 'qty', 1, 'price', 25000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 25000, 'payment_method', 'Tunai'
)) as ing_sale_3 \gset
select set_config('test.ing_sale_3', (:'ing_sale_3'::jsonb ->> 'id'), false);
select 1 / (case when (select stock_base from public.ingredients where id = :'ing_beef') = 2800 then 1 else 0 end) as assert_third_sale_cut;
select public.void_sale(current_setting('test.ing_sale_3')::bigint, 'Sudah dibuat', 'ing-void-2', '', 'waste') as ing_void_2 \gset
select 1 / (case when (select stock_base from public.ingredients where id = :'ing_beef') = 2800
  and exists (select 1 from public.ingredient_movements m where m.reason = 'void_waste' and m.ref_type = 'void') then 1 else 0 end) as assert_void_waste_no_return;
reset role;

-- Beli dari laci mengurangi uang seharusnya di shift.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000001', false);
select public.shift_open('tablet-bahan', 500000, false, 'shift-bahan-1') ->> 'id' as ing_shift \gset
select set_config('test.ing_shift', :'ing_shift', false);
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000002', false);
select public.ingredient_purchase_record(current_setting('test.ing_roti')::bigint, 5, 'pcs', 10000, 'Toko Roti', 'laci', current_setting('test.ing_shift')::uuid, '', 'pur-roti-laci') as pur_roti_laci \gset
select 1 / (case when (public.cash_shift_components(current_setting('test.ing_shift')::uuid) ->> 'cash_out')::numeric = 10000
  and (public.cash_shift_components(current_setting('test.ing_shift')::uuid) ->> 'expected_cash')::numeric = 490000 then 1 else 0 end) as assert_purchase_from_drawer;
reset role;

-- Opname beef menjadi 1000 g.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000001', false);
select public.ingredient_opname(current_setting('test.ing_beef')::bigint, 1000, 'Hitung fisik saat tutup', 'opn-beef-1') as ing_opname \gset
select 1 / (case when (:'ing_opname'::jsonb ->> 'stock_base')::numeric = 1000 then 1 else 0 end) as assert_opname_stock;
reset role;

rollback;

select 1 as specs_ingredients_test_pass;
