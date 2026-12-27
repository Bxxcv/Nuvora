-- Batas paket v1 (docs/specs/00-index.md): Free = pemilik + 5 karyawan aktif (total 6 akun aktif).
-- Karyawan nonaktif tidak dihitung; mengaktifkan kembali dicek batasnya.
-- Free juga maks 20 produk berdiskon aktif; Pro tanpa batas. Data lama tidak dihapus saat turun paket.

create or replace function public.enforce_plan_user_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_count integer;
begin
  perform 1 from public.tenants t where t.id = new.tenant_id for update;
  select coalesce(m.plan, 'Gratis') into v_plan
  from public.tenant_admin_meta m
  where m.tenant_id = new.tenant_id;
  v_plan := coalesce(v_plan, 'Gratis');
  if v_plan = 'Pro' then
    return new;
  end if;

  if not coalesce(new.is_active, false) then
    return new;
  end if;

  select count(*) into v_count
  from public.profiles p
  where p.tenant_id = new.tenant_id
    and p.user_id is distinct from new.user_id
    and coalesce(p.is_active, false);

  if v_count >= 6 then
    raise exception 'BATAS_PENGGUNA_TERCAPAI' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_plan_user_limit() from public, anon, authenticated;

drop trigger if exists profiles_enforce_plan_user_limit on public.profiles;
create trigger profiles_enforce_plan_user_limit
  before insert or update of is_active, tenant_id on public.profiles
  for each row execute function public.enforce_plan_user_limit();

create or replace function public.enforce_discount_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_count integer;
  v_new_active boolean;
begin
  v_new_active := coalesce(new.discount_percent, 0) > 0
    or (new.discount_type = 'nominal' and coalesce(new.discount_nominal, 0) > 0);
  if not v_new_active then
    return new;
  end if;

  select coalesce(m.plan, 'Gratis') into v_plan
  from public.tenant_admin_meta m
  where m.tenant_id = new.tenant_id;
  if coalesce(v_plan, 'Gratis') = 'Pro' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext('diskon_limit:' || new.tenant_id::text));

  select count(*) into v_count
  from public.products p
  where p.tenant_id = new.tenant_id
    and p.id is distinct from new.id
    and (coalesce(p.discount_percent, 0) > 0
      or (p.discount_type = 'nominal' and coalesce(p.discount_nominal, 0) > 0));

  if v_count >= 20 then
    raise exception 'BATAS_DISKON_TERCAPAI' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_discount_limit() from public, anon, authenticated;

drop trigger if exists products_enforce_discount_limit on public.products;
create trigger products_enforce_discount_limit
  before insert or update of discount_percent, discount_type, discount_nominal on public.products
  for each row execute function public.enforce_discount_limit();

-- Batas pengguna yang dilaporkan ke panel: Free = 6 akun aktif (pemilik + 5 karyawan).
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

  v_limit := case when v_plan = 'Pro' then null else 6 end;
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
      'batas_pengguna', v_limit,
      'batas_diskon', case when v_plan = 'Pro' then null else 20 end
    )
  );
end;
$$;
