-- Fondasi Super Admin Nuvora: daftar tenant, kendali PPN per tenant, audit append-only.

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.platform_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (length(btrim(action)) > 0),
  tenant_id uuid references public.tenants(id) on delete set null,
  reason text not null check (length(btrim(reason)) between 3 and 500),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index platform_audit_logs_created_idx on public.platform_audit_logs (created_at desc);
create index platform_audit_logs_tenant_idx on public.platform_audit_logs (tenant_id, created_at desc);

alter table public.platform_admins enable row level security;
alter table public.platform_audit_logs enable row level security;

revoke all on table public.platform_admins, public.platform_audit_logs from public, anon, authenticated;
revoke all on sequence public.platform_audit_logs_id_seq from public, anon, authenticated;

create or replace function public.is_platform_admin()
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
  )
$$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

-- Audit log tidak bisa diubah/dihapus, termasuk oleh Super Admin.
create or replace function public.prevent_platform_audit_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'AUDIT_LOG_APPEND_ONLY' using errcode = '42501';
end;
$$;

revoke all on function public.prevent_platform_audit_mutation() from public, anon, authenticated;

create trigger platform_audit_logs_append_only
  before update or delete on public.platform_audit_logs
  for each row execute function public.prevent_platform_audit_mutation();

create trigger platform_audit_logs_no_truncate
  before truncate on public.platform_audit_logs
  for each statement execute function public.prevent_platform_audit_mutation();

-- Pemilik toko hanya boleh mengubah kolom pengaturan non-pajak.
revoke insert, update, delete on public.settings from authenticated;
grant update (outlet_name, address, phone, receipt_footer, cashier_name, accent, updated_at)
  on public.settings to authenticated;

create or replace function public.admin_list_tenants()
returns table (
  tenant_id uuid,
  tenant_name text,
  outlet_name text,
  tax_rate numeric,
  user_count bigint,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  return query
    select
      t.id,
      t.name,
      coalesce(s.outlet_name, ''),
      coalesce(s.tax_rate, 0),
      (select count(*) from public.profiles p where p.tenant_id = t.id),
      t.created_at
    from public.tenants t
    left join public.settings s on s.tenant_id = t.id
    order by t.created_at desc;
end;
$$;

revoke all on function public.admin_list_tenants() from public, anon;
grant execute on function public.admin_list_tenants() to authenticated;

create or replace function public.admin_set_tenant_tax_rate(
  p_tenant_id uuid,
  p_tax_rate numeric,
  p_reason text
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_old_rate numeric;
begin
  if not public.is_platform_admin() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;
  if p_tenant_id is null or not exists (select 1 from public.tenants t where t.id = p_tenant_id) then
    raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = '22023';
  end if;
  if p_tax_rate is null or p_tax_rate < 0 or p_tax_rate > 100 then
    raise exception 'PAJAK_TIDAK_VALID' using errcode = '22023';
  end if;
  if length(v_reason) < 3 or length(v_reason) > 500 then
    raise exception 'ALASAN_TIDAK_VALID' using errcode = '22023';
  end if;

  select s.tax_rate into v_old_rate
  from public.settings s
  where s.tenant_id = p_tenant_id;

  insert into public.settings (tenant_id, tax_rate)
  values (p_tenant_id, round(p_tax_rate, 2))
  on conflict (tenant_id) do update
    set tax_rate = excluded.tax_rate,
        updated_at = now();

  insert into public.platform_audit_logs (actor_id, action, tenant_id, reason, details)
  values (
    v_actor,
    'tenant.set_tax_rate',
    p_tenant_id,
    v_reason,
    jsonb_build_object('old_tax_rate', v_old_rate, 'new_tax_rate', round(p_tax_rate, 2))
  );

  return round(p_tax_rate, 2);
end;
$$;

revoke all on function public.admin_set_tenant_tax_rate(uuid, numeric, text) from public, anon;
grant execute on function public.admin_set_tenant_tax_rate(uuid, numeric, text) to authenticated;

create or replace function public.admin_list_audit_logs(p_limit integer default 50)
returns table (
  id bigint,
  actor_id uuid,
  action text,
  tenant_id uuid,
  tenant_name text,
  reason text,
  details jsonb,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 200));
begin
  if not public.is_platform_admin() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  return query
    select
      l.id,
      l.actor_id,
      l.action,
      l.tenant_id,
      coalesce(t.name, ''),
      l.reason,
      l.details,
      l.created_at
    from public.platform_audit_logs l
    left join public.tenants t on t.id = l.tenant_id
    order by l.created_at desc, l.id desc
    limit v_limit;
end;
$$;

revoke all on function public.admin_list_audit_logs(integer) from public, anon;
grant execute on function public.admin_list_audit_logs(integer) to authenticated;
