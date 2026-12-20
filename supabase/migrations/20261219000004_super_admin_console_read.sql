-- Fungsi baca konsol Super Admin. Semua akses data lewat security definer + cek platform admin + AAL2.

alter table public.platform_admins drop constraint if exists platform_admins_status_check;
alter table public.platform_admins
  add constraint platform_admins_status_check check (status in ('aktif', 'nonaktif', 'terundang'));

create or replace function public.admin_mask_email(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null or p = '' then ''
    when position('@' in p) > 1 then left(p, 2) || '***' || substring(p from position('@' in p))
    else '***'
  end
$$;

create or replace function public.admin_mask_phone(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null or length(p) < 6 then coalesce(p, '')
    else left(p, 4) || '****' || right(p, 2)
  end
$$;

create or replace function public.is_platform_admin_secure()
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
  )
  and (
    coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not coalesce((select s.require_2fa_for_admins from public.platform_settings s where s.id = 1), true)
  )
$$;
revoke all on function public.is_platform_admin_secure() from public, anon;
grant execute on function public.is_platform_admin_secure() to authenticated;

create or replace function public.admin_actor_info()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', coalesce(nullif(a.name, ''), split_part(u.email, '@', 1), 'Super Admin'),
    'email', coalesce(u.email, ''),
    'role', coalesce(a.role, 'Super Admin')
  )
  from public.platform_admins a
  join auth.users u on u.id = a.user_id
  where a.user_id = auth.uid()
$$;
revoke all on function public.admin_actor_info() from public, anon, authenticated;

create or replace function public.admin_audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_tenant_id uuid,
  p_tenant_name text,
  p_old text,
  p_new text,
  p_reason text,
  p_severity text default 'info',
  p_extra jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_actor jsonb := public.admin_actor_info();
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  insert into public.platform_audit_logs (actor_id, action, tenant_id, reason, details)
  values (
    v_uid,
    p_action,
    p_tenant_id,
    coalesce(nullif(btrim(p_reason), ''), 'Perubahan admin'),
    jsonb_build_object(
      'actor_name', coalesce(v_actor ->> 'name', 'Super Admin'),
      'actor_email', coalesce(v_actor ->> 'email', ''),
      'actor_role', coalesce(v_actor ->> 'role', 'Super Admin'),
      'target_type', coalesce(p_target_type, ''),
      'target_id', coalesce(p_target_id, ''),
      'tenant_name', coalesce(p_tenant_name, 'Platform Nuvora'),
      'old_value', coalesce(p_old, '-'),
      'new_value', coalesce(p_new, '-'),
      'severity', coalesce(p_severity, 'info')
    ) || coalesce(p_extra, '{}'::jsonb)
  );
end;
$$;
revoke all on function public.admin_audit(text, text, text, uuid, text, text, text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.admin_public_policy()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'max_login_attempts', s.max_login_attempts,
    'lockout_minutes', s.lockout_minutes,
    'session_timeout_minutes', s.session_timeout_minutes,
    'require_2fa_for_admins', s.require_2fa_for_admins,
    'require_reason_for_tenant_access', s.require_reason_for_tenant_access,
    'platform_name', s.platform_name,
    'maintenance_mode', s.maintenance_mode,
    'maintenance_message', s.maintenance_message
  )
  from public.platform_settings s
  where s.id = 1
$$;
revoke all on function public.admin_public_policy() from public, anon;
grant execute on function public.admin_public_policy() to anon, authenticated;

create or replace function public.admin_login_context(
  p_device text default 'Web Browser',
  p_ip text default '',
  p_location text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_admin record;
  v_session record;
  v_settings record;
  v_mfa boolean;
begin
  if v_uid is null then
    raise exception 'LOGIN-01' using errcode = '28000';
  end if;

  select pa.*, u.email
  into v_admin
  from public.platform_admins pa
  join auth.users u on u.id = pa.user_id
  where pa.user_id = v_uid;

  if not found then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  if v_admin.status = 'nonaktif' then
    raise exception 'AKUN_ADMIN_NONAKTIF' using errcode = '42501';
  end if;

  select * into v_settings from public.platform_settings where id = 1;

  update public.platform_admins
  set last_login_at = now(),
      status = case when status = 'terundang' then 'aktif' else status end,
      updated_at = now()
  where user_id = v_uid;

  insert into public.admin_sessions (
    admin_id, admin_email, admin_name, device, ip_masked, location,
    status, reason, is_current, created_at, expires_at
  )
  values (
    v_uid,
    coalesce(v_admin.email, ''),
    v_admin.name,
    coalesce(nullif(p_device, ''), 'Web Browser'),
    public.admin_mask_phone(nullif(p_ip, '')),
    coalesce(nullif(p_location, ''), 'Jakarta, Indonesia'),
    'aktif',
    'Login Super Admin terverifikasi',
    true,
    now(),
    now() + make_interval(mins => v_settings.session_timeout_minutes)
  )
  returning id, expires_at into v_session;

  select exists (
    select 1 from auth.mfa_factors f
    where f.user_id = v_uid and f.factor_type = 'totp' and f.status = 'verified'
  ) into v_mfa;

  perform public.admin_audit(
    'LOGIN_BERHASIL',
    'admin_session',
    v_session.id::text,
    null,
    'Platform Nuvora',
    '-',
    'Sesi aktif ' || coalesce(public.admin_mask_phone(nullif(p_ip, '')), ''),
    'Autentikasi berhasil',
    'info'
  );

  return jsonb_build_object(
    'admin', jsonb_build_object(
      'id', v_admin.user_id::text,
      'email', v_admin.email,
      'name', v_admin.name,
      'role', v_admin.role,
      'permissions', to_jsonb(v_admin.permissions),
      'status', case when v_admin.status = 'terundang' then 'aktif' else v_admin.status end,
      'two_fa_enabled', v_mfa,
      'has_2fa_secret', v_mfa,
      'two_fa_hint', null,
      'failed_attempts', 0,
      'locked_until', null,
      'last_login_at', now(),
      'invited_by', v_admin.invited_by,
      'created_at', v_admin.created_at
    ),
    'session', jsonb_build_object(
      'id', v_session.id,
      'admin_id', v_uid::text,
      'admin_email', coalesce(v_admin.email, ''),
      'admin_name', v_admin.name,
      'device', coalesce(nullif(p_device, ''), 'Web Browser'),
      'ip_masked', coalesce(public.admin_mask_phone(nullif(p_ip, '')), ''),
      'location', coalesce(nullif(p_location, ''), 'Jakarta, Indonesia'),
      'status', 'aktif',
      'reason', 'Login Super Admin terverifikasi',
      'is_current', true,
      'created_at', now(),
      'expires_at', v_session.expires_at
    ),
    'timeout_minutes', v_settings.session_timeout_minutes,
    'requires_2fa_setup', v_settings.require_2fa_for_admins and not v_mfa,
    'requires_2fa_verify', v_mfa
  );
end;
$$;
revoke all on function public.admin_login_context(text, text, text) from public, anon;
grant execute on function public.admin_login_context(text, text, text) to authenticated;

create or replace function public.admin_logout(p_session_id bigint, p_expired boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  update public.admin_sessions
  set status = case when p_expired then 'kedaluwarsa' else 'logout' end,
      is_current = false,
      reason = case when p_expired then 'Sesi berakhir otomatis (timeout)' else 'Logout manual oleh admin' end
  where id = p_session_id;

  v_actor := public.admin_actor_info();
  perform public.admin_audit(
    case when p_expired then 'SESI_BERAKHIR' else 'LOGOUT' end,
    'admin_session',
    coalesce(p_session_id::text, '-'),
    null,
    'Platform Nuvora',
    'aktif',
    case when p_expired then 'kedaluwarsa' else 'logout' end,
    case when p_expired then 'Batas waktu sesi tercapai' else 'Logout pengguna' end,
    'info'
  );
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.admin_logout(bigint, boolean) from public, anon;
grant execute on function public.admin_logout(bigint, boolean) to authenticated;

create or replace function public.admin_force_logout_others(p_current_session_id bigint default 0)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_platform_admin_secure() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  update public.admin_sessions
  set status = 'dipaksa_logout',
      is_current = false,
      reason = 'Dipaksa logout oleh Super Admin'
  where status = 'aktif' and id <> coalesce(p_current_session_id, 0);
  get diagnostics v_count = row_count;

  perform public.admin_audit(
    'PAKSA_LOGOUT_SESI_ADMIN',
    'admin_session',
    coalesce(auth.uid()::text, 'semua'),
    null,
    'Platform Nuvora',
    v_count || ' sesi aktif lain',
    '0 sesi aktif lain',
    'Keamanan sesi admin',
    'warning'
  );
  return jsonb_build_object('ok', true, 'revoked_count', v_count);
end;
$$;
revoke all on function public.admin_force_logout_others(bigint) from public, anon;
grant execute on function public.admin_force_logout_others(bigint) to authenticated;

create or replace view public.admin_tenant_view as
select
  t.id,
  coalesce(m.code, 'NV-' || upper(substr(replace(t.id::text, '-', ''), 1, 8))) as code,
  t.name,
  coalesce(s.outlet_name, '') as outlet_name,
  coalesce(
    nullif(m.owner_name, ''),
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    split_part(coalesce(u.email, ''), '@', 1),
    ''
  ) as owner_name,
  public.admin_mask_email(u.email) as owner_email_masked,
  public.admin_mask_phone(coalesce(nullif(m.owner_phone, ''), coalesce(s.phone, ''))) as owner_phone_masked,
  coalesce(m.city, '') as city,
  coalesce(m.category, 'Umum') as category,
  coalesce(m.status, 'aktif') as status,
  coalesce(m.plan, 'Gratis') as plan,
  coalesce(s.tax_rate, 0) as ppn_rate,
  coalesce(us.user_count, 0) as user_count,
  coalesce(tx.transaction_count, 0) as transaction_count,
  coalesce(tx.daily_tx, 0) as daily_tx,
  coalesce(tx.revenue, 0) as revenue,
  coalesce(sub.status, 'aktif') as subscription_status,
  coalesce(sub.start_date, t.created_at) as subscription_start,
  coalesce(sub.end_date, t.created_at + interval '3650 days') as subscription_end,
  coalesce(tx.last_active_at, t.created_at) as last_active_at,
  coalesce(m.sync_failed_count, 0) as sync_failed_count,
  coalesce(m.app_version, '1.0.0') as app_version,
  t.created_at as joined_at
from public.tenants t
left join public.tenant_admin_meta m on m.tenant_id = t.id
left join public.settings s on s.tenant_id = t.id
left join lateral (
  select au.email, au.raw_user_meta_data
  from public.profiles p
  join auth.users au on au.id = p.user_id
  where p.tenant_id = t.id and p.role = 'owner'
  order by p.created_at
  limit 1
) u on true
left join lateral (
  select count(*)::int as user_count
  from public.profiles p
  where p.tenant_id = t.id
) us on true
left join lateral (
  select
    count(*)::int as transaction_count,
    floor(count(*) filter (where tr.created_at >= now() - interval '30 days') / 30.0)::int as daily_tx,
    coalesce(sum(tr.total), 0)::numeric as revenue,
    max(tr.created_at) as last_active_at
  from public.transactions tr
  where tr.tenant_id = t.id
) tx on true
left join lateral (
  select sb.status, sb.start_date, sb.end_date
  from public.subscriptions sb
  where sb.tenant_id = t.id
  order by sb.end_date desc
  limit 1
) sub on true;

revoke all on public.admin_tenant_view from public, anon, authenticated;

create or replace function public.admin_user_json(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', u.id::text,
    'tenant_id', p.tenant_id::text,
    'tenant_name', t.name,
    'name', coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1)),
    'email_masked', public.admin_mask_email(u.email),
    'phone_masked', public.admin_mask_phone(coalesce(u.phone, '')),
    'role', case when p.role = 'owner' then 'Pemilik' else 'Karyawan' end,
    'status', coalesce(a.status, 'aktif'),
    'two_fa_enabled', exists (
      select 1 from auth.mfa_factors f
      where f.user_id = u.id and f.factor_type = 'totp' and f.status = 'verified'
    ),
    'device', coalesce(a.device, 'Web Browser'),
    'last_login_at', coalesce(a.last_login_at, u.last_sign_in_at),
    'login_history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'at', h.at, 'device', h.device, 'ip', h.ip, 'status', h.status
      ) order by h.at desc)
      from public.tenant_user_login_history h
      where h.user_id = u.id
    ), '[]'::jsonb),
    'admin_notes', coalesce(a.admin_notes, ''),
    'created_at', p.created_at
  )
  from auth.users u
  join public.profiles p on p.user_id = u.id
  join public.tenants t on t.id = p.tenant_id
  left join public.tenant_user_admin a on a.user_id = u.id
  where u.id = p_user_id
$$;
revoke all on function public.admin_user_json(uuid) from public, anon, authenticated;

create or replace function public.admin_admin_json(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', a.user_id::text,
    'email', coalesce(u.email, ''),
    'name', a.name,
    'role', a.role,
    'permissions', to_jsonb(a.permissions),
    'status', a.status,
    'two_fa_enabled', exists (
      select 1 from auth.mfa_factors f
      where f.user_id = a.user_id and f.factor_type = 'totp' and f.status = 'verified'
    ),
    'has_2fa_secret', exists (
      select 1 from auth.mfa_factors f
      where f.user_id = a.user_id and f.factor_type = 'totp' and f.status = 'verified'
    ),
    'two_fa_hint', null,
    'failed_attempts', 0,
    'locked_until', null,
    'last_login_at', a.last_login_at,
    'invited_by', a.invited_by,
    'created_at', a.created_at
  )
  from public.platform_admins a
  join auth.users u on u.id = a.user_id
  where a.user_id = p_user_id
$$;
revoke all on function public.admin_admin_json(uuid) from public, anon, authenticated;

create or replace function public.admin_audit_items(
  p_search text default '',
  p_actor text default '',
  p_action text default '',
  p_tenant text default '',
  p_start text default '',
  p_end text default '',
  p_limit integer default 500
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  select coalesce(jsonb_agg(item order by created_at desc, id desc), '[]'::jsonb)
  into v_result
  from (
    select
      l.id,
      l.created_at,
      jsonb_build_object(
        'id', l.id,
        'actor_name', coalesce(l.details ->> 'actor_name', nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(u.email, ''), '@', 1), 'Sistem'),
        'actor_email', coalesce(l.details ->> 'actor_email', u.email, ''),
        'actor_role', coalesce(l.details ->> 'actor_role', 'Super Admin'),
        'action_type', l.action,
        'target_type', coalesce(l.details ->> 'target_type', ''),
        'target_id', coalesce(l.details ->> 'target_id', ''),
        'tenant_name', coalesce(nullif(l.details ->> 'tenant_name', ''), t.name, 'Platform Nuvora'),
        'old_value', coalesce(l.details ->> 'old_value', '-'),
        'new_value', coalesce(l.details ->> 'new_value', '-'),
        'reason', l.reason,
        'severity', coalesce(l.details ->> 'severity', 'info'),
        'created_at', l.created_at
      ) as item
    from public.platform_audit_logs l
    left join auth.users u on u.id = l.actor_id
    left join public.tenants t on t.id = l.tenant_id
    where (coalesce(p_search, '') = '' or (
      coalesce(l.action, '') ilike '%' || p_search || '%'
      or coalesce(l.reason, '') ilike '%' || p_search || '%'
      or coalesce(l.details ->> 'tenant_name', '') ilike '%' || p_search || '%'
      or coalesce(l.details ->> 'actor_name', '') ilike '%' || p_search || '%'
      or coalesce(l.details ->> 'new_value', '') ilike '%' || p_search || '%'
    ))
    and (coalesce(p_actor, '') = '' or p_actor = 'semua' or coalesce(l.details ->> 'actor_name', u.email, '') = p_actor)
    and (coalesce(p_action, '') = '' or p_action = 'semua' or l.action = p_action)
    and (coalesce(p_tenant, '') = '' or p_tenant = 'semua' or coalesce(nullif(l.details ->> 'tenant_name', ''), t.name, 'Platform Nuvora') = p_tenant)
    and (coalesce(p_start, '') = '' or l.created_at >= (p_start || 'T00:00:00')::timestamptz)
    and (coalesce(p_end, '') = '' or l.created_at <= (p_end || 'T23:59:59.999')::timestamptz)
    order by l.created_at desc, l.id desc
    limit greatest(1, least(coalesce(p_limit, 500), 500))
  ) rows;

  return coalesce(v_result, '[]'::jsonb);
end;
$$;
revoke all on function public.admin_audit_items(text, text, text, text, text, text, integer) from public, anon, authenticated;

create or replace function public.admin_read(p_resource text, p_params jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_search text := coalesce(p_params ->> 'search', '');
  v_status text := coalesce(p_params ->> 'status', '');
  v_plan text := coalesce(p_params ->> 'plan', '');
  v_sort text := coalesce(p_params ->> 'sort', 'joined_at');
  v_dir text := case when lower(coalesce(p_params ->> 'dir', 'desc')) = 'asc' then 'asc' else 'desc' end;
  v_page integer := greatest(1, coalesce((p_params ->> 'page')::int, 1));
  v_limit integer := greatest(1, least(coalesce((p_params ->> 'limit')::int, 10), 1000));
  v_offset integer;
  v_total bigint;
  v_data jsonb;
  v_where text;
  v_result jsonb;
  v_range text := coalesce(p_params ->> 'range', '30d');
  v_start text := coalesce(p_params ->> 'start', '');
  v_end text := coalesce(p_params ->> 'end', '');
  v_days integer := 30;
  v_metrics jsonb;
  v_tenants jsonb;
  v_subs jsonb;
  v_audits jsonb;
  v_health jsonb;
  v_totals jsonb;
  v_status_dist jsonb;
begin
  if not public.is_platform_admin_secure() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  if v_status in ('semua', 'all') then v_status := ''; end if;
  if v_plan in ('semua', 'all') then v_plan := ''; end if;
  if p_params ? 'id' and coalesce(p_params ->> 'id', '') <> '' then
    v_id := (p_params ->> 'id')::uuid;
  end if;

  if p_resource = 'tenants' then
    if v_id is not null then
      select to_jsonb(v) into v_result from public.admin_tenant_view v where v.id = v_id;
      if v_result is null then
        raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      return jsonb_build_object(
        'tenant', v_result,
        'users', coalesce((
          select jsonb_agg(public.admin_user_json(p.user_id) order by p.role, p.created_at)
          from public.profiles p where p.tenant_id = v_id
        ), '[]'::jsonb),
        'subscriptions', coalesce((
          select jsonb_agg(to_jsonb(s) order by s.end_date desc)
          from public.subscriptions s where s.tenant_id = v_id
        ), '[]'::jsonb),
        'payments', coalesce((
          select jsonb_agg(to_jsonb(p) order by p.paid_at desc)
          from public.payments p where p.tenant_id = v_id
        ), '[]'::jsonb),
        'ppnHistory', coalesce((
          select jsonb_agg(to_jsonb(h) order by h.created_at desc)
          from public.ppn_history h where h.tenant_id = v_id
        ), '[]'::jsonb),
        'notes', coalesce((
          select jsonb_agg(to_jsonb(n) order by n.created_at desc)
          from public.tenant_notes n where n.tenant_id = v_id
        ), '[]'::jsonb),
        'audits', public.admin_audit_items('', '', '', v_result ->> 'name', '', '', 50)
      );
    end if;

    if v_sort not in ('name','outlet_name','status','plan','ppn_rate','joined_at','last_active_at','user_count','transaction_count','revenue') then
      v_sort := 'joined_at';
    end if;
    v_where := 'true';
    if v_search <> '' then
      v_where := v_where || format(' and (name ilike %L or outlet_name ilike %L or owner_name ilike %L or city ilike %L or code ilike %L)', '%' || v_search || '%', '%' || v_search || '%', '%' || v_search || '%', '%' || v_search || '%', '%' || v_search || '%');
    end if;
    if v_status <> '' then v_where := v_where || format(' and status = %L', v_status); end if;
    if v_plan <> '' then v_where := v_where || format(' and plan = %L', v_plan); end if;
    if coalesce(p_params ->> 'ppn_rate', '') <> '' and p_params ->> 'ppn_rate' <> 'semua' then
      v_where := v_where || format(' and ppn_rate = %s', (p_params ->> 'ppn_rate')::numeric);
    end if;

    execute format('select count(*) from public.admin_tenant_view where %s', v_where) into v_total;
    if coalesce((p_params ->> 'all')::boolean, false) then
      v_limit := 1000; v_offset := 0;
    else
      v_offset := (v_page - 1) * v_limit;
    end if;
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (select * from public.admin_tenant_view where %s order by %I %s limit %s offset %s) x',
      v_where, v_sort, v_dir, v_limit, v_offset
    ) into v_data;

    return jsonb_build_object(
      'data', v_data,
      'total', v_total,
      'page', case when coalesce((p_params ->> 'all')::boolean, false) then 1 else v_page end,
      'limit', case when coalesce((p_params ->> 'all')::boolean, false) then v_total else v_limit end,
      'totalPages', greatest(1, ceil(v_total::numeric / greatest(v_limit, 1))::int)
    );
  end if;

  if p_resource = 'users' then
    return coalesce((
      select jsonb_agg(public.admin_user_json(p.user_id) order by coalesce(a.last_login_at, u.last_sign_in_at) desc nulls last)
      from public.profiles p
      join auth.users u on u.id = p.user_id
      join public.tenants t on t.id = p.tenant_id
      left join public.tenant_user_admin a on a.user_id = p.user_id
      where (v_search = '' or (
        coalesce(u.raw_user_meta_data ->> 'full_name', '') ilike '%' || v_search || '%'
        or coalesce(u.email, '') ilike '%' || v_search || '%'
        or t.name ilike '%' || v_search || '%'
      ))
      and (coalesce(p_params ->> 'role', '') in ('', 'semua') or (
        case when p.role = 'owner' then 'Pemilik' else 'Karyawan' end = p_params ->> 'role'
      ))
      and (v_status = '' or coalesce(a.status, 'aktif') = v_status)
      and (coalesce(p_params ->> 'tenant_id', '') = '' or p.tenant_id::text = p_params ->> 'tenant_id')
    ), '[]'::jsonb);
  end if;

  if p_resource = 'billing' then
    if coalesce(p_params ->> 'resource', '') = 'ppn' then
      return jsonb_build_object(
        'tenants', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', v.id::text, 'code', v.code, 'name', v.name, 'outlet_name', v.outlet_name,
            'owner_name', v.owner_name, 'plan', v.plan, 'ppn_rate', v.ppn_rate, 'status', v.status
          ) order by v.name)
          from public.admin_tenant_view v
        ), '[]'::jsonb),
        'history', coalesce((
          select jsonb_agg(to_jsonb(h) order by h.created_at desc)
          from (select * from public.ppn_history order by created_at desc limit 100) h
        ), '[]'::jsonb)
      );
    end if;
    return jsonb_build_object(
      'subscriptions', coalesce((select jsonb_agg(to_jsonb(s) order by s.end_date asc) from public.subscriptions s), '[]'::jsonb),
      'payments', coalesce((select jsonb_agg(to_jsonb(p) order by p.paid_at desc) from public.payments p), '[]'::jsonb),
      'ppnHistory', coalesce((select jsonb_agg(to_jsonb(h) order by h.created_at desc) from (select * from public.ppn_history order by created_at desc limit 50) h), '[]'::jsonb)
    );
  end if;

  if p_resource = 'commissions' then
    return jsonb_build_object(
      'config', (select to_jsonb(c) from public.commission_configs c order by c.id limit 1),
      'reports', coalesce((select jsonb_agg(to_jsonb(r) order by r.period desc, r.created_at desc) from public.commission_reports r), '[]'::jsonb)
    );
  end if;

  if p_resource = 'audit' then
    return jsonb_build_object(
      'data', public.admin_audit_items(
        coalesce(p_params ->> 'search', ''),
        coalesce(p_params ->> 'actor', ''),
        coalesce(p_params ->> 'action_type', ''),
        coalesce(p_params ->> 'tenant', ''),
        coalesce(p_params ->> 'start', ''),
        coalesce(p_params ->> 'end', ''),
        500
      ),
      'facets', jsonb_build_object(
        'actors', coalesce((select jsonb_agg(distinct coalesce(nullif(details ->> 'actor_name', ''), 'Sistem')) from public.platform_audit_logs where coalesce(details ->> 'actor_name', '') <> ''), '[]'::jsonb),
        'actionTypes', coalesce((select jsonb_agg(distinct action) from public.platform_audit_logs), '[]'::jsonb),
        'tenants', coalesce((select jsonb_agg(distinct coalesce(nullif(details ->> 'tenant_name', ''), 'Platform Nuvora')) from public.platform_audit_logs), '[]'::jsonb)
      )
    );
  end if;

  if p_resource = 'system' then
    return jsonb_build_object(
      'health', coalesce((select jsonb_agg(to_jsonb(h) order by h.recorded_at desc) from public.system_health h), '[]'::jsonb),
      'syncTenants', coalesce((select jsonb_agg(jsonb_build_object(
        'id', v.id::text, 'name', v.name, 'sync_failed_count', v.sync_failed_count,
        'app_version', v.app_version, 'last_active_at', v.last_active_at, 'status', v.status
      )) from public.admin_tenant_view v where v.sync_failed_count > 0), '[]'::jsonb),
      'allTenants', coalesce((select jsonb_agg(jsonb_build_object('id', v.id::text, 'name', v.name) order by v.name) from public.admin_tenant_view v), '[]'::jsonb),
      'flags', coalesce((select jsonb_agg(to_jsonb(f) order by f.id) from public.feature_flags f), '[]'::jsonb),
      'announcements', coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from public.announcements a), '[]'::jsonb),
      'maintenance', (select jsonb_build_object('id', s.id, 'maintenance_mode', s.maintenance_mode, 'maintenance_message', s.maintenance_message) from public.platform_settings s where s.id = 1),
      'flagAudits', public.admin_audit_items('', '', '', '', '', '', 20)
    );
  end if;

  if p_resource = 'admins' then
    return jsonb_build_object(
      'admins', coalesce((select jsonb_agg(public.admin_admin_json(a.user_id) order by a.created_at) from public.platform_admins a), '[]'::jsonb),
      'sessions', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at desc) from (select * from public.admin_sessions order by created_at desc limit 40) s), '[]'::jsonb),
      'activities', public.admin_audit_items('', '', '', '', '', '', 20)
    );
  end if;

  if p_resource = 'notifications' then
    return jsonb_build_object(
      'notifications', coalesce((select jsonb_agg(to_jsonb(n) order by n.created_at desc) from (select * from public.notifications order by created_at desc limit 100) n), '[]'::jsonb),
      'unreadCount', (select count(*) from public.notifications where not is_read),
      'preferences', coalesce((select notification_prefs from public.platform_settings where id = 1), '{}'::jsonb)
    );
  end if;

  if p_resource = 'settings' then
    return (select to_jsonb(s) from public.platform_settings s where s.id = 1);
  end if;

  if p_resource = 'policy' then
    return public.admin_public_policy();
  end if;

  if p_resource = 'reports' then
    if coalesce(p_params ->> 'type', 'tenant') = 'tenant' then
      return jsonb_build_object('rows', coalesce((
        select jsonb_agg(to_jsonb(v) order by v.revenue desc)
        from public.admin_tenant_view v
        where (coalesce(p_params ->> 'tenant', '') in ('', 'semua') or v.name = p_params ->> 'tenant')
          and (v_start = '' or v.joined_at >= (v_start || 'T00:00:00')::timestamptz)
          and (v_end = '' or v.joined_at <= (v_end || 'T23:59:59.999')::timestamptz)
      ), '[]'::jsonb));
    elsif coalesce(p_params ->> 'type', '') = 'langganan' then
      return jsonb_build_object('rows', coalesce((
        select jsonb_agg(to_jsonb(s) order by s.end_date asc)
        from public.subscriptions s
        where (coalesce(p_params ->> 'tenant', '') in ('', 'semua') or s.tenant_name = p_params ->> 'tenant')
      ), '[]'::jsonb));
    elsif coalesce(p_params ->> 'type', '') = 'pendapatan' then
      return jsonb_build_object('rows', coalesce((
        select jsonb_agg(to_jsonb(p) order by p.paid_at desc)
        from public.payments p
        where (coalesce(p_params ->> 'tenant', '') in ('', 'semua') or p.tenant_name = p_params ->> 'tenant')
          and (v_start = '' or p.paid_at >= (v_start || 'T00:00:00')::timestamptz)
          and (v_end = '' or p.paid_at <= (v_end || 'T23:59:59.999')::timestamptz)
      ), '[]'::jsonb));
    elsif coalesce(p_params ->> 'type', '') = 'ppn' then
      return jsonb_build_object('rows', coalesce((
        select jsonb_agg(to_jsonb(h) order by h.created_at desc)
        from public.ppn_history h
        where (coalesce(p_params ->> 'tenant', '') in ('', 'semua') or h.tenant_name = p_params ->> 'tenant')
          and (v_start = '' or h.created_at >= (v_start || 'T00:00:00')::timestamptz)
          and (v_end = '' or h.created_at <= (v_end || 'T23:59:59.999')::timestamptz)
      ), '[]'::jsonb));
    else
      return jsonb_build_object('rows', public.admin_audit_items('', '', '', coalesce(p_params ->> 'tenant', ''), v_start, v_end, 200));
    end if;
  end if;

  if p_resource = 'overview' then
    if v_range = '7d' then v_days := 7;
    elsif v_range = '90d' then v_days := 90;
    else v_days := 30;
    end if;

    select coalesce(jsonb_agg(to_jsonb(m) order by m.metric_date), '[]'::jsonb)
    into v_metrics
    from public.daily_metrics m
    where (v_range = 'custom' and v_start <> '' and v_end <> '' and m.metric_date between v_start::date and v_end::date)
       or (not (v_range = 'custom') and m.metric_date >= current_date - (v_days - 1));

    select coalesce(jsonb_agg(to_jsonb(v)), '[]'::jsonb) into v_tenants from public.admin_tenant_view v;
    select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) into v_subs from public.subscriptions s;
    select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb) into v_health from public.system_health h;

    select jsonb_build_object(
      'totalTenants', (select count(*) from public.admin_tenant_view),
      'active7d', (select count(*) from public.admin_tenant_view where status = 'aktif' and last_active_at >= now() - interval '7 days'),
      'active30d', (select count(*) from public.admin_tenant_view where status in ('aktif', 'trial') and last_active_at >= now() - interval '30 days'),
      'newTenants', (select count(*) from public.admin_tenant_view where joined_at >= now() - interval '30 days'),
      'totalUsers', (select coalesce(sum(user_count), 0) from public.admin_tenant_view),
      'txPerDay', coalesce((select round(avg((m ->> 'daily_transactions')::numeric)) from jsonb_array_elements(v_metrics) m), (select coalesce(sum(daily_tx), 0) from public.admin_tenant_view), 0),
      'aggregateRevenue', coalesce((select sum((m ->> 'aggregate_revenue')::numeric) from jsonb_array_elements(v_metrics) m), (select coalesce(sum(revenue), 0) from public.admin_tenant_view), 0),
      'platformRevenue', coalesce((select sum((m ->> 'platform_revenue')::numeric) from jsonb_array_elements(v_metrics) m), 0),
      'dueInvoices', (select count(*) from public.subscriptions s where s.billing_status = 'jatuh_tempo' or s.status in ('grace_period', 'expired'))
    ) into v_totals;

    select jsonb_build_array(
      jsonb_build_object('label', 'Aktif', 'value', (select count(*) from public.admin_tenant_view where status = 'aktif'), 'color', '#059669'),
      jsonb_build_object('label', 'Trial', 'value', (select count(*) from public.admin_tenant_view where status = 'trial'), 'color', '#0047FF'),
      jsonb_build_object('label', 'Expired', 'value', (select count(*) from public.admin_tenant_view where status = 'expired'), 'color', '#D97706'),
      jsonb_build_object('label', 'Suspended', 'value', (select count(*) from public.admin_tenant_view where status = 'suspended'), 'color', '#E11D48')
    ) into v_status_dist;

    return jsonb_build_object(
      'kpis', v_totals,
      'metrics', v_metrics,
      'statusDistribution', v_status_dist,
      'recentTenants', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from public.admin_tenant_view order by joined_at desc limit 6) x), '[]'::jsonb),
      'recentAudits', public.admin_audit_items('', '', '', '', '', '', 8),
      'alerts', coalesce((
        select jsonb_agg(a) from (
          (select jsonb_build_object(
            'id', 'bill-' || s.id, 'type', 'tagihan',
            'severity', case when s.status = 'expired' then 'critical' else 'warning' end,
            'title', 'Tagihan ' || case when s.status = 'expired' then 'habis' else 'jatuh tempo' end || ': ' || s.tenant_name,
            'detail', 'Paket ' || s.plan || ' · Rp ' || to_char(s.amount_due, 'FM999G999G999G999'),
            'route', '/langganan'
          ) as a
          from public.subscriptions s
          where s.status in ('grace_period', 'expired') or s.billing_status = 'jatuh_tempo'
          limit 4)
          union all
          (select jsonb_build_object(
            'id', 'inc-' || h.id, 'type', 'error_sistem',
            'severity', case when h.status = 'gangguan' then 'critical' else 'warning' end,
            'title', h.name, 'detail', h.detail, 'route', '/kesehatan-sistem'
          ) as a
          from public.system_health h
          where h.category in ('incident', 'backup') and h.status in ('gangguan', 'peringatan', 'investigasi')
          limit 3)
        ) alerts
      ), '[]'::jsonb),
      'systemSummary', jsonb_build_object(
        'services', coalesce((select jsonb_agg(to_jsonb(h)) from public.system_health h where h.category in ('service', 'backup')), '[]'::jsonb),
        'openIncidentsCount', (select count(*) from public.system_health h where h.category = 'incident' and h.status <> 'terselesaikan'),
        'failedBackupsCount', (select count(*) from public.system_health h where h.category = 'backup' and h.status <> 'sehat'),
        'unreadNotifsCount', (select count(*) from public.notifications where not is_read)
      )
    );
  end if;

  raise exception 'RESOURCE_TIDAK_DIKENAL' using errcode = '22023';
end;
$$;
revoke all on function public.admin_read(text, jsonb) from public, anon;
grant execute on function public.admin_read(text, jsonb) to authenticated;
