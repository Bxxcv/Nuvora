\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owner-panel@test.local'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'emp-panel-1@test.local'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'emp-panel-2@test.local'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'emp-panel-3@test.local'),
  ('66666666-6666-6666-6666-666666666666', 'emp-panel-4@test.local'),
  ('77777777-7777-7777-7777-777777777777', 'emp-panel-5@test.local'),
  ('88888888-8888-8888-8888-888888888888', 'emp-panel-6@test.local'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'owner-other@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select public.create_tenant('Usaha Panel Test') as panel_tenant \gset
select set_config('test.panel_tenant', :'panel_tenant', false);

select 1 / (case when (public.panel_context() -> 'tenant' ->> 'business_name') = 'Usaha Panel Test' then 1 else 0 end) as assert_panel_context_name;
select 1 / (case when (public.panel_context() -> 'tenant' ->> 'plan_name') = 'Gratis' then 1 else 0 end) as assert_panel_plan;
select 1 / (case when (public.panel_context() -> 'tenant' ->> 'user_limit')::int = 6 then 1 else 0 end) as assert_free_tenant_limit;
select 1 / (case when (public.panel_context() -> 'packageInfo' ->> 'batas_pengguna')::int = 6 then 1 else 0 end) as assert_free_package_limit;
select 1 / (case when (public.panel_context() -> 'packageInfo' ->> 'pengguna_terpakai')::int = 1 then 1 else 0 end) as assert_owner_counted;
select 1 / (case when (select email from public.profiles where user_id = auth.uid()) = 'owner-panel@test.local' then 1 else 0 end) as assert_profile_email_backfill;

select public.panel_employee_add('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'password') as first_employee \gset
select 1 / (case when (public.panel_context() -> 'packageInfo' ->> 'pengguna_terpakai')::int = 2 then 1 else 0 end) as assert_quota_two;
select 1 / (case when (public.panel_employees_list() -> 'employees') is not null then 1 else 0 end) as assert_employee_list;

select public.panel_employee_add('cccccccc-cccc-cccc-cccc-cccccccccccc', 'password') as second_employee \gset
select public.panel_employee_add('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'password') as third_employee \gset
select public.panel_employee_add('66666666-6666-6666-6666-666666666666', 'password') as fourth_employee \gset
select public.panel_employee_add('77777777-7777-7777-7777-777777777777', 'password') as fifth_employee \gset
select 1 / (case when (public.panel_context() -> 'packageInfo' ->> 'pengguna_terpakai')::int = 6 then 1 else 0 end) as assert_free_quota_full;

do $$
begin
  begin
    perform public.panel_employee_add('88888888-8888-8888-8888-888888888888', 'password');
    raise exception 'Kuota tidak menolak karyawan keenam';
  exception when others then
    if sqlerrm not like '%BATAS_PENGGUNA_TERCAPAI%' then
      raise;
    end if;
  end;
end $$;

select public.panel_employee_update('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Budi Panel', true, true) as updated_employee \gset
select 1 / (case when (public.panel_employee_update('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', null, null, null) ->> 'supervisor_absensi')::boolean then 1 else 0 end) as assert_supervisor_saved;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
do $$
begin
  begin
    perform public.panel_dashboard();
    raise exception 'Karyawan berhasil membuka dashboard pemilik';
  exception when others then
    if sqlerrm not like '%AKSES_KHUSUS_PEMILIK%' then
      raise;
    end if;
  end;
end $$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select public.panel_employee_update('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', null, null, false) as deactivated_employee \gset
reset role;

select 1 / (case when (select count(*) from public.tenant_user_admin where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' and session_revoked_at is not null) = 1 then 1 else 0 end) as assert_session_revoked_on_deactivate;

set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
do $$
begin
  begin
    perform public.panel_context();
    raise exception 'Karyawan nonaktif masih dapat mengakses panel';
  exception when others then
    if sqlerrm not like '%AKUN_NONAKTIF%' then
      raise;
    end if;
  end;
end $$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select 1 / (case when (public.panel_employee_update('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', null, null, true) ->> 'status_aktif')::boolean then 1 else 0 end) as assert_reactivated;
select public.panel_settings_update('Outlet Panel', 'Jl. Panel No. 1', '08123456789', 'Terima kasih telah berbelanja.') as settings_ctx \gset
select 1 / (case when (public.panel_context() -> 'tenant' ->> 'outlet_name') = 'Outlet Panel' then 1 else 0 end) as assert_outlet_saved;
select 1 / (case when (public.panel_context() -> 'tenant' ->> 'outlet_phone') = '08123456789' then 1 else 0 end) as assert_phone_saved;
reset role;

insert into public.products (tenant_id, category_id, name, price, stock, unit, sku)
values
  (:'panel_tenant', (select id from public.categories where tenant_id = :'panel_tenant' limit 1), 'Produk Laris', 10000, 5, 'pcs', 'TP-1'),
  (:'panel_tenant', (select id from public.categories where tenant_id = :'panel_tenant' limit 1), 'Produk Aman', 5000, 20, 'pcs', 'TP-2');

insert into public.transactions (tenant_id, invoice, items, subtotal, total, idempotency_key, trx_date, payment_status)
values
  (:'panel_tenant', 'PANEL-TRX-1', '[{"name":"Produk Laris","qty":2,"price":10000,"total":20000}]'::jsonb, 20000, 25000, 'panel-trx-1', (now() at time zone 'Asia/Jakarta')::date, 'lunas'),
  (:'panel_tenant', 'PANEL-TRX-2', '[{"name":"Produk Aman","qty":5,"price":5000,"total":25000}]'::jsonb, 25000, 99000, 'panel-trx-2', (now() at time zone 'Asia/Jakarta')::date, 'menunggu');

set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select 1 / (case when (public.panel_dashboard() -> 'summary' ->> 'penjualan_hari_ini')::numeric = 25000 then 1 else 0 end) as assert_dashboard_paid_only;
select 1 / (case when (public.panel_dashboard() -> 'summary' ->> 'jumlah_transaksi')::int = 1 then 1 else 0 end) as assert_dashboard_trx_count;
select 1 / (case when (public.panel_dashboard() -> 'summary' ->> 'produk_terlaris') = 'Produk Laris' then 1 else 0 end) as assert_dashboard_top_product;
select 1 / (case when (public.panel_dashboard() -> 'summary' ->> 'stok_hampir_habis')::int = 1 then 1 else 0 end) as assert_dashboard_low_stock;
select 1 / (case when (public.panel_dashboard() -> 'summary' -> 'attendance_available')::boolean is true then 1 else 0 end) as assert_attendance_available;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'dddddddd-dddd-dddd-dddd-dddddddddddd', false);
select public.create_tenant('Usaha Lain') as other_tenant \gset
do $$
begin
  begin
    perform public.panel_employee_update('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Ambil Alih', true, true);
    raise exception 'Pemilik lain berhasil mengubah karyawan tenant lain';
  exception when others then
    if sqlerrm not like '%KARYAWAN_TIDAK_DITEMUKAN%' then
      raise;
    end if;
  end;
end $$;
select 1 / (case when jsonb_array_length(public.panel_employees_list() -> 'employees') = 0 then 1 else 0 end) as assert_cross_tenant_list_empty;
reset role;

-- Paket Gratis: perubahan custom struk ditolak server (watermark tetap aktif di render).
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select 1 / (case when has_column_privilege('public.settings', 'receipt_header', 'UPDATE') then 1 else 0 end) as assert_receipt_header_update_grant;
select 1 / (case when has_column_privilege('public.settings', 'receipt_logo_url', 'UPDATE') then 1 else 0 end) as assert_receipt_logo_update_grant;
select 1 / (case when has_column_privilege('public.settings', 'receipt_show_logo', 'UPDATE') then 1 else 0 end) as assert_receipt_toggle_update_grant;
select 1 / (case when not has_column_privilege('public.settings', 'tax_rate', 'UPDATE') then 1 else 0 end) as assert_tax_rate_update_denied;
do $$
begin
  begin
    perform public.panel_settings_update('Outlet Panel', 'Jl. Panel No. 1', '08123456789', 'Footer custom gratis');
    raise exception 'Custom struk Free tidak ditolak';
  exception when others then
    if sqlerrm not like '%FITUR_PRO_SAJA%' then
      raise;
    end if;
  end;
  begin
    update public.settings
    set receipt_header = 'Header gratis'
    where tenant_id = public.current_tenant_id();
    raise exception 'Custom struk Free via settings tidak ditolak';
  exception when insufficient_privilege then
    if sqlerrm not like '%FITUR_PRO_SAJA%' then
      raise;
    end if;
  end;
end $$;
reset role;

-- Paket Pro: pengguna tanpa batas, custom struk dibuka, dan watermark hanya di Free.
reset role;
update public.tenant_admin_meta
set plan = 'Pro'
where tenant_id = :'panel_tenant';

set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select 1 / (case when (public.panel_context() -> 'tenant' -> 'user_limit') = 'null'::jsonb then 1 else 0 end) as assert_pro_tenant_unlimited;
select 1 / (case when (public.panel_context() -> 'packageInfo' -> 'batas_pengguna') = 'null'::jsonb then 1 else 0 end) as assert_pro_package_unlimited;
select public.panel_employee_add('88888888-8888-8888-8888-888888888888', 'password') as pro_sixth_employee \gset
select 1 / (case when (public.panel_context() -> 'packageInfo' ->> 'pengguna_terpakai')::int = 7 then 1 else 0 end) as assert_pro_unlimited_user_added;

select public.panel_settings_update('Outlet Panel', 'Jl. Panel No. 1', '08123456789', 'Terima kasih Pro') as pro_settings_ctx \gset
select 1 / (case when (public.panel_context() -> 'tenant' ->> 'receipt_info') = 'Terima kasih Pro' then 1 else 0 end) as assert_pro_receipt_saved;

do $$
declare
  v_row public.settings%rowtype;
begin
  update public.settings
  set receipt_header = 'Header Pro',
      receipt_logo_url = 'https://example.test/logo.png',
      receipt_show_logo = false,
      receipt_show_address = false,
      receipt_show_phone = false,
      receipt_show_cashier = false,
      receipt_show_customer = false,
      receipt_show_footer = false,
      receipt_show_powered_by = false
  where tenant_id = public.current_tenant_id()
  returning * into v_row;
  if not found or v_row.receipt_header <> 'Header Pro' or v_row.receipt_logo_url <> 'https://example.test/logo.png' then
    raise exception 'Simpan kolom struk Pro gagal';
  end if;
  if v_row.receipt_show_logo or v_row.receipt_show_address or v_row.receipt_show_phone or v_row.receipt_show_cashier or v_row.receipt_show_customer or v_row.receipt_show_footer or v_row.receipt_show_powered_by then
    raise exception 'Toggle struk Pro tidak tersimpan';
  end if;
end $$;
reset role;
