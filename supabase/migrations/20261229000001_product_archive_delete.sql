-- Hapus produk (Backlog Batch 1): produk yang pernah terjual atau dipakai resep diarsipkan,
-- sisanya dihapus permanen. Laporan/transaksi lama dan ledger stok tidak diubah.

alter table public.products
  add column if not exists archived_at timestamptz;

create index if not exists products_active_tenant_idx
  on public.products (tenant_id, name) where archived_at is null;

create or replace function public.product_delete_preview(p_product_id bigint)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_prod public.products%rowtype;
  v_sold boolean := false;
  v_recipe boolean := false;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  select p.tenant_id into v_tenant from public.profiles p where p.user_id = v_uid limit 1;
  if v_tenant is null then raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  select * into v_prod
  from public.products p
  where p.id = p_product_id and p.tenant_id = v_tenant;
  if not found then raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  select exists (
    select 1
    from public.transactions t
    where t.tenant_id = v_tenant
      and jsonb_typeof(t.items) = 'array'
      and exists (
        select 1
        from jsonb_array_elements(t.items) item
        where coalesce(item->>'product_id', '') = p_product_id::text
      )
  ) into v_sold;
  select exists (
    select 1 from public.recipe_items r
    where r.tenant_id = v_tenant and r.product_id = p_product_id
  ) into v_recipe;

  return jsonb_build_object(
    'id', v_prod.id,
    'name', v_prod.name,
    'image', v_prod.image,
    'sold', v_sold,
    'used_in_recipe', v_recipe,
    'action', case when v_sold or v_recipe then 'archive' else 'delete' end,
    'already_archived', v_prod.archived_at is not null
  );
end;
$$;
revoke all on function public.product_delete_preview(bigint) from public, anon, authenticated;
grant execute on function public.product_delete_preview(bigint) to authenticated;

create or replace function public.product_delete(p_product_id bigint)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_prod public.products%rowtype;
  v_sold boolean := false;
  v_recipe boolean := false;
  v_action text;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  select p.tenant_id into v_tenant from public.profiles p where p.user_id = v_uid limit 1;
  if v_tenant is null then raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  select * into v_prod
  from public.products p
  where p.id = p_product_id and p.tenant_id = v_tenant
  for update;
  if not found then raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  if v_prod.archived_at is not null then
    v_action := 'archive';
  else
    select exists (
      select 1
      from public.transactions t
      where t.tenant_id = v_tenant
        and jsonb_typeof(t.items) = 'array'
        and exists (
          select 1
          from jsonb_array_elements(t.items) item
          where coalesce(item->>'product_id', '') = p_product_id::text
        )
    ) into v_sold;
    select exists (
      select 1 from public.recipe_items r
      where r.tenant_id = v_tenant and r.product_id = p_product_id
    ) into v_recipe;

    if v_sold or v_recipe then
      v_action := 'archive';
      update public.products
      set archived_at = now(), image = ''
      where id = p_product_id and tenant_id = v_tenant;
    else
      v_action := 'delete';
      delete from public.products
      where id = p_product_id and tenant_id = v_tenant;
    end if;
  end if;

  return jsonb_build_object(
    'id', v_prod.id,
    'name', v_prod.name,
    'image', v_prod.image,
    'sold', v_sold,
    'used_in_recipe', v_recipe,
    'action', v_action
  );
end;
$$;
revoke all on function public.product_delete(bigint) from public, anon, authenticated;
grant execute on function public.product_delete(bigint) to authenticated;

-- Produk arsip tidak dihitung ke batas produk/diskon paket Gratis.
create or replace function public.enforce_product_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text := 'Gratis';
  v_count integer := 0;
begin
  select coalesce(m.plan, 'Gratis') into v_plan
  from public.tenant_admin_meta m
  where m.tenant_id = new.tenant_id;

  if coalesce(v_plan, 'Gratis') = 'Pro' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext('produk_limit:' || new.tenant_id::text));

  select count(*) into v_count
  from public.products
  where tenant_id = new.tenant_id and archived_at is null;

  if v_count >= 1000 then
    raise exception 'Batas paket Gratis: maksimal 1000 produk. Upgrade ke Pro untuk menambah produk.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;
revoke all on function public.enforce_product_limit() from public, anon, authenticated;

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
    and p.archived_at is null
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

-- Payload panel: jumlah produk aktif hanya menghitung yang belum diarsipkan.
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
  where p.tenant_id = p_tenant and p.archived_at is null;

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
revoke all on function public.panel_context_payload(uuid) from public, anon;
grant execute on function public.panel_context_payload(uuid) to authenticated;
