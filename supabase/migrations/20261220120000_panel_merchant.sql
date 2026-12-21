-- Panel Merchant: profil karyawan, izin supervisor, dan RPC owner-only.

alter table public.profiles
  add column if not exists full_name text not null default '',
  add column if not exists email text not null default '',
  add column if not exists is_active boolean not null default true,
  add column if not exists supervisor_absensi boolean not null default false,
  add column if not exists access_mode text not null default 'password',
  add column if not exists last_invited_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public.profiles drop constraint if exists profiles_access_mode_check;
alter table public.profiles
  add constraint profiles_access_mode_check check (access_mode in ('invite', 'password'));

update public.profiles p
set
  full_name = coalesce(nullif(p.full_name, ''), nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)),
  email = coalesce(nullif(p.email, ''), lower(coalesce(u.email, '')))
from auth.users u
where u.id = p.user_id
  and (p.full_name = '' or p.email = '');

create or replace function public.fill_profile_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_meta jsonb;
begin
  if coalesce(new.email, '') = '' or coalesce(new.full_name, '') = '' then
    select lower(coalesce(u.email, '')), coalesce(u.raw_user_meta_data, '{}'::jsonb)
    into v_email, v_meta
    from auth.users u
    where u.id = new.user_id;

    if coalesce(new.email, '') = '' then
      new.email := coalesce(v_email, '');
    end if;
    if coalesce(new.full_name, '') = '' then
      new.full_name := coalesce(nullif(v_meta ->> 'full_name', ''), split_part(coalesce(v_email, ''), '@', 1));
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.fill_profile_identity() from public, anon, authenticated;

drop trigger if exists profiles_fill_identity on public.profiles;
create trigger profiles_fill_identity
  before insert or update on public.profiles
  for each row execute function public.fill_profile_identity();

create or replace function public.tenant_access_reason(p_user_id uuid, p_tenant_id uuid default null::uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_revoked timestamptz;
  v_active boolean;
  v_tenant uuid := p_tenant_id;
  v_meta_status text;
  v_iat bigint;
  v_maintenance boolean := false;
begin
  if p_user_id is null then
    return 'LOGIN_REQUIRED';
  end if;

  select a.status, a.session_revoked_at
  into v_status, v_revoked
  from public.tenant_user_admin a
  where a.user_id = p_user_id;

  if v_status = 'suspended' then
    return 'AKUN_DISUSPEND';
  elsif v_status = 'banned' then
    return 'AKUN_DIBANNED';
  end if;

  if v_revoked is not null and auth.uid() = p_user_id then
    begin
      v_iat := nullif(auth.jwt() ->> 'iat', '')::bigint;
    exception when others then
      v_iat := null;
    end;
    if v_iat is not null and v_iat < floor(extract(epoch from v_revoked))::bigint then
      return 'SESI_DIPUTUS';
    end if;
  end if;

  select p.is_active into v_active
  from public.profiles p
  where p.user_id = p_user_id
  limit 1;

  if v_active is false then
    return 'AKUN_NONAKTIF';
  end if;

  if v_tenant is null then
    select p.tenant_id into v_tenant
    from public.profiles p
    where p.user_id = p_user_id
    limit 1;
  end if;

  if v_tenant is not null then
    select m.status into v_meta_status
    from public.tenant_admin_meta m
    where m.tenant_id = v_tenant;

    if v_meta_status = 'suspended' then
      return 'TENANT_DISUSPEND';
    elsif v_meta_status = 'expired' then
      return 'TENANT_EXPIRED';
    end if;
  end if;

  select coalesce(s.maintenance_mode, false) into v_maintenance
  from public.platform_settings s
  where s.id = 1;

  if v_maintenance then
    return 'MAINTENANCE';
  end if;

  return null;
end;
$$;

create or replace function public.panel_owner_tenant()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_role text;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'LOGIN_REQUIRED' using errcode = '28000';
  end if;

  select p.tenant_id, p.role
  into v_tenant, v_role
  from public.profiles p
  where p.user_id = v_uid
  limit 1;

  if v_tenant is null then
    raise exception 'PROFIL_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  v_reason := public.tenant_access_reason(v_uid, v_tenant);
  if v_reason is not null then
    raise exception '%', v_reason using errcode = '42501';
  end if;

  if v_role <> 'owner' then
    raise exception 'AKSES_KHUSUS_PEMILIK' using errcode = '42501';
  end if;

  return v_tenant;
end;
$$;
revoke all on function public.panel_owner_tenant() from public, anon, authenticated;

create or replace function public.panel_context_payload(p_tenant uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_created_at timestamptz;
  v_plan text;
  v_owner_user_id uuid;
  v_owner_name text;
  v_owner_email text;
  v_outlet_name text;
  v_address text;
  v_phone text;
  v_receipt text;
  v_users int;
  v_active_users int;
  v_employees int;
  v_products int;
  v_transactions int;
  v_limit int;
begin
  select t.name, t.created_at
  into v_name, v_created_at
  from public.tenants t
  where t.id = p_tenant;

  select coalesce(nullif(m.plan, ''), 'Gratis')
  into v_plan
  from public.tenant_admin_meta m
  where m.tenant_id = p_tenant;
  v_plan := coalesce(v_plan, 'Gratis');

  select
    p.user_id,
    coalesce(nullif(p.full_name, ''), nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)),
    coalesce(nullif(p.email, ''), lower(coalesce(u.email, '')))
  into v_owner_user_id, v_owner_name, v_owner_email
  from public.profiles p
  left join auth.users u on u.id = p.user_id
  where p.tenant_id = p_tenant and p.role = 'owner'
  order by p.created_at
  limit 1;

  select s.outlet_name, s.address, s.phone, s.receipt_footer
  into v_outlet_name, v_address, v_phone, v_receipt
  from public.settings s
  where s.tenant_id = p_tenant;

  select count(*), count(*) filter (where p.is_active)
  into v_users, v_active_users
  from public.profiles p
  where p.tenant_id = p_tenant;

  select count(*)
  into v_employees
  from public.profiles p
  where p.tenant_id = p_tenant and p.role = 'employee';

  select count(*)
  into v_products
  from public.products p
  where p.tenant_id = p_tenant;

  select count(*)
  into v_transactions
  from public.transactions t
  where t.tenant_id = p_tenant;

  v_limit := case when v_plan = 'Pro' then 10 else 2 end;
  v_outlet_name := coalesce(nullif(v_outlet_name, ''), v_name, '');
  v_address := coalesce(v_address, '');
  v_phone := coalesce(v_phone, '');
  v_receipt := coalesce(v_receipt, '');

  return jsonb_build_object(
    'tenant', jsonb_build_object(
      'id', p_tenant,
      'owner_user_id', v_owner_user_id,
      'owner_email', coalesce(v_owner_email, ''),
      'owner_name', coalesce(v_owner_name, ''),
      'business_name', coalesce(v_name, ''),
      'plan_name', v_plan,
      'user_limit', v_limit,
      'outlet_name', v_outlet_name,
      'outlet_address', v_address,
      'outlet_phone', v_phone,
      'receipt_info', v_receipt,
      'setup_business_name', (length(btrim(v_outlet_name)) > 0 and length(btrim(v_phone)) > 0),
      'setup_product', v_products > 0,
      'setup_employee', v_employees > 0,
      'setup_trial_tx', v_transactions > 0,
      'created_at', v_created_at
    ),
    'packageInfo', jsonb_build_object(
      'nama_paket', v_plan,
      'pengguna_terpakai', v_users,
      'aktif_terpakai', v_active_users,
      'batas_pengguna', v_limit
    )
  );
end;
$$;
revoke all on function public.panel_context_payload(uuid) from public, anon, authenticated;

create or replace function public.panel_context()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.panel_context_payload(public.panel_owner_tenant());
$$;
revoke all on function public.panel_context() from public, anon, authenticated;
grant execute on function public.panel_context() to authenticated;

create or replace function public.panel_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_count int;
  v_total numeric;
  v_top_name text;
  v_top_qty int;
  v_product_count int;
  v_low int;
  v_low_names text;
  v_ctx jsonb;
begin
  select count(*), coalesce(sum(t.total), 0)
  into v_count, v_total
  from public.transactions t
  where t.tenant_id = v_tenant
    and t.trx_date = v_today
    and t.payment_status = 'lunas';

  select it ->> 'name' as item_name, sum(coalesce((it ->> 'qty')::int, 0))::int as qty
  into v_top_name, v_top_qty
  from public.transactions t
  cross join lateral jsonb_array_elements(t.items) it
  where t.tenant_id = v_tenant
    and t.trx_date = v_today
    and t.payment_status = 'lunas'
  group by 1
  order by qty desc, item_name asc
  limit 1;

  v_top_name := coalesce(v_top_name, 'Belum ada transaksi');
  v_top_qty := coalesce(v_top_qty, 0);

  select count(*), count(*) filter (where p.stock <= 10)
  into v_product_count, v_low
  from public.products p
  where p.tenant_id = v_tenant;

  select string_agg(x.name, ', ' order by x.stock asc, x.name asc)
  into v_low_names
  from (
    select p.name, p.stock
    from public.products p
    where p.tenant_id = v_tenant and p.stock <= 10
    order by p.stock asc, p.name asc
    limit 3
  ) x;

  v_ctx := public.panel_context_payload(v_tenant);

  return v_ctx || jsonb_build_object(
    'summary', jsonb_build_object(
      'penjualan_hari_ini', v_total,
      'jumlah_transaksi', v_count,
      'produk_terlaris', v_top_name,
      'produk_terlaris_qty', v_top_qty,
      'stok_hampir_habis', v_low,
      'stok_items_note', case
        when v_product_count = 0 then 'Belum ada produk'
        when v_low = 0 then 'Semua stok aman'
        else v_low::text || ' produk: ' || coalesce(v_low_names, '')
      end,
      'kehadiran_hari_ini', jsonb_build_object('hadir', 0, 'telat', 0, 'belum_checkin', 0),
      'attendance_available', false
    )
  );
end;
$$;
revoke all on function public.panel_dashboard() from public, anon, authenticated;
grant execute on function public.panel_dashboard() to authenticated;

create or replace function public.panel_employees_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_employees jsonb;
  v_ctx jsonb;
begin
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.user_id,
        'tenant_id', p.tenant_id,
        'nama', coalesce(nullif(p.full_name, ''), nullif(p.email, ''), ''),
        'email', p.email,
        'status_aktif', p.is_active,
        'supervisor_absensi', p.supervisor_absensi,
        'invite_status', case
          when not p.is_active then 'Nonaktif'
          when p.access_mode = 'invite' then 'Undangan'
          else 'Aktif'
        end,
        'access_mode', p.access_mode,
        'last_invited_at', p.last_invited_at,
        'created_at', p.created_at
      )
      order by p.created_at desc
    ),
    '[]'::jsonb
  )
  into v_employees
  from public.profiles p
  where p.tenant_id = v_tenant and p.role = 'employee';

  v_ctx := public.panel_context_payload(v_tenant);

  return jsonb_build_object(
    'employees', v_employees,
    'packageInfo', v_ctx -> 'packageInfo'
  );
end;
$$;
revoke all on function public.panel_employees_list() from public, anon, authenticated;
grant execute on function public.panel_employees_list() to authenticated;

create or replace function public.panel_employee_add(
  p_user_id uuid,
  p_access_mode text default 'password'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_email text;
  v_name text;
  v_profile public.profiles%rowtype;
begin
  if p_user_id is null then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;
  if coalesce(p_access_mode, 'password') not in ('invite', 'password') then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  select lower(coalesce(u.email, '')),
         coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(u.email, ''), '@', 1))
  into v_email, v_name
  from auth.users u
  where u.id = p_user_id;

  if coalesce(v_email, '') = '' then
    raise exception 'PENGGUNA_AUTH_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  insert into public.profiles (
    user_id,
    tenant_id,
    role,
    full_name,
    email,
    is_active,
    supervisor_absensi,
    access_mode,
    last_invited_at
  )
  values (
    p_user_id,
    v_tenant,
    'employee',
    v_name,
    v_email,
    true,
    false,
    p_access_mode,
    case when p_access_mode = 'invite' then now() else null end
  )
  returning * into v_profile;

  return jsonb_build_object(
    'id', v_profile.user_id,
    'tenant_id', v_profile.tenant_id,
    'nama', coalesce(nullif(v_profile.full_name, ''), v_profile.email, ''),
    'email', v_profile.email,
    'status_aktif', v_profile.is_active,
    'supervisor_absensi', v_profile.supervisor_absensi,
    'invite_status', case when v_profile.access_mode = 'invite' then 'Undangan' else 'Aktif' end,
    'access_mode', v_profile.access_mode,
    'last_invited_at', v_profile.last_invited_at,
    'created_at', v_profile.created_at
  );
exception
  when unique_violation then
    raise exception 'EMAIL_SUDAH_TERDAFTAR' using errcode = '23505';
end;
$$;
revoke all on function public.panel_employee_add(uuid, text) from public, anon, authenticated;
grant execute on function public.panel_employee_add(uuid, text) to authenticated;

create or replace function public.panel_employee_update(
  p_user_id uuid,
  p_full_name text default null,
  p_supervisor_absensi boolean default null,
  p_is_active boolean default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_profile public.profiles%rowtype;
  v_name text;
begin
  if p_user_id is null then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  if p_full_name is not null then
    v_name := btrim(p_full_name);
    if v_name = '' or length(v_name) > 120 then
      raise exception 'NAMA_TIDAK_VALID' using errcode = '22023';
    end if;
  end if;

  select *
  into v_profile
  from public.profiles p
  where p.user_id = p_user_id
    and p.tenant_id = v_tenant
    and p.role = 'employee'
  for update;

  if not found then
    raise exception 'KARYAWAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  update public.profiles
  set
    full_name = coalesce(v_name, full_name),
    supervisor_absensi = coalesce(p_supervisor_absensi, supervisor_absensi),
    is_active = coalesce(p_is_active, is_active)
  where user_id = p_user_id
    and tenant_id = v_tenant
  returning * into v_profile;

  if not v_profile.is_active then
    insert into public.tenant_user_admin (user_id, status, session_revoked_at)
    values (p_user_id, 'aktif', now())
    on conflict (user_id) do update
      set session_revoked_at = now(), updated_at = now();
  end if;

  return jsonb_build_object(
    'id', v_profile.user_id,
    'tenant_id', v_profile.tenant_id,
    'nama', coalesce(nullif(v_profile.full_name, ''), v_profile.email, ''),
    'email', v_profile.email,
    'status_aktif', v_profile.is_active,
    'supervisor_absensi', v_profile.supervisor_absensi,
    'invite_status', case
      when not v_profile.is_active then 'Nonaktif'
      when v_profile.access_mode = 'invite' then 'Undangan'
      else 'Aktif'
    end,
    'access_mode', v_profile.access_mode,
    'last_invited_at', v_profile.last_invited_at,
    'created_at', v_profile.created_at
  );
end;
$$;
revoke all on function public.panel_employee_update(uuid, text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.panel_employee_update(uuid, text, boolean, boolean) to authenticated;

create or replace function public.panel_employee_invite_sent(p_user_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_profile public.profiles%rowtype;
begin
  if p_user_id is null then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  update public.profiles
  set last_invited_at = now()
  where user_id = p_user_id
    and tenant_id = v_tenant
    and role = 'employee'
  returning * into v_profile;

  if not found then
    raise exception 'KARYAWAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  return jsonb_build_object(
    'id', v_profile.user_id,
    'tenant_id', v_profile.tenant_id,
    'nama', coalesce(nullif(v_profile.full_name, ''), v_profile.email, ''),
    'email', v_profile.email,
    'status_aktif', v_profile.is_active,
    'supervisor_absensi', v_profile.supervisor_absensi,
    'invite_status', case
      when not v_profile.is_active then 'Nonaktif'
      when v_profile.access_mode = 'invite' then 'Undangan'
      else 'Aktif'
    end,
    'access_mode', v_profile.access_mode,
    'last_invited_at', v_profile.last_invited_at,
    'created_at', v_profile.created_at
  );
end;
$$;
revoke all on function public.panel_employee_invite_sent(uuid) from public, anon, authenticated;
grant execute on function public.panel_employee_invite_sent(uuid) to authenticated;

create or replace function public.panel_settings_update(
  p_outlet_name text,
  p_outlet_address text,
  p_outlet_phone text,
  p_receipt_info text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_outlet text := btrim(coalesce(p_outlet_name, ''));
  v_address text := btrim(coalesce(p_outlet_address, ''));
  v_phone text := btrim(coalesce(p_outlet_phone, ''));
  v_receipt text := btrim(coalesce(p_receipt_info, ''));
begin
  if v_outlet = '' or length(v_outlet) > 120 then
    raise exception 'NAMA_OUTLET_TIDAK_VALID' using errcode = '22023';
  end if;
  if length(v_phone) < 8 or length(v_phone) > 30 then
    raise exception 'TELEPON_TIDAK_VALID' using errcode = '22023';
  end if;
  if length(v_address) > 500 or length(v_receipt) > 500 then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  update public.settings
  set
    outlet_name = v_outlet,
    address = v_address,
    phone = v_phone,
    receipt_footer = v_receipt,
    updated_at = now()
  where tenant_id = v_tenant;

  if not found then
    insert into public.settings (tenant_id, outlet_name, address, phone, receipt_footer)
    values (v_tenant, v_outlet, v_address, v_phone, v_receipt);
  end if;

  return public.panel_context_payload(v_tenant);
end;
$$;
revoke all on function public.panel_settings_update(text, text, text, text) from public, anon, authenticated;
grant execute on function public.panel_settings_update(text, text, text, text) to authenticated;
