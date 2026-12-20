-- Mode pemeliharaan ikut memblokir akses data tenant di server (RLS dan RPC).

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

revoke all on function public.tenant_access_reason(uuid, uuid) from public, anon, authenticated;
