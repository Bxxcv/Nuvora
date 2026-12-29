\set ON_ERROR_STOP on

-- Logo usaha: bucket 2 MB + PNG/JPG/WebP; unggah hanya Fitur Pro milik pemilik;
-- pemilik Free ditolak jelas dengan FITUR_PRO_SAJA.

begin;

insert into auth.users (id, email) values
  ('b1000000-0000-4000-8000-000000000001', 'owner-logo-free@test.local'),
  ('b1000000-0000-4000-8000-000000000002', 'owner-logo-pro@test.local'),
  ('b1000000-0000-4000-8000-000000000003', 'kasir-logo-pro@test.local')
on conflict (id) do nothing;

-- Konfigurasi bucket memaksa batas ukuran dan tipe di sisi storage.
select 1 / (case when (select file_size_limit from storage.buckets where id = 'receipt-logos') = 2097152 then 1 else 0 end) as assert_logo_bucket_size_limit;
select 1 / (case when (
  select allowed_mime_types @> array['image/png', 'image/jpeg', 'image/webp']
    and allowed_mime_types <@ array['image/png', 'image/jpeg', 'image/webp']
  from storage.buckets where id = 'receipt-logos'
) then 1 else 0 end) as assert_logo_bucket_mime_types;

set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Usaha Logo Gratis') as free_tenant \gset
select set_config('test.free_tenant', :'free_tenant', false);
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
select public.create_tenant('Usaha Logo Pro') as pro_tenant \gset
select set_config('test.pro_tenant', :'pro_tenant', false);
reset role;

update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'pro_tenant';

insert into public.profiles (user_id, tenant_id, role, is_active)
values ('b1000000-0000-4000-8000-000000000003', :'pro_tenant', 'employee', true);

-- Pemilik Free: unggah logo ditolak jelas FITUR_PRO_SAJA.
set role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', false);

do $$
begin
  begin
    update public.settings
    set receipt_logo_url = 'https://example.test/storage/v1/object/public/receipt-logos/logo.png'
    where tenant_id = current_setting('test.free_tenant')::uuid;
    raise exception 'EXPECTED_FITUR_PRO_SAJA';
  exception when others then
    if sqlerrm not like '%FITUR_PRO_SAJA%' then
      raise;
    end if;
  end;
end $$;
select 1 as assert_free_logo_update_rejected;

do $$
begin
  begin
    insert into storage.objects (bucket_id, name, owner)
    values ('receipt-logos', current_setting('test.free_tenant') || '/logo.png', auth.uid());
    raise exception 'EXPECTED_RLS_FREE_LOGO';
  exception when insufficient_privilege then
    null;
  end;
end $$;
select 1 as assert_free_logo_upload_rejected;

-- Pemilik Pro: bisa unggah logo dan menyimpan URL-nya.
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', false);
insert into storage.objects (bucket_id, name, owner)
values ('receipt-logos', :'pro_tenant' || '/logo.png', auth.uid());
select 1 as assert_pro_owner_logo_upload_allowed;

update public.settings
set receipt_logo_url = 'https://example.test/storage/v1/object/public/receipt-logos/' || :'pro_tenant' || '/logo.png',
    receipt_show_logo = true
where tenant_id = :'pro_tenant';
select 1 / (case when (
  select receipt_logo_url like '%/receipt-logos/%/logo.png' and receipt_show_logo
  from public.settings where tenant_id = :'pro_tenant'
) then 1 else 0 end) as assert_pro_logo_saved;

-- Karyawan Pro tetap tidak boleh unggah logo (hanya pemilik).
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000003', false);

do $$
begin
  begin
    insert into storage.objects (bucket_id, name, owner)
    values ('receipt-logos', current_setting('test.pro_tenant') || '/kasir.png', auth.uid());
    raise exception 'EXPECTED_RLS_EMPLOYEE_LOGO';
  exception when insufficient_privilege then
    null;
  end;
end $$;
select 1 as assert_pro_employee_logo_upload_rejected;

reset role;
rollback;

select 1 as specs_receipt_logo_test_pass;
