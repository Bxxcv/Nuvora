-- Penegakan akses tenant, izin modul admin, penguncian PPN, dan health dinamis.

alter table public.tenant_user_admin
  add column if not exists session_revoked_at timestamptz;

alter table public.settings alter column tax_rate set default 0;
alter table public.platform_settings alter column default_ppn_rate set default 0;

update public.settings set tax_rate = 0, updated_at = now() where tax_rate <> 0;
update public.platform_settings set default_ppn_rate = 0, updated_at = now() where default_ppn_rate <> 0;

create or replace function public.app_force_zero_tax()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.tax_rate := 0;
  return new;
end;
$$;

drop trigger if exists settings_zero_tax on public.settings;
create trigger settings_zero_tax
before insert or update of tax_rate on public.settings
for each row execute function public.app_force_zero_tax();

create or replace function public.app_force_zero_default_ppn()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.default_ppn_rate := 0;
  return new;
end;
$$;

drop trigger if exists platform_settings_zero_ppn on public.platform_settings;
create trigger platform_settings_zero_ppn
before insert or update of default_ppn_rate on public.platform_settings
for each row execute function public.app_force_zero_default_ppn();

create or replace function public.tenant_access_reason(
  p_user_id uuid,
  p_tenant_id uuid default null
)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_revoked timestamptz;
  v_tenant uuid := p_tenant_id;
  v_meta_status text;
  v_iat bigint;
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
    if v_iat is not null and to_timestamp(v_iat) < v_revoked then
      return 'SESI_DIPUTUS';
    end if;
  end if;

  if v_tenant is null then
    select p.tenant_id into v_tenant
    from public.profiles p
    where p.user_id = p_user_id
    limit 1;
  end if;

  if v_tenant is null then
    return null;
  end if;

  select m.status into v_meta_status
  from public.tenant_admin_meta m
  where m.tenant_id = v_tenant;

  if v_meta_status = 'suspended' then
    return 'TENANT_DISUSPEND';
  elsif v_meta_status = 'expired' then
    return 'TENANT_EXPIRED';
  end if;

  return null;
end;
$$;

revoke all on function public.tenant_access_reason(uuid, uuid) from public, anon, authenticated;

create or replace function public.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.tenant_id
  from public.profiles p
  where p.user_id = auth.uid()
    and public.tenant_access_reason(auth.uid(), p.tenant_id) is null
  limit 1;
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.user_id = auth.uid()
    and public.tenant_access_reason(auth.uid(), p.tenant_id) is null
  limit 1;
$$;

create or replace function public.app_guard_tenant_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid;
  v_reason text;
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_table_name = 'tenants' then
    v_tenant := new.id;
  else
    v_tenant := new.tenant_id;
  end if;

  v_reason := public.tenant_access_reason(auth.uid(), v_tenant);
  if v_reason is not null then
    raise exception '%', v_reason using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists app_guard_tenants_write on public.tenants;
create trigger app_guard_tenants_write
before insert on public.tenants
for each row execute function public.app_guard_tenant_write();

drop trigger if exists app_guard_products_write on public.products;
create trigger app_guard_products_write
before insert or update on public.products
for each row execute function public.app_guard_tenant_write();

drop trigger if exists app_guard_transactions_write on public.transactions;
create trigger app_guard_transactions_write
before insert on public.transactions
for each row execute function public.app_guard_tenant_write();

create or replace function public.app_access_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile record;
  v_has_profile boolean := false;
  v_meta record;
  v_has_meta boolean := false;
  v_reason text;
  v_settings record;
  v_flags jsonb := '{}'::jsonb;
  v_announcements jsonb := '[]'::jsonb;
  v_plan text := 'Gratis';
  v_tenant_id uuid;
  v_tenant_name text;
begin
  if v_uid is null then
    return jsonb_build_object('authenticated', false);
  end if;

  select p.user_id, p.tenant_id, p.role, p.full_name, p.outlet_name, p.phone
  into v_profile
  from public.profiles p
  where p.user_id = v_uid
  limit 1;
  v_has_profile := found;

  if v_has_profile then
    v_tenant_id := v_profile.tenant_id;

    select m.tenant_id, m.code, m.status, m.plan, m.owner_name, m.owner_phone, m.city, m.category
    into v_meta
    from public.tenant_admin_meta m
    where m.tenant_id = v_tenant_id;
    v_has_meta := found;
  end if;

  v_plan := coalesce(v_meta.plan, 'Gratis');
  v_tenant_name := case when v_has_profile then v_profile.outlet_name else null end;

  select s.maintenance_mode, s.maintenance_message
  into v_settings
  from public.platform_settings s
  where s.id = 1;

  v_reason := public.tenant_access_reason(v_uid, v_tenant_id);
  if v_reason is null and coalesce(v_settings.maintenance_mode, false) then
    v_reason := 'MAINTENANCE';
  end if;

  select coalesce(jsonb_object_agg(
    f.flag_key,
    case
      when v_tenant_id is not null and f.tenant_overrides ? v_tenant_id::text
        then lower(coalesce(f.tenant_overrides ->> v_tenant_id::text, 'false')) = 'true'
      when v_tenant_name is not null and f.tenant_overrides ? v_tenant_name
        then lower(coalesce(f.tenant_overrides ->> v_tenant_name, 'false')) = 'true'
      else f.enabled_global
    end
  ), '{}'::jsonb)
  into v_flags
  from public.feature_flags f;

  if v_has_profile then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id,
      'title', a.title,
      'message', a.message,
      'type', a.type,
      'show_as_banner', a.show_as_banner,
      'created_at', a.created_at
    ) order by a.created_at desc), '[]'::jsonb)
    into v_announcements
    from public.announcements a
    where a.is_active
      and (
        a.target_scope = 'semua'
        or (a.target_scope = 'pro' and v_plan = 'Pro')
        or (a.target_scope = 'gratis' and v_plan = 'Gratis')
      );
  end if;

  return jsonb_build_object(
    'authenticated', true,
    'allowed', v_reason is null,
    'reason', v_reason,
    'profile', case when v_has_profile then jsonb_build_object(
      'user_id', v_profile.user_id,
      'tenant_id', v_profile.tenant_id,
      'role', v_profile.role,
      'full_name', v_profile.full_name,
      'outlet_name', v_profile.outlet_name,
      'phone', v_profile.phone
    ) else null end,
    'tenant', case when v_has_profile then jsonb_build_object(
      'code', v_meta.code,
      'status', coalesce(v_meta.status, 'aktif'),
      'plan', v_plan,
      'owner_name', v_meta.owner_name,
      'owner_phone', v_meta.owner_phone,
      'city', v_meta.city,
      'category', v_meta.category
    ) else null end,
    'maintenance_mode', coalesce(v_settings.maintenance_mode, false),
    'maintenance_message', coalesce(v_settings.maintenance_message, ''),
    'flags', v_flags,
    'announcements', v_announcements
  );
end;
$$;

revoke all on function public.app_access_context() from public, anon;
grant execute on function public.app_access_context() to authenticated;

create or replace function public.admin_has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admins a
    where a.user_id = auth.uid()
      and a.status = 'aktif'
      and (
        a.role = 'Super Admin'
        or p_permission = any(a.permissions)
      )
  );
$$;

revoke all on function public.admin_has_permission(text) from public, anon, authenticated;

create or replace function public.admin_strip_ppn(p jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case jsonb_typeof(p)
    when 'object' then (
      select coalesce(jsonb_object_agg(e.key, public.admin_strip_ppn(e.value)), '{}'::jsonb)
      from jsonb_each(p) e
      where e.key not in ('ppn_rate', 'ppnHistory', 'ppn_history', 'default_ppn_rate')
    )
    when 'array' then coalesce((
      select jsonb_agg(public.admin_strip_ppn(e.value))
      from jsonb_array_elements(p) e
    ), '[]'::jsonb)
    else p
  end;
$$;

revoke all on function public.admin_strip_ppn(jsonb) from public, anon, authenticated;

create or replace function public.admin_refresh_system_health()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_failed bigint := 0;
  v_updated integer;
begin
  select coalesce(sum(m.sync_failed_count), 0) into v_failed
  from public.tenant_admin_meta m;

  update public.system_health
  set status = 'sehat',
      metric_value = 'Endpoint merespons',
      detail = 'Endpoint admin merespons normal saat pemeriksaan.',
      recorded_at = now()
  where category = 'service' and name = 'API Nuvora';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    insert into public.system_health (category, name, status, metric_value, detail)
    values ('service', 'API Nuvora', 'sehat', 'Endpoint merespons', 'Endpoint admin merespons normal saat pemeriksaan.');
  end if;

  update public.system_health
  set status = 'sehat',
      metric_value = 'Query normal',
      detail = 'Koneksi database merespons normal saat pemeriksaan.',
      recorded_at = now()
  where category = 'service' and name = 'Database PostgreSQL';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    insert into public.system_health (category, name, status, metric_value, detail)
    values ('service', 'Database PostgreSQL', 'sehat', 'Query normal', 'Koneksi database merespons normal saat pemeriksaan.');
  end if;

  update public.system_health
  set status = case when v_failed > 0 then 'peringatan' else 'sehat' end,
      metric_value = case when v_failed > 0 then v_failed || ' antrean gagal' else '0 antrean gagal' end,
      detail = case when v_failed > 0
        then 'Ada ' || v_failed || ' antrean sinkron gagal di usaha tenant. Periksa daftar usaha di bawah.'
        else 'Tidak ada antrean sinkron gagal yang tercatat.' end,
      recorded_at = now()
  where category = 'service' and name = 'Sinkronisasi POS';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    insert into public.system_health (category, name, status, metric_value, detail)
    values ('service', 'Sinkronisasi POS', case when v_failed > 0 then 'peringatan' else 'sehat' end,
      case when v_failed > 0 then v_failed || ' antrean gagal' else '0 antrean gagal' end,
      case when v_failed > 0 then 'Ada ' || v_failed || ' antrean sinkron gagal di usaha tenant.'
        else 'Tidak ada antrean sinkron gagal yang tercatat.' end);
  end if;

  update public.system_health
  set status = 'peringatan',
      metric_value = 'Belum terverifikasi',
      detail = 'Status backup tidak dapat diperiksa dari aplikasi. Verifikasi di dashboard Supabase.',
      recorded_at = now()
  where category = 'backup' and name = 'Backup Harian';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    insert into public.system_health (category, name, status, metric_value, detail)
    values ('backup', 'Backup Harian', 'peringatan', 'Belum terverifikasi', 'Status backup tidak dapat diperiksa dari aplikasi. Verifikasi di dashboard Supabase.');
  end if;
end;
$$;

revoke all on function public.admin_refresh_system_health() from public, anon, authenticated;

create or replace function public.admin_console_read(p_resource text, p_params jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_params jsonb := coalesce(p_params, '{}'::jsonb);
  v_scope text := coalesce(p_params ->> 'scope', '');
  v_type text := coalesce(p_params ->> 'type', 'tenant');
  v_perm text;
  v_result jsonb;
  v_has_sistem boolean := false;
  v_has_flag boolean := false;
begin
  if not public.is_platform_admin_secure() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  if p_resource = 'overview' then
    v_perm := 'ringkasan';
  elsif p_resource = 'tenants' then
    v_perm := 'usaha';
  elsif p_resource = 'users' then
    v_perm := 'pengguna';
  elsif p_resource = 'billing' then
    v_perm := 'langganan';
  elsif p_resource = 'commissions' then
    v_perm := 'komisi';
  elsif p_resource = 'audit' then
    v_perm := 'audit';
  elsif p_resource = 'system' then
    if v_scope = 'health' then
      v_perm := 'sistem';
    elsif v_scope = 'flags' then
      v_perm := 'flag';
    else
      if not (public.admin_has_permission('sistem') or public.admin_has_permission('flag')) then
        raise exception 'AKSES_MODUL_DITOLAK' using errcode = '42501';
      end if;
    end if;
  elsif p_resource = 'admins' then
    v_perm := 'admin';
  elsif p_resource = 'notifications' then
    v_perm := null;
  elsif p_resource = 'settings' then
    v_perm := 'pengaturan';
  elsif p_resource = 'policy' then
    v_perm := null;
  elsif p_resource = 'reports' then
    if v_type = 'ppn' then
      raise exception 'RESOURCE_TIDAK_DIKENAL' using errcode = '22023';
    elsif v_type = 'tenant' then
      v_perm := 'usaha';
    elsif v_type in ('langganan', 'pendapatan') then
      v_perm := 'langganan';
    else
      v_perm := 'audit';
    end if;
  else
    raise exception 'RESOURCE_TIDAK_DIKENAL' using errcode = '22023';
  end if;

  if v_perm is not null and not public.admin_has_permission(v_perm) then
    raise exception 'AKSES_MODUL_DITOLAK' using errcode = '42501';
  end if;

  if p_resource = 'system' then
    v_has_sistem := public.admin_has_permission('sistem');
    v_has_flag := public.admin_has_permission('flag');
    if v_has_sistem then
      perform public.admin_refresh_system_health();
    end if;
  end if;

  v_result := public.admin_read(p_resource, v_params);

  if p_resource = 'system' then
    if not v_has_sistem then
      v_result := v_result - 'health' - 'syncTenants' - 'maintenance';
    end if;
    if not v_has_flag then
      v_result := v_result - 'flags' - 'announcements' - 'allTenants' - 'flagAudits';
    end if;
  end if;

  if p_resource = 'admins' then
    v_result := jsonb_set(
      v_result,
      '{admins}',
      coalesce(v_result -> 'admins', '[]'::jsonb) || coalesce(public.admin_list_admin_invites(), '[]'::jsonb)
    );
  end if;

  return public.admin_strip_ppn(v_result);
end;
$$;

create or replace function public.admin_console_write(p_resource text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data jsonb := coalesce(p_data, '{}'::jsonb);
  v_perm text;
  v_result jsonb;
  v_id uuid;
  v_tenant_id uuid;
  v_status text;
begin
  if not public.is_platform_admin_secure() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  if p_resource = 'tenants' then
    v_data := v_data - 'ppn_rate';
  elsif p_resource = 'admin-ops' then
    v_data := v_data - 'default_ppn_rate';
  end if;

  if p_resource = 'auth' then
    v_perm := 'admin';
  elsif p_resource = 'tenants' then
    v_perm := 'usaha';
  elsif p_resource = 'users' then
    v_perm := 'pengguna';
  elsif p_resource = 'billing' then
    v_perm := 'langganan';
  elsif p_resource = 'commissions' then
    v_perm := 'komisi';
  elsif p_resource = 'system' then
    if p_action in ('update_flag', 'create_announcement', 'update_announcement', 'delete_announcement') then
      v_perm := 'flag';
    elsif p_action in ('update_incident', 'toggle_maintenance') then
      v_perm := 'sistem';
    else
      raise exception 'AKSI_TIDAK_DIKENAL' using errcode = '22023';
    end if;
  elsif p_resource = 'admin-ops' then
    if p_action in ('invite_operator', 'update_admin') then
      v_perm := 'admin';
    elsif p_action = 'update_settings' then
      v_perm := 'pengaturan';
    elsif p_action in ('mark_notification_read', 'mark_all_read', 'update_notification_prefs') then
      v_perm := null;
    else
      raise exception 'AKSI_TIDAK_DIKENAL' using errcode = '22023';
    end if;
  else
    raise exception 'RESOURCE_TIDAK_DIKENAL' using errcode = '22023';
  end if;

  if v_perm is not null and not public.admin_has_permission(v_perm) then
    raise exception 'AKSES_MODUL_DITOLAK' using errcode = '42501';
  end if;

  v_result := public.admin_write(p_resource, p_action, v_data);

  if p_resource = 'users' and p_action = 'force_logout' then
    v_id := (v_data ->> 'id')::uuid;
    insert into public.tenant_user_admin (user_id, status, session_revoked_at)
    values (v_id, 'aktif', now())
    on conflict (user_id) do update
      set session_revoked_at = now(), updated_at = now();
  elsif p_resource = 'users' and p_action = 'update_user' then
    v_status := coalesce(nullif(v_data ->> 'status', ''), '');
    if v_status in ('suspended', 'banned') then
      update public.tenant_user_admin
      set session_revoked_at = now(), updated_at = now()
      where user_id = (v_data ->> 'id')::uuid;
    end if;
  elsif p_resource = 'tenants' and p_action = 'force_logout_sessions' then
    v_tenant_id := (v_data ->> 'tenant_id')::uuid;
    insert into public.tenant_user_admin (user_id, status, session_revoked_at)
    select p.user_id, 'aktif', now()
    from public.profiles p
    where p.tenant_id = v_tenant_id
    on conflict (user_id) do update
      set session_revoked_at = now(), updated_at = now();
  elsif p_resource = 'tenants' and p_action = 'update_tenant' then
    v_status := coalesce(nullif(v_data ->> 'status', ''), '');
    if v_status in ('suspended', 'expired') then
      v_tenant_id := (v_data ->> 'id')::uuid;
      insert into public.tenant_user_admin (user_id, status, session_revoked_at)
      select p.user_id, 'aktif', now()
      from public.profiles p
      where p.tenant_id = v_tenant_id
      on conflict (user_id) do update
        set session_revoked_at = now(), updated_at = now();
    end if;
  elsif p_resource = 'tenants' and p_action = 'bulk_status' then
    v_status := coalesce(nullif(v_data ->> 'status', ''), '');
    if v_status in ('suspended', 'expired') and jsonb_typeof(v_data -> 'ids') = 'array' then
      insert into public.tenant_user_admin (user_id, status, session_revoked_at)
      select p.user_id, 'aktif', now()
      from public.profiles p
      where p.tenant_id in (select value::uuid from jsonb_array_elements_text(v_data -> 'ids'))
      on conflict (user_id) do update
        set session_revoked_at = now(), updated_at = now();
    end if;
  end if;

  return public.admin_strip_ppn(v_result);
end;
$$;

revoke all on function public.admin_console_read(text, jsonb) from public, anon;
revoke all on function public.admin_console_write(text, text, jsonb) from public, anon;
grant execute on function public.admin_console_read(text, jsonb) to authenticated;
grant execute on function public.admin_console_write(text, text, jsonb) to authenticated;

revoke execute on function public.admin_read(text, jsonb) from authenticated;
revoke execute on function public.admin_write(text, text, jsonb) from authenticated;
revoke execute on function public.admin_list_admin_invites() from authenticated;
