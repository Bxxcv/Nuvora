\set ON_ERROR_STOP on

-- Shift kas: modal + tunai - keluar = seharusnya; QRIS diabaikan; void tunai mengurangi; selisih wajib alasan.

begin;

insert into auth.users (id, email) values
  ('d1000000-0000-4000-8000-000000000001', 'owner-shift@test.local'),
  ('d1000000-0000-4000-8000-000000000002', 'emp-shift@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Shift Test') as shift_tenant \gset
select set_config('test.shift_tenant', :'shift_tenant', false);
insert into public.products (tenant_id, name, price, stock, unit)
values (:'shift_tenant', 'Produk Shift', 10000, 10, 'pcs') returning id as shift_product \gset
select set_config('test.shift_product', :'shift_product', false);
reset role;

update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'shift_tenant';
update public.settings set tax_rate = 0 where tenant_id = :'shift_tenant';
insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode, kasir_access)
values ('d1000000-0000-4000-8000-000000000002', :'shift_tenant', 'employee', 'Kasir Shift', 'emp-shift@test.local', true, 'password', true);

set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000002', false);
do $$
begin
  begin
    perform public.shift_open('tablet-a', 200000, false, 'shift-key-0');
    raise exception 'Karyawan tanpa check-in berhasil membuka shift';
  exception when others then
    if sqlerrm not like '%BELUM_CHECKIN%' then raise; end if;
  end;
end $$;
reset role;

insert into public.attendance_schedules (tenant_id, employee_id, work_date, start_time, end_time, created_by)
values (:'shift_tenant', 'd1000000-0000-4000-8000-000000000002',
  (now() at time zone 'Asia/Jakarta')::date, '08:00', '16:00', 'd1000000-0000-4000-8000-000000000001')
returning id as shift_schedule \gset
insert into public.attendance_events (tenant_id, schedule_id, employee_id, event_type, occurred_at, created_by)
values (:'shift_tenant', :'shift_schedule', 'd1000000-0000-4000-8000-000000000002', 'check_in', now(), 'd1000000-0000-4000-8000-000000000002');

set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000002', false);
select public.shift_open('tablet-a', 200000, false, 'shift-key-1') ->> 'id' as shift_1 \gset
select set_config('test.shift_1', :'shift_1', false);
do $$
begin
  begin
    perform public.shift_open('tablet-a', 0, false, 'shift-key-2');
    raise exception 'Shift kedua pada perangkat yang sama berhasil dibuka';
  exception when others then
    if sqlerrm not like '%SHIFT_SUDAH_TERBUKA%' then raise; end if;
  end;
end $$;

-- Replay buka dengan kunci sama: shift yang sama.
select public.shift_open('tablet-a', 200000, false, 'shift-key-1') ->> 'id' as shift_1_replay \gset
select 1 / (case when :'shift_1_replay' = :'shift_1' then 1 else 0 end) as assert_shift_open_idempotent;

-- Jual tunai 5 x 10.000 terikat shift; QRIS 1 tidak masuk laci.
select public.create_sale_v3('shift-sale-1', jsonb_build_object(
  'occurred_at', now()::text, 'device_id', 'tablet-a',
  'meta', jsonb_build_object('shift_id', :'shift_1'),
  'items', jsonb_build_array(jsonb_build_object('product_id', :'shift_product'::bigint, 'qty', 5, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'cash_received', 50000, 'payment_method', 'Tunai'
)) as shift_sale_1 \gset
select set_config('test.shift_sale_1', (:'shift_sale_1'::jsonb ->> 'id'), false);
select public.create_sale_v3('shift-sale-2', jsonb_build_object(
  'occurred_at', now()::text, 'device_id', 'tablet-a',
  'meta', jsonb_build_object('shift_id', :'shift_1'),
  'items', jsonb_build_array(jsonb_build_object('product_id', :'shift_product'::bigint, 'qty', 1, 'price', 10000, 'discount_percent', 0)),
  'tax_rate', 0, 'payment_method', 'QRIS'
)) as shift_sale_2 \gset
select 1 / (case when (public.cash_shift_components(current_setting('test.shift_1')::uuid) ->> 'cash_sales')::numeric = 50000
  and (public.cash_shift_components(current_setting('test.shift_1')::uuid) ->> 'expected_cash')::numeric = 250000 then 1 else 0 end) as assert_components_after_sales;

-- Kas keluar 10.000 dengan alasan; tanpa alasan ditolak.
do $$
begin
  begin
    perform public.shift_cash_move(current_setting('test.shift_1')::uuid, 'out', 10000, '', 'move-key-x');
    raise exception 'Kas keluar tanpa alasan berhasil';
  exception when others then
    if sqlerrm not like '%DATA_TIDAK_VALID%' then raise; end if;
  end;
end $$;
select public.shift_cash_move(current_setting('test.shift_1')::uuid, 'out', 10000, 'Beli es batu', 'move-key-1') as shift_move_1 \gset
select 1 / (case when ((:'shift_move_1'::jsonb -> 'components') ->> 'expected_cash')::numeric = 240000 then 1 else 0 end) as assert_expected_240k;

-- Void: tanpa void_access ditolak; setelah diberi izin, void tunai mengurangi seharusnya.
do $$
begin
  begin
    perform public.void_sale(current_setting('test.shift_sale_1')::bigint, 'Salah input', 'void-key-0', 'tablet-a');
    raise exception 'Void tanpa void_access berhasil';
  exception when others then
    if sqlerrm not like '%VOID_DITOLAK%' then raise; end if;
  end;
end $$;
reset role;
update public.profiles set void_access = true where user_id = 'd1000000-0000-4000-8000-000000000002';
set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000002', false);
select public.void_sale((current_setting('test.shift_sale_1'))::bigint, 'Salah input kasir', 'void-key-1', 'tablet-a') as shift_void_1 \gset
select 1 / (case when (public.cash_shift_components(current_setting('test.shift_1')::uuid) ->> 'expected_cash')::numeric = 190000
  and (public.cash_shift_components(current_setting('test.shift_1')::uuid) ->> 'void_cash_out')::numeric = 50000 then 1 else 0 end) as assert_void_reduces_drawer;

-- Tutup: selisih tanpa alasan ditolak; hitungan benar lalu tutup; replay kunci sama aman.
do $$
begin
  begin
    perform public.shift_close(current_setting('test.shift_1')::uuid, 189000, '', null, null, 'close-key-1');
    raise exception 'Tutup dengan selisih tanpa alasan berhasil';
  exception when others then
    if sqlerrm not like '%ALASAN_SELISIH_WAJIB%' then raise; end if;
  end;
end $$;
select public.shift_close(current_setting('test.shift_1')::uuid, 190000, '', 190000, 0, 'close-key-1') as shift_closed \gset
select 1 / (case when ((:'shift_closed'::jsonb ->> 'variance_cash')::numeric = 0
  and (:'shift_closed'::jsonb ->> 'status') = 'closed') then 1 else 0 end) as assert_shift_closed_zero_variance;
select public.shift_close(current_setting('test.shift_1')::uuid, 190000, '', null, null, 'close-key-1') ->> 'id' as shift_closed_replay \gset
select 1 / (case when :'shift_closed_replay' = :'shift_1' then 1 else 0 end) as assert_close_replay;
reset role;

-- Panel pemilik melihat shift tertutup dan void per kasir.
set role authenticated;
select set_config('request.jwt.claim.sub', 'd1000000-0000-4000-8000-000000000001', false);
select 1 / (case when (((public.panel_shift_list((now() at time zone 'Asia/Jakarta')::date, (now() at time zone 'Asia/Jakarta')::date) -> 'shifts') -> 0) -> 'voids' -> 0 ->> 'total')::numeric = 50000
  and (((public.panel_shift_list((now() at time zone 'Asia/Jakarta')::date, (now() at time zone 'Asia/Jakarta')::date) -> 'shifts') -> 0) ->> 'status') = 'closed' then 1 else 0 end) as assert_panel_shift_list;
reset role;

rollback;

select 1 as specs_cash_shifts_test_pass;
