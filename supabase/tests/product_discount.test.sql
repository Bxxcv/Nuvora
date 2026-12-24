-- Test: diskon produk persen atau nominal (per unit), clamp ke harga, dan proteksi karyawan.
-- Ditulis dalam SQL polos agar bisa dijalankan via MCP supabase tools dalam satu transaksi rollback.

begin;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owner-diskon@test.local'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'emp-diskon@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select public.create_tenant('Usaha Diskon Test');
select public.panel_employee_add('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'password');
reset role;

update public.settings
set tax_rate = 0
where tenant_id = (select id from public.tenants where name = 'Usaha Diskon Test' limit 1);

insert into public.products (tenant_id, name, price, stock, unit, discount_type, discount_percent, discount_nominal) values
  ((select id from public.tenants where name = 'Usaha Diskon Test' limit 1), 'Nominal Test', 10000, 10, 'pcs', 'nominal', 0, 2500),
  ((select id from public.tenants where name = 'Usaha Diskon Test' limit 1), 'Persen Test', 10000, 10, 'pcs', 'percent', 10, 0),
  ((select id from public.tenants where name = 'Usaha Diskon Test' limit 1), 'Nominal Clamp Test', 10000, 10, 'pcs', 'nominal', 0, 15000),
  ((select id from public.tenants where name = 'Usaha Diskon Test' limit 1), 'Default Test', 10000, 10, 'pcs', 'percent', 0, 0);

-- Validasi constraint tipe dan nominal negatif.
do $$
declare
  v_tenant uuid := (select id from public.tenants where name = 'Usaha Diskon Test' limit 1);
  v_blocked boolean := false;
begin
  begin
    insert into public.products (tenant_id, name, price, stock, unit, discount_type)
    values (v_tenant, 'Tipe Invalid', 1000, 1, 'pcs', 'persen');
  exception when check_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'discount_type invalid diterima';
  end if;

  v_blocked := false;
  begin
    insert into public.products (tenant_id, name, price, stock, unit, discount_nominal)
    values (v_tenant, 'Nominal Negatif', 1000, 1, 'pcs', -1);
  exception when check_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'discount_nominal negatif diterima';
  end if;
end $$;

-- Karyawan tidak boleh mengubah harga, diskon persen, tipe, maupun nominal.
set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
do $$
declare
  v_product_id bigint := (select id from public.products where name = 'Nominal Test' limit 1);
  v_blocked boolean;
begin
  v_blocked := false;
  begin
    update public.products set discount_type = 'percent' where id = v_product_id;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Karyawan berhasil mengubah discount_type'; end if;

  v_blocked := false;
  begin
    update public.products set discount_nominal = 1 where id = v_product_id;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Karyawan berhasil mengubah discount_nominal'; end if;

  v_blocked := false;
  begin
    update public.products set discount_percent = 50 where id = v_product_id;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Karyawan berhasil mengubah discount_percent'; end if;
end $$;

-- Owner: diskon nominal 2 unit -> subtotal 20000, diskon 5000, total 15000.
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
update public.products
set discount_type = 'nominal', discount_nominal = 2500, discount_percent = 0
where name = 'Nominal Test';

do $$
declare
  v_sale jsonb;
  v_item jsonb;
begin
  v_sale := public.create_sale('diskon-nominal-1', jsonb_build_object(
    'items', jsonb_build_array(jsonb_build_object(
      'product_id', (select id from public.products where name = 'Nominal Test' limit 1),
      'qty', 2
    )),
    'payment_method', 'Tunai',
    'cash_received', 20000
  ));
  v_item := v_sale->'items'->0;
  if (v_sale->>'subtotal')::numeric <> 20000 then raise exception 'Nominal subtotal salah: %', v_sale->>'subtotal'; end if;
  if (v_sale->>'discount')::numeric <> 5000 then raise exception 'Nominal diskon salah: %', v_sale->>'discount'; end if;
  if (v_sale->>'total')::numeric <> 15000 then raise exception 'Nominal total salah: %', v_sale->>'total'; end if;
  if v_item->>'discount_type' <> 'nominal' then raise exception 'Tipe diskon item salah'; end if;
  if (v_item->>'discount_nominal')::numeric <> 2500 then raise exception 'Nominal diskon item salah'; end if;
  if (v_item->>'discount')::numeric <> 5000 then raise exception 'Diskon baris item salah'; end if;
  if (v_item->>'total')::numeric <> 15000 then raise exception 'Total baris item salah'; end if;
end $$;

-- Owner: diskon persen 10%, 3 unit -> subtotal 30000, diskon 3000, total 27000.
do $$
declare
  v_sale jsonb;
begin
  v_sale := public.create_sale('diskon-persen-1', jsonb_build_object(
    'items', jsonb_build_array(jsonb_build_object(
      'product_id', (select id from public.products where name = 'Persen Test' limit 1),
      'qty', 3
    )),
    'payment_method', 'Tunai',
    'cash_received', 50000
  ));
  if (v_sale->>'discount')::numeric <> 3000 then raise exception 'Persen diskon salah: %', v_sale->>'discount'; end if;
  if (v_sale->>'total')::numeric <> 27000 then raise exception 'Persen total salah: %', v_sale->>'total'; end if;
end $$;

-- Owner: nominal melebihi harga di-clamp ke harga -> diskon 10000, total 0.
do $$
declare
  v_sale jsonb;
begin
  v_sale := public.create_sale('diskon-clamp-1', jsonb_build_object(
    'items', jsonb_build_array(jsonb_build_object(
      'product_id', (select id from public.products where name = 'Nominal Clamp Test' limit 1),
      'qty', 1
    )),
    'payment_method', 'Tunai',
    'cash_received', 0
  ));
  if (v_sale->>'discount')::numeric <> 10000 then raise exception 'Clamp diskon salah: %', v_sale->>'discount'; end if;
  if (v_sale->>'total')::numeric <> 0 then raise exception 'Clamp total salah: %', v_sale->>'total'; end if;
  if ((v_sale->'items'->0)->>'total')::numeric <> 0 then raise exception 'Clamp total item salah'; end if;
end $$;

-- Produk default tanpa diskon tetap memakai tipe percent.
do $$
declare
  v_sale jsonb;
begin
  v_sale := public.create_sale('diskon-default-1', jsonb_build_object(
    'items', jsonb_build_array(jsonb_build_object(
      'product_id', (select id from public.products where name = 'Default Test' limit 1),
      'qty', 1
    )),
    'payment_method', 'Tunai',
    'cash_received', 10000
  ));
  if (v_sale->'items'->0)->>'discount_type' <> 'percent' then raise exception 'Default discount_type salah'; end if;
  if (v_sale->>'discount')::numeric <> 0 then raise exception 'Default diskon harus 0'; end if;
end $$;

rollback;

select 1 as product_discount_test_pass;
