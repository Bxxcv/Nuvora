-- Paket Free/Pro disetujui owner 25 Des 2026:
-- Free: 3 pengguna (pemilik + 2 kasir), struk standar dengan watermark Nuvora.
-- Pro: pengguna tanpa batas, custom struk, pengeluaran/pembelian/laba.

create or replace function public.tenant_has_pro_plan(p_tenant uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select m.plan = 'Pro'
    from public.tenant_admin_meta m
    where m.tenant_id = p_tenant
  ), false);
$$;
revoke all on function public.tenant_has_pro_plan(uuid) from public, anon, authenticated;

create or replace function public.current_tenant_is_pro()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select m.plan = 'Pro'
    from public.profiles p
    join public.tenant_admin_meta m on m.tenant_id = p.tenant_id
    where p.user_id = auth.uid()
    limit 1
  ), false);
$$;
revoke all on function public.current_tenant_is_pro() from public, anon;
grant execute on function public.current_tenant_is_pro() to authenticated;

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

  select count(*) into v_count
  from public.profiles p
  where p.tenant_id = new.tenant_id;

  if v_count >= 3 then
    raise exception 'BATAS_PENGGUNA_TERCAPAI' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_plan_user_limit() from public, anon, authenticated;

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

  v_limit := case when v_plan = 'Pro' then null else 3 end;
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
      'batas_pengguna', v_limit
    )
  );
end;
$$;

alter table public.settings
  add column if not exists receipt_logo_url text not null default '';

create or replace function public.enforce_plan_receipt_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
    and not public.tenant_has_pro_plan(new.tenant_id)
    and (
      new.receipt_header is distinct from old.receipt_header
      or new.receipt_footer is distinct from old.receipt_footer
      or new.receipt_logo_url is distinct from old.receipt_logo_url
      or new.receipt_show_logo is distinct from old.receipt_show_logo
      or new.receipt_show_address is distinct from old.receipt_show_address
      or new.receipt_show_phone is distinct from old.receipt_show_phone
      or new.receipt_show_cashier is distinct from old.receipt_show_cashier
      or new.receipt_show_customer is distinct from old.receipt_show_customer
      or new.receipt_show_footer is distinct from old.receipt_show_footer
      or new.receipt_show_powered_by is distinct from old.receipt_show_powered_by
    )
  then
    raise exception 'FITUR_PRO_SAJA' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_plan_receipt_settings() from public, anon, authenticated;

drop trigger if exists settings_enforce_plan_receipt on public.settings;
create trigger settings_enforce_plan_receipt
  before update on public.settings
  for each row execute function public.enforce_plan_receipt_settings();

create or replace function public.enforce_pro_expense_purchase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tenant_has_pro_plan(new.tenant_id) then
    raise exception 'FITUR_PRO_SAJA' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_pro_expense_purchase() from public, anon, authenticated;

drop trigger if exists expenses_enforce_pro_plan on public.expenses;
create trigger expenses_enforce_pro_plan
  before insert on public.expenses
  for each row execute function public.enforce_pro_expense_purchase();

drop trigger if exists purchases_enforce_pro_plan on public.purchases;
create trigger purchases_enforce_pro_plan
  before insert on public.purchases
  for each row execute function public.enforce_pro_expense_purchase();

create or replace function public.panel_expense_delete(p_expense_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid;
  v_id bigint;
begin
  v_tenant := public.panel_owner_tenant();
  if not public.tenant_has_pro_plan(v_tenant) then
    raise exception 'FITUR_PRO_SAJA' using errcode = '42501';
  end if;
  if p_expense_id is null or p_expense_id <= 0 then
    raise exception 'PENGELUARAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  delete from public.expenses e
  where e.id = p_expense_id and e.tenant_id = v_tenant
  returning e.id into v_id;

  if v_id is null then
    raise exception 'PENGELUARAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  return jsonb_build_object('id', v_id);
end;
$$;
revoke all on function public.panel_expense_delete(bigint) from public, anon;
grant execute on function public.panel_expense_delete(bigint) to authenticated;

create or replace function public.panel_finance_overview(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant uuid;
  v_sales numeric(14, 0);
  v_expense_total numeric(14, 0);
  v_purchase_total numeric(14, 0);
  v_expenses_json jsonb;
  v_purchases_json jsonb;
  v_products_json jsonb;
begin
  v_tenant := public.panel_owner_tenant();
  if not public.tenant_has_pro_plan(v_tenant) then
    raise exception 'FITUR_PRO_SAJA' using errcode = '42501';
  end if;

  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023';
  end if;

  select coalesce(sum(t.total), 0)
  into v_sales
  from public.transactions t
  where t.tenant_id = v_tenant
    and t.payment_status = 'lunas'
    and t.trx_date between p_from and p_to;

  select coalesce(sum(e.amount), 0)
  into v_expense_total
  from public.expenses e
  where e.tenant_id = v_tenant
    and e.expense_date between p_from and p_to;

  select coalesce(sum(p.total), 0)
  into v_purchase_total
  from public.purchases p
  where p.tenant_id = v_tenant
    and p.purchase_date between p_from and p_to;

  select coalesce(
    jsonb_agg((to_jsonb(x) - 'tenant_id' - 'idempotency_key' - 'created_by') order by x.expense_date desc, x.created_at desc),
    '[]'::jsonb
  )
  into v_expenses_json
  from (
    select e.*
    from public.expenses e
    where e.tenant_id = v_tenant
    order by e.expense_date desc, e.created_at desc
    limit 200
  ) x;

  select coalesce(
    jsonb_agg((to_jsonb(x) - 'tenant_id' - 'idempotency_key' - 'created_by') order by x.purchase_date desc, x.created_at desc),
    '[]'::jsonb
  )
  into v_purchases_json
  from (
    select p.*
    from public.purchases p
    where p.tenant_id = v_tenant
    order by p.purchase_date desc, p.created_at desc
    limit 200
  ) x;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('id', p.id, 'name', p.name, 'stock', p.stock, 'unit', p.unit)
      order by p.name
    ),
    '[]'::jsonb
  )
  into v_products_json
  from public.products p
  where p.tenant_id = v_tenant;

  return jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'summary', jsonb_build_object(
      'sales', v_sales,
      'expenses', v_expense_total,
      'purchases', v_purchase_total,
      'profit', v_sales - v_expense_total
    ),
    'expenses', v_expenses_json,
    'purchases', v_purchases_json,
    'products', v_products_json
  );
end;
$$;
revoke all on function public.panel_finance_overview(date, date) from public, anon;
grant execute on function public.panel_finance_overview(date, date) to authenticated;

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public)
    values ('receipt-logos', 'receipt-logos', true)
    on conflict (id) do nothing;
  end if;
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists receipt_logos_select on storage.objects';
    execute 'drop policy if exists receipt_logos_insert on storage.objects';
    execute 'drop policy if exists receipt_logos_update on storage.objects';
    execute 'drop policy if exists receipt_logos_delete on storage.objects';
    execute $p$create policy receipt_logos_select on storage.objects
      for select to authenticated
      using (bucket_id = 'receipt-logos' and split_part(name, '/', 1) = public.current_tenant_id()::text)$p$;
    execute $p$create policy receipt_logos_insert on storage.objects
      for insert to authenticated
      with check (
        bucket_id = 'receipt-logos'
        and split_part(name, '/', 1) = public.current_tenant_id()::text
        and public.current_user_role() = 'owner'
        and public.current_tenant_is_pro()
      )$p$;
    execute $p$create policy receipt_logos_update on storage.objects
      for update to authenticated
      using (
        bucket_id = 'receipt-logos'
        and split_part(name, '/', 1) = public.current_tenant_id()::text
        and public.current_user_role() = 'owner'
        and public.current_tenant_is_pro()
      )
      with check (
        bucket_id = 'receipt-logos'
        and split_part(name, '/', 1) = public.current_tenant_id()::text
        and public.current_user_role() = 'owner'
        and public.current_tenant_is_pro()
      )$p$;
    execute $p$create policy receipt_logos_delete on storage.objects
      for delete to authenticated
      using (
        bucket_id = 'receipt-logos'
        and split_part(name, '/', 1) = public.current_tenant_id()::text
        and public.current_user_role() = 'owner'
        and public.current_tenant_is_pro()
      )$p$;
  end if;
end $$;

alter table public.platform_settings
  alter column pro_plan_price set default 399000;
update public.platform_settings
set pro_plan_price = 399000
where id = 1 and pro_plan_price is distinct from 399000;
