-- Izin karyawan baru (docs/specs/02-role-pin.md): bawaan mati, diperiksa server.
-- void_access, discount_access, purchase_access, debt_access mengikuti pola kasir_access.

alter table public.profiles
  add column if not exists void_access boolean not null default false,
  add column if not exists discount_access boolean not null default false,
  add column if not exists purchase_access boolean not null default false,
  add column if not exists debt_access boolean not null default false;

create or replace function public.current_user_has_void_access()
returns boolean language sql stable security definer set search_path = ''
as $$
  select (coalesce(public.current_user_role(), '') = 'owner'
    or coalesce((select p.void_access from public.profiles p where p.user_id = auth.uid() limit 1), false));
$$;
revoke all on function public.current_user_has_void_access() from public, anon;
grant execute on function public.current_user_has_void_access() to authenticated;

create or replace function public.current_user_has_discount_access()
returns boolean language sql stable security definer set search_path = ''
as $$
  select (coalesce(public.current_user_role(), '') = 'owner'
    or coalesce((select p.discount_access from public.profiles p where p.user_id = auth.uid() limit 1), false));
$$;
revoke all on function public.current_user_has_discount_access() from public, anon;
grant execute on function public.current_user_has_discount_access() to authenticated;

create or replace function public.current_user_has_purchase_access()
returns boolean language sql stable security definer set search_path = ''
as $$
  select (coalesce(public.current_user_role(), '') = 'owner'
    or coalesce((select p.purchase_access from public.profiles p where p.user_id = auth.uid() limit 1), false));
$$;
revoke all on function public.current_user_has_purchase_access() from public, anon;
grant execute on function public.current_user_has_purchase_access() to authenticated;

create or replace function public.current_user_has_debt_access()
returns boolean language sql stable security definer set search_path = ''
as $$
  select (coalesce(public.current_user_role(), '') = 'owner'
    or coalesce((select p.debt_access from public.profiles p where p.user_id = auth.uid() limit 1), false));
$$;
revoke all on function public.current_user_has_debt_access() from public, anon;
grant execute on function public.current_user_has_debt_access() to authenticated;

create or replace function public.panel_employee_set_access(
  p_user_id uuid,
  p_kasir_access boolean default null,
  p_void_access boolean default null,
  p_discount_access boolean default null,
  p_purchase_access boolean default null,
  p_debt_access boolean default null
)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_profile public.profiles%rowtype;
begin
  if p_user_id is null then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  select * into v_profile
  from public.profiles p
  where p.user_id = p_user_id and p.tenant_id = v_tenant and p.role = 'employee'
  for update;
  if not found then
    raise exception 'KARYAWAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  update public.profiles set
      kasir_access = coalesce(p_kasir_access, kasir_access),
      void_access = coalesce(p_void_access, void_access),
      discount_access = coalesce(p_discount_access, discount_access),
      purchase_access = coalesce(p_purchase_access, purchase_access),
      debt_access = coalesce(p_debt_access, debt_access)
  where user_id = p_user_id and tenant_id = v_tenant
  returning * into v_profile;

  return jsonb_build_object(
    'id', v_profile.user_id, 'tenant_id', v_profile.tenant_id,
    'nama', coalesce(nullif(v_profile.full_name, ''), nullif(v_profile.email, ''), ''),
    'email', v_profile.email, 'status_aktif', v_profile.is_active,
    'supervisor_absensi', v_profile.supervisor_absensi,
    'kasir_access', v_profile.kasir_access,
    'void_access', v_profile.void_access,
    'discount_access', v_profile.discount_access,
    'purchase_access', v_profile.purchase_access,
    'debt_access', v_profile.debt_access,
    'invite_status', case when not v_profile.is_active then 'Nonaktif'
      when v_profile.access_mode = 'invite' then 'Undangan' else 'Aktif' end,
    'access_mode', v_profile.access_mode,
    'last_invited_at', v_profile.last_invited_at,
    'created_at', v_profile.created_at
  );
end;
$$;
revoke all on function public.panel_employee_set_access(uuid, boolean, boolean, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function public.panel_employee_set_access(uuid, boolean, boolean, boolean, boolean, boolean) to authenticated;

-- Sesi per aplikasi: satu sesi aktif per akun per aplikasi (pos/absensi/panel/admin).
create table if not exists public.user_app_sessions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  app text not null check (app in ('pos', 'absensi', 'panel', 'admin')),
  client_id text not null check (length(btrim(client_id)) between 1 and 200),
  label text not null default '',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, app, client_id)
);
alter table public.user_app_sessions enable row level security;
drop policy if exists user_app_sessions_select_own on public.user_app_sessions;
create policy user_app_sessions_select_own on public.user_app_sessions
  for select to authenticated using (user_id = auth.uid());
revoke all on public.user_app_sessions from anon, authenticated;

create or replace function public.app_session_register(p_app text, p_client_id text, p_label text default '')
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_row public.user_app_sessions%rowtype;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  if p_app is null or p_app not in ('pos', 'absensi', 'panel', 'admin')
     or p_client_id is null or length(btrim(p_client_id)) = 0 then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;
  select p.tenant_id into v_tenant from public.profiles p where p.user_id = v_uid limit 1;
  if v_tenant is null then raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  update public.user_app_sessions
  set revoked_at = now(), last_seen_at = now()
  where user_id = v_uid and app = p_app and client_id is distinct from btrim(p_client_id)
    and revoked_at is null;

  insert into public.user_app_sessions (tenant_id, user_id, app, client_id, label)
  values (v_tenant, v_uid, p_app, btrim(p_client_id), coalesce(p_label, ''))
  on conflict (user_id, app, client_id) do update
    set tenant_id = excluded.tenant_id, label = excluded.label,
        revoked_at = null, last_seen_at = now()
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;
revoke all on function public.app_session_register(text, text, text) from public, anon;
grant execute on function public.app_session_register(text, text, text) to authenticated;

create or replace function public.app_session_status(p_session_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_row public.user_app_sessions%rowtype;
begin
  select * into v_row from public.user_app_sessions
  where id = p_session_id and user_id = auth.uid();
  if not found then return jsonb_build_object('valid', false, 'revoked', true); end if;
  return jsonb_build_object('valid', v_row.revoked_at is null, 'revoked', v_row.revoked_at is not null,
    'app', v_row.app, 'last_seen_at', v_row.last_seen_at);
end;
$$;
revoke all on function public.app_session_status(uuid) from public, anon;
grant execute on function public.app_session_status(uuid) to authenticated;

create or replace function public.panel_employee_revoke_sessions(p_user_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_count integer := 0;
begin
  if p_user_id is null then raise exception 'DATA_TIDAK_VALID' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles p
      where p.user_id = p_user_id and p.tenant_id = v_tenant and p.role = 'employee') then
    raise exception 'KARYAWAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  update public.user_app_sessions set revoked_at = now(), last_seen_at = now()
  where user_id = p_user_id and tenant_id = v_tenant and revoked_at is null;
  get diagnostics v_count = row_count;

  insert into public.tenant_user_admin (user_id, status, session_revoked_at)
  values (p_user_id, 'aktif', now())
  on conflict (user_id) do update
    set session_revoked_at = now(), updated_at = now();

  return jsonb_build_object('id', p_user_id, 'sesi_dicabut', v_count);
end;
$$;
revoke all on function public.panel_employee_revoke_sessions(uuid) from public, anon, authenticated;
grant execute on function public.panel_employee_revoke_sessions(uuid) to authenticated;

create or replace function public.panel_employees_list()
returns jsonb
language plpgsql stable security definer set search_path = ''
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
        'kasir_access', p.kasir_access,
        'void_access', p.void_access,
        'discount_access', p.discount_access,
        'purchase_access', p.purchase_access,
        'debt_access', p.debt_access,
        'login_terakhir', nullif(to_jsonb(u) ->> 'last_sign_in_at', '')::timestamptz,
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
  left join auth.users u on u.id = p.user_id
  where p.tenant_id = v_tenant and p.role = 'employee';

  v_ctx := public.panel_context_payload(v_tenant);

  return jsonb_build_object(
    'employees', v_employees,
    'packageInfo', v_ctx -> 'packageInfo'
  );
end;
$$;
revoke all on function public.panel_employees_list() from public, anon;
grant execute on function public.panel_employees_list() to authenticated;
