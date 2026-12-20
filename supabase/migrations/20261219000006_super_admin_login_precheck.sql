-- Pemeriksaan awal login Super Admin tanpa menulis sesi/audit.
-- Dipakai UI untuk menentukan alur 2FA sebelum memanggil admin_login_context.

create or replace function public.admin_login_precheck()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_admin jsonb;
  v_mfa boolean;
  v_settings record;
  v_status text;
begin
  if v_uid is null then
    raise exception 'LOGIN-01' using errcode = '28000';
  end if;

  select public.admin_admin_json(v_uid) into v_admin;

  if v_admin is null then
    select jsonb_build_object(
      'id', i.id::text,
      'email', u.email,
      'name', i.name,
      'role', i.role,
      'permissions', to_jsonb(i.permissions),
      'status', i.status,
      'two_fa_enabled', false,
      'has_2fa_secret', false,
      'two_fa_hint', null,
      'failed_attempts', 0,
      'locked_until', null,
      'last_login_at', null,
      'invited_by', i.invited_by_name,
      'created_at', i.created_at,
      'is_invite', true
    )
    into v_admin
    from public.platform_admin_invites i
    join auth.users u on u.id = v_uid
    where lower(i.email) = lower(coalesce(u.email, ''))
      and i.status = 'terundang'
    order by i.created_at
    limit 1;

    if v_admin is null then
      raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
    end if;
  else
    select status into v_status from public.platform_admins where user_id = v_uid;
    if v_status = 'nonaktif' then
      raise exception 'AKUN_ADMIN_NONAKTIF' using errcode = '42501';
    end if;
  end if;

  select exists (
    select 1 from auth.mfa_factors f
    where f.user_id = v_uid and f.factor_type = 'totp' and f.status = 'verified'
  ) into v_mfa;

  select * into v_settings from public.platform_settings where id = 1;

  return jsonb_build_object(
    'admin', v_admin,
    'has_verified_totp', v_mfa,
    'require_2fa', coalesce(v_settings.require_2fa_for_admins, true)
  );
end;
$$;
revoke all on function public.admin_login_precheck() from public, anon;
grant execute on function public.admin_login_precheck() to authenticated;
