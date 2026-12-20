alter table public.platform_admins
  add column if not exists failed_attempts integer not null default 0 check (failed_attempts >= 0),
  add column if not exists locked_until timestamptz;

create table if not exists public.platform_admin_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  role text not null default 'Operator Support'
    check (role in ('Super Admin', 'Operator Support', 'Operator Keuangan', 'Auditor')),
  permissions text[] not null default array['ringkasan', 'usaha', 'pengguna'],
  status text not null default 'terundang'
    check (status in ('terundang', 'diterima', 'dibatalkan')),
  invited_by uuid references auth.users(id) on delete set null,
  invited_by_name text not null default '',
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

alter table public.platform_admin_invites enable row level security;
revoke all on table public.platform_admin_invites from public, anon, authenticated;

create or replace function public.admin_list_admin_invites()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_platform_admin_secure() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', i.id::text,
    'email', i.email,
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
  ) order by i.created_at desc), '[]'::jsonb)
  into v_result
  from public.platform_admin_invites i
  where i.status = 'terundang';

  return v_result;
end;
$$;
revoke all on function public.admin_list_admin_invites() from public, anon;
grant execute on function public.admin_list_admin_invites() to authenticated;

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
    'failed_attempts', coalesce(a.failed_attempts, 0),
    'locked_until', a.locked_until,
    'last_login_at', a.last_login_at,
    'invited_by', a.invited_by,
    'created_at', a.created_at,
    'is_invite', false
  )
  from public.platform_admins a
  join auth.users u on u.id = a.user_id
  where a.user_id = p_user_id
$$;
revoke all on function public.admin_admin_json(uuid) from public, anon, authenticated;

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
  v_invite record;
  v_email text;
begin
  if v_uid is null then
    raise exception 'LOGIN-01' using errcode = '28000';
  end if;

  select u.email into v_email from auth.users u where u.id = v_uid;

  select pa.*, v_email as email
  into v_admin
  from public.platform_admins pa
  where pa.user_id = v_uid;

  if not found then
    select * into v_invite
    from public.platform_admin_invites i
    where lower(i.email) = lower(coalesce(v_email, ''))
      and i.status = 'terundang'
    order by i.created_at
    limit 1;

    if found then
      insert into public.platform_admins (user_id, name, role, permissions, status, invited_by, created_at)
      values (v_uid, v_invite.name, v_invite.role, v_invite.permissions, 'aktif', v_invite.invited_by_name, now())
      on conflict (user_id) do nothing;

      update public.platform_admin_invites
      set status = 'diterima', accepted_at = now()
      where id = v_invite.id;

      select pa.*, v_email as email
      into v_admin
      from public.platform_admins pa
      where pa.user_id = v_uid;
    end if;
  end if;

  if v_admin is null then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  if v_admin.status = 'nonaktif' then
    raise exception 'AKUN_ADMIN_NONAKTIF' using errcode = '42501';
  end if;

  select * into v_settings from public.platform_settings where id = 1;

  update public.platform_admins
  set last_login_at = now(),
      failed_attempts = 0,
      locked_until = null,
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
      'status', case when v_admin.status in ('terundang', 'diterima') then 'aktif' else v_admin.status end,
      'two_fa_enabled', v_mfa,
      'has_2fa_secret', v_mfa,
      'two_fa_hint', null,
      'failed_attempts', 0,
      'locked_until', null,
      'last_login_at', now(),
      'invited_by', v_admin.invited_by,
      'created_at', v_admin.created_at,
      'is_invite', false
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

create or replace function public.admin_write(p_resource text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_actor jsonb;
  v_actor_name text;
  v_reason text := left(btrim(coalesce(p_data ->> 'reason', '')), 500);
  v_data jsonb := coalesce(p_data, '{}'::jsonb);
  v_id uuid;
  v_bigid bigint;
  v_text text;
  v_email text;
  v_status text;
  v_plan text;
  v_ppn numeric;
  v_num numeric;
  v_net numeric;
  v_days integer;
  v_amount numeric;
  v_row jsonb;
  v_current record;
  v_sub record;
  v_ids uuid[];
  v_perm text[];
  v_old text;
  v_new text;
  v_action text;
  v_count integer;
  v_invite record;
  v_paid_at timestamptz;
  v_ref text;
  v_method text;
  v_active boolean;
  v_overrides jsonb;
  v_type text;
  v_scope text;
  v_title text;
  v_message text;
  v_profile_name text;
  v_tenant_name text;
begin
  if not public.is_platform_admin_secure() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  v_actor := public.admin_actor_info();
  v_actor_name := coalesce(v_actor ->> 'name', 'Super Admin');

  if p_resource = 'auth' then
    if p_action = 'unlock_admin' then
      v_id := (v_data ->> 'admin_id')::uuid;
      update public.platform_admins
      set failed_attempts = 0, locked_until = null, updated_at = now()
      where user_id = v_id;
      if not found then
        raise exception 'ADMIN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      perform public.admin_audit('BUKA_KUNCI_ADMIN', 'admin', v_id::text, null, 'Platform Nuvora', 'terkunci', 'aktif', coalesce(nullif(v_reason, ''), 'Kunci sementara dibuka oleh Super Admin'), 'warning');
      return public.admin_admin_json(v_id);
    end if;
  end if;

  if p_resource = 'tenants' then
    if p_action = 'update_tenant' then
      v_id := (v_data ->> 'id')::uuid;
      select t.id, t.name, coalesce(m.status, 'aktif') as status, coalesce(m.plan, 'Gratis') as plan, coalesce(s.tax_rate, 0) as ppn_rate
      into v_current
      from public.tenants t
      left join public.tenant_admin_meta m on m.tenant_id = t.id
      left join public.settings s on s.tenant_id = t.id
      where t.id = v_id;
      if not found then
        raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;

      insert into public.tenant_admin_meta (tenant_id, code, status, plan)
      values (v_id, 'NV-' || upper(substr(replace(v_id::text, '-', ''), 1, 8)), v_current.status, v_current.plan)
      on conflict (tenant_id) do nothing;

      if v_data ? 'status' and coalesce(v_data ->> 'status', '') <> '' and v_data ->> 'status' <> v_current.status then
        v_status := v_data ->> 'status';
        if v_status not in ('aktif', 'suspended', 'trial', 'expired') then
          raise exception 'STATUS_TENANT_TIDAK_VALID' using errcode = '22023';
        end if;
        if length(v_reason) < 5 then
          raise exception 'ALASAN_WAJIB_DIISI' using errcode = '22023';
        end if;
        update public.tenant_admin_meta set status = v_status, updated_at = now() where tenant_id = v_id;
        update public.subscriptions
        set status = case when v_status = 'suspended' then 'suspended' else v_status end,
            updated_at = now()
        where tenant_id = v_id;
        perform public.admin_audit(
          case when v_status = 'suspended' then 'SUSPEND_TENANT' else 'AKTIFKAN_TENANT' end,
          'tenant', v_id::text, v_id, v_current.name, v_current.status, v_status, v_reason,
          case when v_status = 'suspended' then 'critical' else 'warning' end
        );
      end if;

      if v_data ? 'plan' and coalesce(v_data ->> 'plan', '') <> '' and v_data ->> 'plan' <> v_current.plan then
        v_plan := v_data ->> 'plan';
        if v_plan not in ('Gratis', 'Pro') then
          raise exception 'PAKET_TIDAK_VALID' using errcode = '22023';
        end if;
        select pro_plan_price into v_num from public.platform_settings where id = 1;
        update public.tenant_admin_meta set plan = v_plan, updated_at = now() where tenant_id = v_id;
        update public.subscriptions
        set plan = v_plan,
            amount_due = case when v_plan = 'Pro' then coalesce(v_num, 149000) else 0 end,
            updated_at = now()
        where tenant_id = v_id;
        perform public.admin_audit(
          'UBAH_PAKET_TENANT', 'tenant', v_id::text, v_id, v_current.name,
          v_current.plan, v_plan,
          coalesce(nullif(v_reason, ''), 'Pembaruan paket langganan'), 'info'
        );
      end if;

      if v_data ? 'ppn_rate' and coalesce(v_data ->> 'ppn_rate', '') <> '' then
        v_ppn := round((v_data ->> 'ppn_rate')::numeric, 2);
        if v_ppn < 0 or v_ppn > 25 then
          raise exception 'PPN_TIDAK_VALID' using errcode = '22023';
        end if;
        if v_ppn <> round(v_current.ppn_rate, 2) then
          if length(v_reason) < 5 then
            raise exception 'ALASAN_WAJIB_DIISI' using errcode = '22023';
          end if;
          insert into public.settings (tenant_id, tax_rate)
          values (v_id, v_ppn)
          on conflict (tenant_id) do update
            set tax_rate = excluded.tax_rate, updated_at = now();
          insert into public.ppn_history (tenant_id, tenant_name, old_rate, new_rate, reason, changed_by, changed_by_id)
          values (v_id, v_current.name, v_current.ppn_rate, v_ppn, v_reason, v_actor_name, v_uid);
          perform public.admin_audit(
            'UBAH_PPN', 'tenant', v_id::text, v_id, v_current.name,
            v_current.ppn_rate || '%', v_ppn || '%', v_reason, 'warning'
          );
        end if;
      end if;

      return (select to_jsonb(v) from public.admin_tenant_view v where v.id = v_id);
    end if;

    if p_action = 'bulk_status' then
      v_status := coalesce(v_data ->> 'status', '');
      if v_status not in ('aktif', 'suspended', 'trial', 'expired') then
        raise exception 'STATUS_TENANT_TIDAK_VALID' using errcode = '22023';
      end if;
      if length(v_reason) < 5 then
        raise exception 'ALASAN_WAJIB_DIISI' using errcode = '22023';
      end if;
      if jsonb_typeof(coalesce(v_data -> 'ids', 'null'::jsonb)) <> 'array' then
        raise exception 'PILIH_MINIMAL_SATU_USAHA' using errcode = '22023';
      end if;
      begin
        select array_agg(value::uuid) into v_ids
        from jsonb_array_elements_text(v_data -> 'ids') as t(value);
      exception when others then
        raise exception 'ID_TENANT_TIDAK_VALID' using errcode = '22023';
      end;
      if v_ids is null or array_length(v_ids, 1) = 0 then
        raise exception 'PILIH_MINIMAL_SATU_USAHA' using errcode = '22023';
      end if;

      select string_agg(name || ':' || status, ', ') into v_old
      from public.admin_tenant_view where id = any(v_ids);

      update public.tenant_admin_meta
      set status = v_status, updated_at = now()
      where tenant_id = any(v_ids);
      get diagnostics v_count = row_count;

      update public.subscriptions
      set status = case when v_status = 'suspended' then 'suspended' else v_status end,
          updated_at = now()
      where tenant_id = any(v_ids);

      perform public.admin_audit(
        case when v_status = 'suspended' then 'BULK_SUSPEND_TENANT' else 'BULK_AKTIFKAN_TENANT' end,
        'tenant', array_to_string(v_ids, ','), null, v_count || ' usaha terpilih',
        left(coalesce(v_old, '-'), 120), 'status=' || v_status, v_reason,
        case when v_status = 'suspended' then 'critical' else 'warning' end
      );
      return jsonb_build_object('ok', true, 'updated', v_count);
    end if;

    if p_action = 'add_note' then
      v_id := (v_data ->> 'tenant_id')::uuid;
      v_text := btrim(coalesce(v_data ->> 'content', ''));
      if v_text = '' then
        raise exception 'CATATAN_KOSONG' using errcode = '22023';
      end if;
      v_status := coalesce(nullif(v_data ->> 'note_type', ''), 'support');
      if v_status not in ('support', 'tindakan', 'keuangan') then
        raise exception 'JENIS_CATATAN_TIDAK_VALID' using errcode = '22023';
      end if;
      select name into v_tenant_name from public.tenants where id = v_id;
      if not found then
        raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      insert into public.tenant_notes (tenant_id, author, author_id, note_type, content)
      values (v_id, v_actor_name, v_uid, v_status, v_text)
      returning to_jsonb(tenant_notes.*) into v_row;
      perform public.admin_audit('TAMBAH_CATATAN_TENANT', 'tenant', v_id::text, v_id, v_tenant_name, '-', left(v_text, 80), 'Catatan internal (' || v_status || ')', 'info');
      return v_row;
    end if;

    if p_action = 'log_access' then
      v_id := (v_data ->> 'tenant_id')::uuid;
      if length(v_reason) < 5 then
        raise exception 'ALASAN_MINIMAL_5_KARAKTER' using errcode = '22023';
      end if;
      select name into v_tenant_name from public.tenants where id = v_id;
      if not found then
        raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      perform public.admin_audit('AKSES_DETAIL_TENANT', 'tenant', v_id::text, v_id, v_tenant_name, '-', 'Akses dibuka setelah verifikasi 2FA', v_reason, 'info');
      return jsonb_build_object('ok', true);
    end if;

    if p_action = 'reset_owner_access' then
      v_id := (v_data ->> 'tenant_id')::uuid;
      if length(v_reason) < 5 then
        raise exception 'ALASAN_MINIMAL_5_KARAKTER' using errcode = '22023';
      end if;
      select name into v_tenant_name from public.tenants where id = v_id;
      if not found then
        raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      perform public.admin_audit('RESET_AKSES_PEMILIK', 'tenant', v_id::text, v_id, v_tenant_name, 'Akses aktif', 'Permintaan reset akses pemilik dicatat', v_reason, 'warning');
      return jsonb_build_object('ok', true, 'message', 'Permintaan reset akses pemilik dicatat.');
    end if;

    if p_action = 'force_logout_sessions' then
      v_id := (v_data ->> 'tenant_id')::uuid;
      select name into v_tenant_name from public.tenants where id = v_id;
      if not found then
        raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      perform public.admin_audit('PAKSA_LOGOUT_TENANT', 'tenant', v_id::text, v_id, v_tenant_name, 'Semua sesi aktif', 'Permintaan pemutusan sesi dicatat', coalesce(nullif(v_reason, ''), 'Tindakan keamanan admin'), 'warning');
      return jsonb_build_object('ok', true, 'message', 'Permintaan pemutusan sesi tenant dicatat.');
    end if;
  end if;

  if p_resource = 'users' then
    if p_action = 'update_user' then
      v_id := (v_data ->> 'id')::uuid;
      select u.id,
             coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1)) as name,
             p.tenant_id,
             t.name as tenant_name,
             coalesce(a.status, 'aktif') as status,
             coalesce(a.admin_notes, '') as admin_notes
      into v_current
      from auth.users u
      join public.profiles p on p.user_id = u.id
      join public.tenants t on t.id = p.tenant_id
      left join public.tenant_user_admin a on a.user_id = u.id
      where u.id = v_id;
      if not found then
        raise exception 'PENGGUNA_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;

      v_status := coalesce(nullif(v_data ->> 'status', ''), v_current.status);
      if v_status not in ('aktif', 'suspended', 'banned') then
        raise exception 'STATUS_PENGGUNA_TIDAK_VALID' using errcode = '22023';
      end if;
      if v_status <> v_current.status and length(v_reason) < 5 then
        raise exception 'ALASAN_MINIMAL_5_KARAKTER' using errcode = '22023';
      end if;
      v_text := case when v_data ? 'admin_notes' then coalesce(v_data ->> 'admin_notes', '') else v_current.admin_notes end;

      insert into public.tenant_user_admin (user_id, status, admin_notes, device)
      values (v_id, v_status, v_text, 'Web Browser')
      on conflict (user_id) do update
        set status = excluded.status,
            admin_notes = excluded.admin_notes,
            updated_at = now();

      if v_status <> v_current.status then
        perform public.admin_audit(
          case when v_status = 'banned' then 'BAN_PENGGUNA' when v_status = 'suspended' then 'SUSPEND_PENGGUNA' else 'AKTIFKAN_PENGGUNA' end,
          'tenant_user', v_id::text, v_current.tenant_id, v_current.tenant_name,
          v_current.name || ': ' || v_current.status, v_current.name || ': ' || v_status,
          v_reason,
          case when v_status = 'banned' then 'critical' else 'warning' end
        );
      elsif v_text <> v_current.admin_notes then
        perform public.admin_audit('CATATAN_PENGGUNA', 'tenant_user', v_id::text, v_current.tenant_id, v_current.tenant_name, '-', left(v_text, 80), 'Pembaruan catatan admin', 'info');
      end if;

      return public.admin_user_json(v_id);
    end if;

    if p_action in ('reset_access', 'force_logout') then
      v_id := (v_data ->> 'id')::uuid;
      select u.id,
             coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1)) as name,
             p.tenant_id,
             t.name as tenant_name,
             coalesce(a.device, 'Web Browser') as device
      into v_current
      from auth.users u
      join public.profiles p on p.user_id = u.id
      join public.tenants t on t.id = p.tenant_id
      left join public.tenant_user_admin a on a.user_id = u.id
      where u.id = v_id;
      if not found then
        raise exception 'PENGGUNA_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;

      if p_action = 'reset_access' then
        if length(v_reason) < 5 then
          raise exception 'ALASAN_MINIMAL_5_KARAKTER' using errcode = '22023';
        end if;
        perform public.admin_audit('RESET_PASSWORD_PIN_USER', 'tenant_user', v_id::text, v_current.tenant_id, v_current.tenant_name, v_current.name, 'Permintaan reset password/PIN dicatat', v_reason, 'warning');
        return jsonb_build_object('ok', true, 'message', 'Permintaan reset akses untuk ' || v_current.name || ' dicatat.');
      end if;

      perform public.admin_audit('PAKSA_LOGOUT_USER', 'tenant_user', v_id::text, v_current.tenant_id, v_current.tenant_name, 'Sesi aktif (' || v_current.device || ')', 'Permintaan pemutusan sesi dicatat', coalesce(nullif(v_reason, ''), 'Tindakan keamanan admin'), 'warning');
      return jsonb_build_object('ok', true, 'message', 'Permintaan pemutusan sesi ' || v_current.name || ' dicatat.');
    end if;
  end if;

  if p_resource = 'billing' then
    if p_action = 'record_payment' then
      v_bigid := (v_data ->> 'subscription_id')::bigint;
      select * into v_sub from public.subscriptions where id = v_bigid;
      if not found then
        raise exception 'LANGGANAN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      v_amount := coalesce((v_data ->> 'amount')::numeric, 0);
      if v_amount <= 0 then
        raise exception 'NOMINAL_TIDAK_VALID' using errcode = '22023';
      end if;
      v_ref := btrim(coalesce(v_data ->> 'reference_no', ''));
      if v_ref = '' then
        raise exception 'REFERENSI_WAJIB_DIISI' using errcode = '22023';
      end if;
      v_method := coalesce(nullif(v_data ->> 'method', ''), 'transfer');
      if v_method not in ('transfer', 'qris_statis', 'cash_offline') then
        raise exception 'METODE_TIDAK_VALID' using errcode = '22023';
      end if;
      v_days := greatest(1, least(coalesce((v_data ->> 'extend_days')::int, 30), 3650));
      v_paid_at := case when coalesce(v_data ->> 'paid_at', '') = '' then now() else (v_data ->> 'paid_at')::timestamptz end;

      insert into public.payments (
        tenant_id, tenant_name, subscription_id, method, amount, paid_at,
        period_label, reference_no, notes, status, recorded_by
      )
      values (
        v_sub.tenant_id,
        coalesce(nullif(v_data ->> 'tenant_name', ''), v_sub.tenant_name),
        v_sub.id,
        v_method,
        v_amount,
        v_paid_at,
        coalesce(nullif(v_data ->> 'period_label', ''), 'Perpanjangan 30 Hari'),
        v_ref,
        coalesce(v_data ->> 'notes', ''),
        'lunas',
        v_actor_name
      )
      returning id, to_jsonb(payments.*) into v_bigid, v_row;

      update public.subscriptions
      set status = 'aktif',
          billing_status = 'lunas',
          end_date = greatest(v_sub.end_date, now()) + make_interval(days => v_days),
          updated_at = now()
      where id = v_sub.id;

      update public.tenant_admin_meta
      set status = 'aktif', updated_at = now()
      where tenant_id = v_sub.tenant_id;

      insert into public.notifications (title, message, category, severity, related_route)
      values (
        'Pembayaran Masuk: ' || v_sub.tenant_name,
        'Rp ' || replace(to_char(v_amount, 'FM999G999G999G999'), ',', '.') || ' via ' || v_method || ' (Ref: ' || v_ref || ').',
        'pembayaran', 'info', '/langganan'
      );

      perform public.admin_audit(
        'CATAT_PEMBAYARAN_MANUAL', 'payment', v_bigid::text, v_sub.tenant_id, v_sub.tenant_name,
        v_sub.billing_status, 'lunas Rp ' || replace(to_char(v_amount, 'FM999G999G999G999'), ',', '.') || ' (+' || v_days || ' hr)',
        v_method || ' · Ref ' || v_ref, 'info'
      );
      return v_row;
    end if;

    if p_action = 'extend_subscription' then
      v_bigid := (v_data ->> 'subscription_id')::bigint;
      select * into v_sub from public.subscriptions where id = v_bigid;
      if not found then
        raise exception 'LANGGANAN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      v_days := greatest(1, least(coalesce((v_data ->> 'days')::int, 30), 3650));
      update public.subscriptions
      set end_date = greatest(v_sub.end_date, now()) + make_interval(days => v_days),
          status = 'aktif',
          updated_at = now()
      where id = v_sub.id
      returning to_jsonb(subscriptions.*) into v_row;
      update public.tenant_admin_meta set status = 'aktif', updated_at = now() where tenant_id = v_sub.tenant_id;
      perform public.admin_audit(
        'PERPANJANG_LANGGANAN', 'subscription', v_sub.id::text, v_sub.tenant_id, v_sub.tenant_name,
        coalesce(left(v_sub.end_date::text, 10), '-'), left((greatest(v_sub.end_date, now()) + make_interval(days => v_days))::text, 10),
        coalesce(nullif(v_reason, ''), 'Perpanjangan ' || v_days || ' hari'), 'info'
      );
      return v_row;
    end if;

    if p_action = 'send_reminder' then
      v_bigid := (v_data ->> 'subscription_id')::bigint;
      update public.subscriptions
      set auto_reminder_sent = true, updated_at = now()
      where id = v_bigid
      returning to_jsonb(subscriptions.*) into v_row;
      if v_row is null then
        raise exception 'LANGGANAN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      perform public.admin_audit('KIRIM_PENGINGAT_TAGIHAN', 'subscription', v_bigid::text, null, coalesce(v_row ->> 'tenant_name', 'Platform Nuvora'), '-', 'Pengingat tagihan dijadwalkan', 'Pengingat jatuh tempo manual', 'info');
      return jsonb_build_object('ok', true);
    end if;

    if p_action = 'update_subscription' then
      v_bigid := (v_data ->> 'id')::bigint;
      select * into v_current from public.subscriptions where id = v_bigid;
      if not found then
        raise exception 'LANGGANAN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      v_status := coalesce(nullif(v_data ->> 'status', ''), v_current.status);
      if v_status not in ('aktif', 'trial', 'grace_period', 'expired', 'suspended') then
        raise exception 'STATUS_LANGGANAN_TIDAK_VALID' using errcode = '22023';
      end if;
      v_text := coalesce(nullif(v_data ->> 'billing_status', ''), v_current.billing_status);
      if v_text not in ('lunas', 'belum_lunas', 'jatuh_tempo') then
        raise exception 'STATUS_TAGIHAN_TIDAK_VALID' using errcode = '22023';
      end if;
      update public.subscriptions
      set status = v_status, billing_status = v_text, updated_at = now()
      where id = v_bigid
      returning to_jsonb(subscriptions.*) into v_row;
      update public.tenant_admin_meta
      set status = v_status, updated_at = now()
      where tenant_id = v_current.tenant_id
        and v_status in ('aktif', 'suspended', 'trial', 'expired');
      perform public.admin_audit(
        'UBAH_STATUS_TAGIHAN', 'subscription', v_bigid::text, v_current.tenant_id, v_current.tenant_name,
        v_current.billing_status || ' / ' || v_current.status, v_text || ' / ' || v_status,
        'Pembaruan status tagihan', 'info'
      );
      return v_row;
    end if;

    if p_action = 'update_payment' then
      v_bigid := (v_data ->> 'id')::bigint;
      select * into v_current from public.payments where id = v_bigid;
      if not found then
        raise exception 'PEMBAYARAN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      v_status := coalesce(nullif(v_data ->> 'status', ''), v_current.status);
      if v_status not in ('lunas', 'belum_lunas') then
        raise exception 'STATUS_PEMBAYARAN_TIDAK_VALID' using errcode = '22023';
      end if;
      update public.payments set status = v_status where id = v_bigid
      returning to_jsonb(payments.*) into v_row;
      perform public.admin_audit('UBAH_STATUS_PEMBAYARAN', 'payment', v_bigid::text, v_current.tenant_id, v_current.tenant_name, v_current.status, v_status, 'Verifikasi manual oleh admin', 'warning');
      return v_row;
    end if;
  end if;

  if p_resource = 'commissions' then
    if p_action = 'update_config' then
      v_bigid := (v_data ->> 'id')::bigint;
      select * into v_current from public.commission_configs where id = v_bigid;
      if not found then
        raise exception 'KONFIGURASI_KOMISI_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      v_text := coalesce(nullif(v_data ->> 'scheme_name', ''), v_current.scheme_name);
      v_num := coalesce((v_data ->> 'rate_percent')::numeric, v_current.rate_percent);
      if v_num < 0 or v_num > 100 then
        raise exception 'TARIF_KOMISI_TIDAK_VALID' using errcode = '22023';
      end if;
      v_active := case when v_data ? 'is_active' then (v_data ->> 'is_active')::boolean else v_current.is_active end;
      if v_active and v_current.approval_status <> 'disetujui' then
        raise exception 'KOMISI_BELUM_DISETUJUI' using errcode = '22023';
      end if;
      update public.commission_configs
      set scheme_name = v_text,
          rate_percent = v_num,
          is_active = v_active,
          updated_by = v_actor_name,
          updated_at = now()
      where id = v_bigid
      returning to_jsonb(commission_configs.*) into v_row;
      perform public.admin_audit(
        'UBAH_SKEMA_KOMISI', 'commission', v_bigid::text, null, 'Platform Nuvora',
        v_current.scheme_name || ' (' || v_current.rate_percent || '%)',
        v_text || ' (' || v_num || '%)',
        coalesce(nullif(v_reason, ''), 'Pembaruan rancangan komisi tahap lanjut'), 'warning'
      );
      return v_row;
    end if;

    if p_action = 'update_report' then
      v_bigid := (v_data ->> 'id')::bigint;
      select * into v_current from public.commission_reports where id = v_bigid;
      if not found then
        raise exception 'LAPORAN_KOMISI_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      v_status := coalesce(nullif(v_data ->> 'status', ''), v_current.status);
      if v_status not in ('draft', 'final', 'ditagih', 'dibayar') then
        raise exception 'STATUS_LAPORAN_TIDAK_VALID' using errcode = '22023';
      end if;
      v_num := coalesce((v_data ->> 'refund_adjustment')::numeric, v_current.refund_adjustment);
      if v_num < 0 then
        raise exception 'PENYESUAIAN_REFUND_TIDAK_VALID' using errcode = '22023';
      end if;
      v_net := greatest(0, v_current.commission_amount - v_num);
      v_text := case when v_data ? 'notes' then coalesce(v_data ->> 'notes', '') else v_current.notes end;
      update public.commission_reports
      set status = v_status, refund_adjustment = v_num, net_commission = v_net, notes = v_text
      where id = v_bigid
      returning to_jsonb(commission_reports.*) into v_row;
      perform public.admin_audit(
        'PENYESUAIAN_LAPORAN_KOMISI', 'commission', v_bigid::text, v_current.tenant_id, v_current.tenant_name,
        v_current.status || ' / net Rp ' || v_current.net_commission,
        v_status || ' / net Rp ' || v_net,
        coalesce(nullif(v_reason, ''), nullif(v_text, ''), 'Pembaruan status/penyesuaian refund'), 'info'
      );
      return v_row;
    end if;
  end if;

  if p_resource = 'system' then
    if p_action = 'update_flag' then
      v_bigid := (v_data ->> 'id')::bigint;
      select * into v_current from public.feature_flags where id = v_bigid;
      if not found then
        raise exception 'FEATURE_FLAG_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      v_active := case when v_data ? 'enabled_global' then (v_data ->> 'enabled_global')::boolean else v_current.enabled_global end;
      v_text := coalesce(nullif(v_data ->> 'min_app_version', ''), v_current.min_app_version);
      v_overrides := coalesce(v_data -> 'tenant_overrides', v_current.tenant_overrides);
      if jsonb_typeof(v_overrides) <> 'object' then
        raise exception 'OVERRIDE_TIDAK_VALID' using errcode = '22023';
      end if;
      v_action := case
        when v_data ? 'min_app_version' then 'UBAH_MIN_VERSI_FLAG'
        when v_data ? 'tenant_overrides' then 'OVERRIDE_FLAG_TENANT'
        else 'TOGGLE_FEATURE_FLAG'
      end;
      update public.feature_flags
      set enabled_global = v_active,
          min_app_version = v_text,
          tenant_overrides = v_overrides,
          updated_by = v_actor_name,
          updated_at = now()
      where id = v_bigid
      returning to_jsonb(feature_flags.*) into v_row;
      perform public.admin_audit(
        v_action, 'feature_flag', v_current.flag_key, null, 'Platform Nuvora',
        v_current.flag_key || ': ON=' || v_current.enabled_global || ', min=' || v_current.min_app_version,
        v_current.flag_key || ': ON=' || v_active || ', min=' || v_text,
        coalesce(nullif(v_reason, ''), 'Pembaruan feature flag'), 'warning'
      );
      return v_row;
    end if;

    if p_action = 'update_incident' then
      v_bigid := (v_data ->> 'id')::bigint;
      select * into v_current from public.system_health where id = v_bigid;
      if not found then
        raise exception 'INSIDEN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      v_status := coalesce(nullif(v_data ->> 'status', ''), v_current.status);
      if v_status not in ('sehat', 'peringatan', 'gangguan', 'terselesaikan', 'investigasi') then
        raise exception 'STATUS_INSIDEN_TIDAK_VALID' using errcode = '22023';
      end if;
      update public.system_health
      set status = v_status, recorded_at = now()
      where id = v_bigid
      returning to_jsonb(system_health.*) into v_row;
      perform public.admin_audit('UBAH_STATUS_INSIDEN', 'system_health', v_bigid::text, null, 'Platform Nuvora', v_current.status, v_status, coalesce(nullif(v_reason, ''), 'Pembaruan status insiden'), 'warning');
      return v_row;
    end if;

    if p_action = 'update_announcement' then
      v_bigid := (v_data ->> 'id')::bigint;
      select * into v_current from public.announcements where id = v_bigid;
      if not found then
        raise exception 'PENGUMUMAN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      v_active := case when v_data ? 'is_active' then (v_data ->> 'is_active')::boolean else v_current.is_active end;
      update public.announcements set is_active = v_active where id = v_bigid
      returning to_jsonb(announcements.*) into v_row;
      perform public.admin_audit('UBAH_PENGUMUMAN', 'announcement', v_bigid::text, null, 'Platform Nuvora', v_current.title || ' aktif=' || v_current.is_active, v_current.title || ' aktif=' || v_active, coalesce(nullif(v_reason, ''), 'Pembaruan status pengumuman'), 'info');
      return v_row;
    end if;

    if p_action = 'create_announcement' then
      v_title := btrim(coalesce(v_data ->> 'title', ''));
      v_message := btrim(coalesce(v_data ->> 'message', ''));
      if v_title = '' or v_message = '' then
        raise exception 'JUDUL_ISI_WAJIB_DIISI' using errcode = '22023';
      end if;
      v_type := coalesce(nullif(v_data ->> 'type', ''), 'info');
      if v_type not in ('info', 'maintenance', 'peringatan', 'rilis') then
        raise exception 'TIPE_PENGUMUMAN_TIDAK_VALID' using errcode = '22023';
      end if;
      v_scope := coalesce(nullif(v_data ->> 'target_scope', ''), 'semua');
      if v_scope not in ('semua', 'pro', 'gratis', 'tertentu') then
        raise exception 'TARGET_PENGUMUMAN_TIDAK_VALID' using errcode = '22023';
      end if;
      insert into public.announcements (title, message, type, target_scope, is_active, show_as_banner, created_by)
      values (v_title, v_message, v_type, v_scope, true, coalesce((v_data ->> 'show_as_banner')::boolean, false), v_actor_name)
      returning to_jsonb(announcements.*) into v_row;
      perform public.admin_audit('BUAT_PENGUMUMAN', 'announcement', coalesce(v_row ->> 'id', '-'), null, 'Platform Nuvora', '-', v_title, 'Target: ' || v_scope, 'info');
      return v_row;
    end if;

    if p_action = 'delete_announcement' then
      v_bigid := (v_data ->> 'id')::bigint;
      delete from public.announcements where id = v_bigid returning title into v_title;
      if not found then
        raise exception 'PENGUMUMAN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      perform public.admin_audit('HAPUS_PENGUMUMAN', 'announcement', v_bigid::text, null, 'Platform Nuvora', v_title, 'dihapus', coalesce(nullif(v_reason, ''), 'Pengumuman dihapus oleh admin'), 'warning');
      return jsonb_build_object('ok', true);
    end if;

    if p_action = 'toggle_maintenance' then
      select * into v_current from public.platform_settings where id = 1;
      v_active := case when v_data ? 'maintenance_mode' then (v_data ->> 'maintenance_mode')::boolean else v_current.maintenance_mode end;
      v_text := coalesce(v_data ->> 'maintenance_message', v_current.maintenance_message);
      update public.platform_settings
      set maintenance_mode = v_active,
          maintenance_message = v_text,
          updated_at = now()
      where id = 1
      returning jsonb_build_object('id', id, 'maintenance_mode', maintenance_mode, 'maintenance_message', maintenance_message) into v_row;
      perform public.admin_audit(
        'TOGGLE_MAINTENANCE', 'platform', '1', null, 'Platform Nuvora',
        case when v_current.maintenance_mode then 'Aktif' else 'Nonaktif' end,
        case when v_active then 'Aktif' else 'Nonaktif' end,
        left(coalesce(nullif(v_reason, ''), nullif(v_text, ''), 'Perubahan mode pemeliharaan'), 500),
        case when v_active then 'critical' else 'info' end
      );
      return v_row;
    end if;
  end if;

  if p_resource = 'admin-ops' then
    if p_action = 'invite_operator' then
      v_title := btrim(coalesce(v_data ->> 'name', ''));
      v_email := lower(btrim(coalesce(v_data ->> 'email', '')));
      if v_title = '' or position('@' in v_email) <= 1 then
        raise exception 'NAMA_EMAIL_TIDAK_VALID' using errcode = '22023';
      end if;
      v_text := coalesce(nullif(v_data ->> 'role', ''), 'Operator Support');
      if v_text not in ('Super Admin', 'Operator Support', 'Operator Keuangan', 'Auditor') then
        raise exception 'ROLE_TIDAK_VALID' using errcode = '22023';
      end if;
      if not (v_data ? 'permissions') or jsonb_typeof(v_data -> 'permissions') <> 'array' then
        v_perm := array['ringkasan', 'usaha', 'pengguna'];
      else
        v_perm := array(select jsonb_array_elements_text(v_data -> 'permissions'));
      end if;
      if array_length(v_perm, 1) is null then
        v_perm := array['ringkasan', 'usaha', 'pengguna'];
      end if;
      if exists (
        select 1 from unnest(v_perm) x
        where x not in ('ringkasan', 'usaha', 'pengguna', 'langganan', 'ppn', 'komisi', 'audit', 'sistem', 'flag', 'admin', 'pengaturan')
      ) then
        raise exception 'PERMISSION_TIDAK_VALID' using errcode = '22023';
      end if;
      if exists (
        select 1 from public.platform_admins a
        join auth.users u on u.id = a.user_id
        where lower(u.email) = v_email
      ) or exists (
        select 1 from public.platform_admin_invites i
        where lower(i.email) = v_email and i.status in ('terundang', 'diterima')
      ) then
        raise exception 'EMAIL_ADMIN_SUDAH_TERDAFTAR' using errcode = '23505';
      end if;

      insert into public.platform_admin_invites (email, name, role, permissions, status, invited_by, invited_by_name)
      values (v_email, v_title, v_text, v_perm, 'terundang', v_uid, v_actor_name)
      returning * into v_invite;

      perform public.admin_audit('UNDANG_OPERATOR', 'admin', v_invite.id::text, null, 'Platform Nuvora', '-', v_title || ' (' || v_text || ')', 'Undangan operator baru (tanpa pendaftaran mandiri)', 'warning');

      return jsonb_build_object(
        'id', v_invite.id::text, 'email', v_invite.email, 'name', v_invite.name, 'role', v_invite.role,
        'permissions', to_jsonb(v_invite.permissions), 'status', v_invite.status,
        'two_fa_enabled', false, 'has_2fa_secret', false, 'two_fa_hint', null,
        'failed_attempts', 0, 'locked_until', null, 'last_login_at', null,
        'invited_by', v_invite.invited_by_name, 'created_at', v_invite.created_at, 'is_invite', true
      );
    end if;

    if p_action = 'update_admin' then
      v_id := (v_data ->> 'id')::uuid;
      select * into v_current from public.platform_admins where user_id = v_id;
      if not found then
        select * into v_invite from public.platform_admin_invites where id = v_id;
        if found then
          if coalesce(v_data ->> 'status', '') = 'nonaktif' then
            update public.platform_admin_invites set status = 'dibatalkan' where id = v_id;
            perform public.admin_audit('BATAL_UNDANGAN_ADMIN', 'admin', v_id::text, null, 'Platform Nuvora', 'terundang', 'dibatalkan', coalesce(nullif(v_reason, ''), 'Pembaruan akun admin/operator'), 'warning');
            return jsonb_build_object('id', v_id::text, 'email', v_invite.email, 'name', v_invite.name, 'role', v_invite.role, 'permissions', to_jsonb(v_invite.permissions), 'status', 'dibatalkan', 'two_fa_enabled', false, 'failed_attempts', 0, 'locked_until', null, 'last_login_at', null, 'invited_by', v_invite.invited_by_name, 'created_at', v_invite.created_at, 'is_invite', true);
          end if;
          return jsonb_build_object('id', v_id::text, 'email', v_invite.email, 'name', v_invite.name, 'role', v_invite.role, 'permissions', to_jsonb(v_invite.permissions), 'status', v_invite.status, 'two_fa_enabled', false, 'failed_attempts', 0, 'locked_until', null, 'last_login_at', null, 'invited_by', v_invite.invited_by_name, 'created_at', v_invite.created_at, 'is_invite', true);
        end if;
        raise exception 'ADMIN_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;

      v_status := coalesce(nullif(v_data ->> 'status', ''), v_current.status);
      if v_status not in ('aktif', 'nonaktif') then
        raise exception 'STATUS_ADMIN_TIDAK_VALID' using errcode = '22023';
      end if;
      if v_id = v_uid and v_status = 'nonaktif' then
        raise exception 'TIDAK_DAPAT_MENONAKTIFKAN_DIRI' using errcode = '22023';
      end if;
      v_text := coalesce(nullif(v_data ->> 'role', ''), v_current.role);
      if v_text not in ('Super Admin', 'Operator Support', 'Operator Keuangan', 'Auditor') then
        raise exception 'ROLE_TIDAK_VALID' using errcode = '22023';
      end if;
      if v_data ? 'permissions' then
        if jsonb_typeof(v_data -> 'permissions') <> 'array' then
          raise exception 'PERMISSION_TIDAK_VALID' using errcode = '22023';
        end if;
        v_perm := array(select jsonb_array_elements_text(v_data -> 'permissions'));
      else
        v_perm := v_current.permissions;
      end if;
      if exists (
        select 1 from unnest(v_perm) x
        where x not in ('ringkasan', 'usaha', 'pengguna', 'langganan', 'ppn', 'komisi', 'audit', 'sistem', 'flag', 'admin', 'pengaturan')
      ) then
        raise exception 'PERMISSION_TIDAK_VALID' using errcode = '22023';
      end if;

      update public.platform_admins
      set status = v_status, role = v_text, permissions = v_perm, updated_at = now()
      where user_id = v_id;

      if v_status = 'nonaktif' then
        update public.admin_sessions
        set status = 'dipaksa_logout', is_current = false, reason = 'Dinonaktifkan oleh Super Admin'
        where admin_id = v_id and status = 'aktif';
      end if;

      perform public.admin_audit(
        case when v_status = 'nonaktif' then 'NONAKTIFKAN_ADMIN' else 'PERBARUI_ADMIN' end,
        'admin', v_id::text, null, 'Platform Nuvora',
        v_current.role || ' / ' || v_current.status, v_text || ' / ' || v_status,
        'Pembaruan akun admin/operator', 'warning'
      );
      return public.admin_admin_json(v_id);
    end if;

    if p_action = 'mark_notification_read' then
      v_bigid := (v_data ->> 'id')::bigint;
      update public.notifications
      set is_read = coalesce((v_data ->> 'is_read')::boolean, true)
      where id = v_bigid
      returning to_jsonb(notifications.*) into v_row;
      if v_row is null then
        raise exception 'NOTIFIKASI_TIDAK_DITEMUKAN' using errcode = '22023';
      end if;
      return v_row;
    end if;

    if p_action = 'mark_all_read' then
      update public.notifications set is_read = true where not is_read;
      return jsonb_build_object('ok', true);
    end if;

    if p_action = 'update_notification_prefs' then
      update public.platform_settings
      set notification_prefs = coalesce(v_data -> 'preferences', '{}'::jsonb), updated_at = now()
      where id = 1
      returning to_jsonb(platform_settings.*) into v_row;
      return jsonb_build_object('notification_prefs', coalesce(v_row -> 'notification_prefs', '{}'::jsonb));
    end if;

    if p_action = 'update_settings' then
      select * into v_current from public.platform_settings where id = 1;
      v_text := coalesce(nullif(v_data ->> 'platform_name', ''), v_current.platform_name);
      v_num := coalesce((v_data ->> 'default_ppn_rate')::numeric, v_current.default_ppn_rate);
      if v_num < 0 or v_num > 25 then
        raise exception 'PPN_TIDAK_VALID' using errcode = '22023';
      end if;
      if coalesce((v_data ->> 'free_plan_price')::numeric, v_current.free_plan_price) < 0
         or coalesce((v_data ->> 'pro_plan_price')::numeric, v_current.pro_plan_price) < 0 then
        raise exception 'HARGA_TIDAK_VALID' using errcode = '22023';
      end if;
      if coalesce((v_data ->> 'max_login_attempts')::int, v_current.max_login_attempts) < 3
         or coalesce((v_data ->> 'max_login_attempts')::int, v_current.max_login_attempts) > 10 then
        raise exception 'BATAS_LOGIN_TIDAK_VALID' using errcode = '22023';
      end if;
      if coalesce((v_data ->> 'lockout_minutes')::int, v_current.lockout_minutes) < 5
         or coalesce((v_data ->> 'lockout_minutes')::int, v_current.lockout_minutes) > 120 then
        raise exception 'DURASI_KUNCI_TIDAK_VALID' using errcode = '22023';
      end if;
      if coalesce((v_data ->> 'session_timeout_minutes')::int, v_current.session_timeout_minutes) < 15
         or coalesce((v_data ->> 'session_timeout_minutes')::int, v_current.session_timeout_minutes) > 480 then
        raise exception 'BATAS_SESI_TIDAK_VALID' using errcode = '22023';
      end if;
      v_overrides := coalesce(v_data -> 'accepted_payment_methods', v_current.accepted_payment_methods);
      if jsonb_typeof(v_overrides) <> 'array' then
        raise exception 'METODE_PEMBAYARAN_TIDAK_VALID' using errcode = '22023';
      end if;

      update public.platform_settings
      set platform_name = v_text,
          tagline = coalesce(v_data ->> 'tagline', v_current.tagline),
          support_email = coalesce(v_data ->> 'support_email', v_current.support_email),
          default_ppn_rate = v_num,
          free_plan_price = coalesce((v_data ->> 'free_plan_price')::numeric, v_current.free_plan_price),
          pro_plan_price = coalesce((v_data ->> 'pro_plan_price')::numeric, v_current.pro_plan_price),
          accepted_payment_methods = v_overrides,
          announcement_template = coalesce(v_data ->> 'announcement_template', v_current.announcement_template),
          max_login_attempts = coalesce((v_data ->> 'max_login_attempts')::int, v_current.max_login_attempts),
          lockout_minutes = coalesce((v_data ->> 'lockout_minutes')::int, v_current.lockout_minutes),
          session_timeout_minutes = coalesce((v_data ->> 'session_timeout_minutes')::int, v_current.session_timeout_minutes),
          require_2fa_for_admins = coalesce((v_data ->> 'require_2fa_for_admins')::boolean, v_current.require_2fa_for_admins),
          require_reason_for_tenant_access = coalesce((v_data ->> 'require_reason_for_tenant_access')::boolean, v_current.require_reason_for_tenant_access),
          updated_at = now()
      where id = 1
      returning to_jsonb(platform_settings.*) into v_row;

      perform public.admin_audit(
        'UBAH_PENGATURAN_PLATFORM', 'platform_settings', '1', null, 'Platform Nuvora',
        'PPN ' || v_current.default_ppn_rate || '%, Pro Rp ' || v_current.pro_plan_price,
        'PPN ' || v_num || '%, Pro Rp ' || coalesce(v_row ->> 'pro_plan_price', '0'),
        coalesce(nullif(v_reason, ''), 'Pembaruan konfigurasi platform'), 'warning'
      );
      return v_row;
    end if;
  end if;

  raise exception 'AKSI_TIDAK_DIKENAL' using errcode = '22023';
end;
$$;
revoke all on function public.admin_write(text, text, jsonb) from public, anon;
grant execute on function public.admin_write(text, text, jsonb) to authenticated;
