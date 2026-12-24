-- Test: pesanan ditahan (hold order) tersimpan di database dengan status 'ditahan',
-- RLS per tenant, izin akses kasir, idempotency, dan tidak mengurangi stok.
begin;

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner-hold-a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'emp-hold-a@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'emp-hold-noaccess@test.local'),
  ('44444444-4444-4444-4444-444444444444', 'owner-hold-b@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.create_tenant('Usaha Hold A');
select public.panel_employee_add('22222222-2222-2222-2222-222222222222', 'password');
select public.panel_employee_add('33333333-3333-3333-3333-333333333333', 'password');
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
select public.create_tenant('Usaha Hold B');
reset role;

update public.settings
set tax_rate = 0
where tenant_id = (select id from public.tenants where name = 'Usaha Hold A' limit 1);

insert into public.products (tenant_id, name, price, stock, unit, discount_type, discount_percent, discount_nominal)
values (
  (select id from public.tenants where name = 'Usaha Hold A' limit 1),
  'Produk Hold', 10000, 10, 'pcs', 'nominal', 0, 2500
);

-- Karyawan A diberi izin kasir; karyawan tanpa izin tetap ditolak.
update public.profiles
set kasir_access = true
where user_id = '22222222-2222-2222-2222-222222222222';

-- Karyawan dengan akses kasir dapat menyimpan pesanan ditahan; status 'ditahan', hitungan server benar, stok tetap.
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$
declare
  v_order jsonb;
  v_id bigint;
  v_stock integer;
begin
  v_order := public.save_held_order('hold-key-1', jsonb_build_object(
    'customer_name', 'Bu Sari',
    'payment_method', 'Tunai',
    'items', jsonb_build_array(jsonb_build_object(
      'product_id', (select id from public.products where name = 'Produk Hold' limit 1),
      'qty', 2
    ))
  ));
  v_id := (v_order->>'id')::bigint;
  perform set_config('test.hold_id', v_id::text, false);
  if v_order->>'status' <> 'ditahan' then raise exception 'Status hold salah: %', v_order->>'status'; end if;
  if (v_order->>'subtotal')::numeric <> 20000 then raise exception 'Subtotal hold salah: %', v_order->>'subtotal'; end if;
  if (v_order->>'discount')::numeric <> 5000 then raise exception 'Diskon hold salah: %', v_order->>'discount'; end if;
  if (v_order->>'total')::numeric <> 15000 then raise exception 'Total hold salah: %', v_order->>'total'; end if;
  if v_order->>'customer_name' <> 'Bu Sari' then raise exception 'Nama pelanggan hold salah'; end if;
  if v_order->>'payment_method' <> 'Tunai' then raise exception 'Metode hold salah'; end if;

  select stock into v_stock from public.products where name = 'Produk Hold' limit 1;
  if v_stock <> 10 then raise exception 'Stok berubah saat hold: %', v_stock; end if;

  -- Idempotency: key sama mengembalikan baris yang sama, tidak membuat duplikat.
  v_order := public.save_held_order('hold-key-1', jsonb_build_object(
    'customer_name', 'Nama Lain',
    'payment_method', 'Tunai',
    'items', jsonb_build_array(jsonb_build_object(
      'product_id', (select id from public.products where name = 'Produk Hold' limit 1),
      'qty', 1
    ))
  ));
  if (v_order->>'id')::bigint <> v_id then raise exception 'Idempotency hold membuat baris baru'; end if;
  if (select count(*) from public.held_orders) <> 1 then raise exception 'Jumlah hold setelah retry salah'; end if;
  if (select count(*) from public.transactions) <> 0 then raise exception 'Hold membuat transaksi'; end if;
end $$;

-- Karyawan tanpa izin kasir ditolak API hold dan tidak melihat daftar.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$
declare
  v_blocked boolean := false;
  v_count integer;
begin
  begin
    perform public.save_held_order('hold-noaccess', jsonb_build_object(
      'items', jsonb_build_array(jsonb_build_object(
        'product_id', (select id from public.products where name = 'Produk Hold' limit 1),
        'qty', 1
      ))
    ));
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Karyawan tanpa akses kasir bisa hold order'; end if;
  select count(*) into v_count from public.held_orders;
  if v_count <> 0 then raise exception 'Karyawan tanpa akses kasir melihat hold order: %', v_count; end if;
end $$;

-- Karyawan dengan akses melihat maksimal hold tenantnya sendiri.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$
declare
  v_count integer;
begin
  select count(*) into v_count from public.held_orders;
  if v_count <> 1 then raise exception 'Karyawan kasir tidak melihat hold tenant sendiri: %', v_count; end if;
end $$;

-- Owner tenant lain tidak melihat dan tidak bisa menghapus hold tenant A.
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
do $$
declare
  v_count integer := 0;
  v_blocked boolean := false;
begin
  select count(*) into v_count from public.held_orders;
  if v_count <> 0 then raise exception 'Tenant lain melihat hold order: %', v_count; end if;
  begin
    perform public.delete_held_order(current_setting('test.hold_id')::bigint);
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Tenant B bisa menghapus hold tenant A'; end if;
end $$;

-- Owner tenant A dapat membuka/menghapus hold; RLS tetap membatasi tenant lain.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$
declare
  v_id bigint;
  v_blocked boolean := false;
begin
  select id into v_id from public.held_orders where idempotency_key = 'hold-key-1';
  if v_id is null then raise exception 'Owner A tidak melihat hold sendiri'; end if;

  -- Simulasi owner tenant B mencoba menghapus id milik tenant A lewat session tenant B.
  perform set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
  begin
    perform public.delete_held_order(v_id);
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Tenant B bisa menghapus hold tenant A'; end if;

  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
  perform public.delete_held_order(v_id);
  if (select count(*) from public.held_orders) <> 0 then raise exception 'Hold tidak terhapus setelah dibuka'; end if;
  if (select stock from public.products where name = 'Produk Hold' limit 1) <> 10 then raise exception 'Stok berubah setelah hold dihapus'; end if;
end $$;

rollback;

select 1 as held_orders_test_pass;
