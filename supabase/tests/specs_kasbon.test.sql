\set ON_ERROR_STOP on

-- Kasbon: batas ditegakkan server, bayar sebagian tertua dulu, tunai masuk laci tanpa omzet baru.

begin;

insert into auth.users (id, email) values
  ('b1000000-0000-4000-8000-000000000001', 'owner-kasbon@test.local'),
  ('b1000000-0000-4000-8000-000000000002', 'emp-kasbon@test.local'),
  ('b1000000-0000-4000-8000-000000000003', 'emp-kasbon-nodebt@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Kasbon Test') as kasbon_tenant \gset
select set_config('test.kasbon_tenant', :'kasbon_tenant', false);
insert into public.products (tenant_id, name, price, stock, unit)
values (:'kasbon_tenant', 'Produk Kasbon', 10000, 20, 'pcs') returning id as kasbon_product \gset
select set_config('test.kasbon_product', :'kasbon_product', false);
reset role;

update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'kasbon_tenant';
update public.settings set tax_rate = 0 where tenant_id = :'kasbon_tenant';
insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode, kasir_access, void_access, debt_access)
values
  ('b1000000-0000-4000-8000-000000000002', :'kasbon_tenant', 'employee', 'Kasir Kasbon', 'emp-kasbon@test.local', true, 'password', true, true, true),
  ('b1000000-0000-4000-8000-000000000003', :'kasbon_tenant', 'employee', 'Tanpa Izin Utang', 'emp-kasbon-nodebt@test.local', true, 'password', true, false, false);
insert into public.customers (tenant_id, name, phone) values
  (:'kasbon_tenant', 'Pelanggan Utang', '0812000000') returning id as kasbon_customer \gset
select set_config('test.kasbon_customer', :'kasbon_customer', false);

set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', false);
select public.debt_customer_set_limit(:'kasbon_customer'::bigint, 50000, 'Langganan') as kasbon_limit \gset
reset role;

-- Saklar mati secara bawaan: utang baru ditolak.
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
do $$
begin
  begin
    perform public.create_kasbon_sale('kasbon-key-off', jsonb_build_object(
      'customer_id', current_setting('test.kasbon_customer')::bigint,
      'occurred_at', now()::text,
      'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.kasbon_product')::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
      'tax_rate', 0, 'payment_method', 'Kasbon'
    ));
    raise exception 'Kasbon berhasil saat saklar mati';
  exception when others then
    if sqlerrm not like '%KASBON_NONAKTIF%' then raise; end if;
  end;
end $$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', false);
select public.panel_kasbon_set_enabled(true) as kasbon_on \gset
reset role;

-- Tanpa debt_access ditolak.
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000003', false);
do $$
begin
  begin
    perform public.create_kasbon_sale('kasbon-key-nodebt', jsonb_build_object(
      'customer_id', current_setting('test.kasbon_customer')::bigint,
      'occurred_at', now()::text,
      'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.kasbon_product')::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
      'tax_rate', 0, 'payment_method', 'Kasbon'
    ));
    raise exception 'Kasbon tanpa debt_access berhasil';
  exception when others then
    if sqlerrm not like '%KASBON_DITOLAK%' then raise; end if;
  end;
end $$;
reset role;

-- Utang 30.000 dari batas 50.000.
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
select public.create_kasbon_sale('kasbon-key-1', jsonb_build_object(
  'customer_id', current_setting('test.kasbon_customer')::bigint,
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.kasbon_product')::bigint, 'qty', 3, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'payment_method', 'Kasbon'
)) as kasbon_sale_1 \gset
select set_config('test.kasbon_sale_1_id', (:'kasbon_sale_1'::jsonb ->> 'id'), false);
select 1 / (case when (:'kasbon_sale_1'::jsonb ->> 'payment_method') = 'Kasbon'
  and (:'kasbon_sale_1'::jsonb ->> 'total')::numeric = 30000 then 1 else 0 end) as assert_kasbon_sale;
reset role;
select 1 / (case when public.debt_outstanding(:'kasbon_tenant', :'kasbon_customer') = 30000
  and (select stock from public.products where id = :'kasbon_product') = 17 then 1 else 0 end) as assert_outstanding_30k_stock_cut;

-- Lewat batas ditolak dan stok tidak berubah.
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
do $$
begin
  begin
    perform public.create_kasbon_sale('kasbon-key-2', jsonb_build_object(
      'customer_id', current_setting('test.kasbon_customer')::bigint,
      'occurred_at', now()::text,
      'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.kasbon_product')::bigint, 'qty', 3, 'price', 10000, 'discount_percent', 0)),
      'tax_rate', 0, 'payment_method', 'Kasbon'
    ));
    raise exception 'Utang melewati batas 50.000 berhasil';
  exception when others then
    if sqlerrm not like '%BATAS_KASBON%' then raise; end if;
  end;
end $$;
reset role;
select 1 / (case when (select stock from public.products where id = :'kasbon_product') = 17 then 1 else 0 end) as assert_over_limit_no_stock_cut;

-- Bayar tunai sebagian ke laci: menambah uang seharusnya, bukan omzet.
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', false);
select public.shift_open('tablet-kasbon', 0, false, 'shift-kasbon-1') ->> 'id' as kasbon_shift \gset
select set_config('test.kasbon_shift', :'kasbon_shift', false);
reset role;
select 1 / (case when (select coalesce(sum(total), 0) from public.transactions where tenant_id = current_setting('test.kasbon_tenant')::uuid and payment_status = 'lunas') = 30000 then 1 else 0 end) as assert_omzet_before_payment;

set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
select public.debt_payment(current_setting('test.kasbon_customer')::bigint, 10000, 'Tunai',
  current_setting('test.kasbon_shift')::uuid, 'tablet-kasbon', 'pay-kasbon-1') as kasbon_pay_1 \gset
select 1 / (case when (:'kasbon_pay_1'::jsonb ->> 'outstanding')::numeric = 20000 then 1 else 0 end) as assert_partial_payment_oldest;
select 1 / (case when (public.cash_shift_components(current_setting('test.kasbon_shift')::uuid) ->> 'kasbon_cash_in')::numeric = 10000
  and (public.cash_shift_components(current_setting('test.kasbon_shift')::uuid) ->> 'expected_cash')::numeric = 10000 then 1 else 0 end) as assert_cash_payment_in_drawer;
reset role;
select 1 / (case when (select coalesce(sum(total), 0) from public.transactions where tenant_id = current_setting('test.kasbon_tenant')::uuid and payment_status = 'lunas') = 30000 then 1 else 0 end) as assert_omzet_unchanged_by_payment;

-- Lunasi sisa via QRIS tidak menambah laci.
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
select public.debt_payment(current_setting('test.kasbon_customer')::bigint, 20000, 'QRIS', null, '', 'pay-kasbon-2') as kasbon_pay_2 \gset
select 1 / (case when (:'kasbon_pay_2'::jsonb ->> 'outstanding')::numeric = 0 then 1 else 0 end) as assert_paid_off;
select 1 / (case when (public.cash_shift_components(current_setting('test.kasbon_shift')::uuid) ->> 'kasbon_cash_in')::numeric = 10000 then 1 else 0 end) as assert_qris_payment_not_in_drawer;
reset role;

-- Void kasbon yang sebagian terbayar: sisa utang hilang, bagian terbayar tercatat kembali.
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
select public.create_kasbon_sale('kasbon-key-3', jsonb_build_object(
  'customer_id', current_setting('test.kasbon_customer')::bigint,
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.kasbon_product')::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'payment_method', 'Kasbon'
)) as kasbon_sale_3 \gset
select set_config('test.kasbon_sale_3', (:'kasbon_sale_3'::jsonb ->> 'id'), false);
select public.debt_payment(current_setting('test.kasbon_customer')::bigint, 4000, 'Tunai', null, 'tablet-kasbon', 'pay-kasbon-3') as kasbon_pay_3 \gset
select public.void_sale_kasbon(current_setting('test.kasbon_sale_3')::bigint, 'Salah catat', 'kasbon-void-1', 'tablet-kasbon', 'return') as kasbon_void \gset
reset role;
select 1 / (case when public.debt_outstanding(:'kasbon_tenant', :'kasbon_customer') = 0
  and exists (select 1 from public.debt_movements m where m.kind = 'void_return' and m.amount = -6000)
  and exists (select 1 from public.debt_movements m where m.kind = 'void_paid_return' and m.amount = 4000) then 1 else 0 end) as assert_void_kasbon_movements;

-- Saklar dimatikan: utang baru ditolak, bayaran tetap diterima.
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
select public.create_kasbon_sale('kasbon-key-4', jsonb_build_object(
  'customer_id', current_setting('test.kasbon_customer')::bigint,
  'occurred_at', now()::text,
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.kasbon_product')::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'payment_method', 'Kasbon'
)) as kasbon_sale_4 \gset
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', false);
select public.panel_kasbon_set_enabled(false) as kasbon_off \gset
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
select public.debt_payment(current_setting('test.kasbon_customer')::bigint, 10000, 'QRIS', null, '', 'pay-kasbon-4') as kasbon_pay_4 \gset
select 1 / (case when (:'kasbon_pay_4'::jsonb ->> 'outstanding')::numeric = 0 then 1 else 0 end) as assert_payment_when_disabled;
do $$
begin
  begin
    perform public.create_kasbon_sale('kasbon-key-5', jsonb_build_object(
      'customer_id', current_setting('test.kasbon_customer')::bigint,
      'occurred_at', now()::text,
      'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.kasbon_product')::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
      'tax_rate', 0, 'payment_method', 'Kasbon'
    ));
    raise exception 'Utang baru berhasil saat saklar mati (akhir)';
  exception when others then
    if sqlerrm not like '%KASBON_NONAKTIF%' then raise; end if;
  end;
end $$;
reset role;

rollback;

select 1 as specs_kasbon_test_pass;
