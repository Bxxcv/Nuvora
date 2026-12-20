-- Perbaiki app_access_context agar sesuai skema profiles/settings/tenants yang sebenarnya.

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
  v_user record;
  v_tenant record;
  v_has_tenant boolean := false;
  v_meta record;
  v_has_meta boolean := false;
  v_reason text;
  v_settings record;
  v_flags jsonb := '{}'::jsonb;
  v_announcements jsonb := '[]'::jsonb;
  v_plan text := 'Gratis';
  v_tenant_id uuid;
  v_tenant_name text;
  v_owner_name text;
  v_outlet_name text;
  v_phone text;
begin
  if v_uid is null then
    return jsonb_build_object('authenticated', false);
  end if;

  select p.user_id, p.tenant_id, p.role
  into v_profile
  from public.profiles p
  where p.user_id = v_uid
  limit 1;
  v_has_profile := found;

  select u.email,
         coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)) as full_name
  into v_user
  from auth.users u
  where u.id = v_uid;

  if v_has_profile then
    v_tenant_id := v_profile.tenant_id;

    select t.name, s.outlet_name, s.phone
    into v_tenant
    from public.tenants t
    left join public.settings s on s.tenant_id = t.id
    where t.id = v_tenant_id;
    v_has_tenant := found;

    select m.tenant_id, m.code, m.status, m.plan, m.owner_name, m.owner_phone, m.city, m.category
    into v_meta
    from public.tenant_admin_meta m
    where m.tenant_id = v_tenant_id;
    v_has_meta := found;
  end if;

  v_plan := coalesce(v_meta.plan, 'Gratis');
  v_tenant_name := coalesce(nullif(v_tenant.outlet_name, ''), v_tenant.name, null);
  v_owner_name := coalesce(nullif(v_meta.owner_name, ''), v_user.full_name, null);
  v_outlet_name := v_tenant_name;
  v_phone := coalesce(nullif(v_tenant.phone, ''), nullif(v_meta.owner_phone, ''), null);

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
      'full_name', v_user.full_name,
      'email', coalesce(v_user.email, ''),
      'outlet_name', v_outlet_name,
      'phone', coalesce(v_phone, '')
    ) else null end,
    'tenant', case when v_has_profile then jsonb_build_object(
      'name', v_tenant.name,
      'outlet_name', coalesce(v_outlet_name, ''),
      'code', v_meta.code,
      'status', coalesce(v_meta.status, 'aktif'),
      'plan', v_plan,
      'owner_name', coalesce(v_owner_name, ''),
      'owner_phone', coalesce(v_meta.owner_phone, ''),
      'city', coalesce(v_meta.city, ''),
      'category', coalesce(v_meta.category, '')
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
