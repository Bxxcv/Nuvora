create table if not exists public.product_costs (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  product_id bigint not null references public.products(id) on delete cascade,
  avg_cost numeric(14, 4) not null check (avg_cost > 0),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, product_id)
);

alter table public.product_costs enable row level security;
drop policy if exists product_costs_select_owner on public.product_costs;
create policy product_costs_select_owner on public.product_costs
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.current_user_role() = 'owner');
revoke all on public.product_costs from public, anon, authenticated;
grant select on public.product_costs to authenticated;

create or replace function public.product_cost_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_role text;
  v_costs jsonb;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  select p.tenant_id, p.role into v_tenant, v_role
  from public.profiles p where p.user_id = v_uid and p.is_active limit 1;
  if v_tenant is null then raise exception 'PROFIL_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  if public.tenant_access_reason(v_uid, v_tenant) is not null then
    raise exception '%', public.tenant_access_reason(v_uid, v_tenant) using errcode = '42501';
  end if;
  if v_role <> 'owner' then
    return jsonb_build_object('can_manage', false, 'costs', '[]'::jsonb);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('product_id', c.product_id, 'avg_cost', c.avg_cost)
    order by c.product_id), '[]'::jsonb)
  into v_costs
  from public.product_costs c
  where c.tenant_id = v_tenant;
  return jsonb_build_object('can_manage', true, 'costs', v_costs);
end;
$$;
revoke all on function public.product_cost_list() from public, anon;
grant execute on function public.product_cost_list() to authenticated;

create or replace function public.product_cost_set(p_product_id bigint, p_avg_cost numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_role text;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  select p.tenant_id, p.role into v_tenant, v_role
  from public.profiles p where p.user_id = v_uid and p.is_active limit 1;
  if v_tenant is null then raise exception 'PROFIL_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  if public.tenant_access_reason(v_uid, v_tenant) is not null then
    raise exception '%', public.tenant_access_reason(v_uid, v_tenant) using errcode = '42501';
  end if;
  if v_role <> 'owner' then raise exception 'PEMILIK_SAJA' using errcode = '42501'; end if;
  if p_product_id is null or p_product_id <= 0
     or (p_avg_cost is not null and (p_avg_cost <= 0 or p_avg_cost > 999999999999)) then
    raise exception 'HARGA_BELI_TIDAK_VALID' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.products p where p.id = p_product_id and p.tenant_id = v_tenant
  ) then raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  if p_avg_cost is null then
    delete from public.product_costs c where c.tenant_id = v_tenant and c.product_id = p_product_id;
    return jsonb_build_object('product_id', p_product_id, 'avg_cost', null);
  end if;

  insert into public.product_costs (tenant_id, product_id, avg_cost, updated_at)
  values (v_tenant, p_product_id, p_avg_cost, now())
  on conflict (tenant_id, product_id) do update
    set avg_cost = excluded.avg_cost, updated_at = excluded.updated_at;
  return jsonb_build_object('product_id', p_product_id, 'avg_cost', p_avg_cost);
end;
$$;
revoke all on function public.product_cost_set(bigint, numeric) from public, anon;
grant execute on function public.product_cost_set(bigint, numeric) to authenticated;

create or replace function public.purchase_update_product_cost()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock_after numeric;
  v_stock_before numeric;
  v_old_cost numeric(14, 4);
  v_new_cost numeric(14, 4);
begin
  select p.stock into v_stock_after
  from public.products p
  where p.id = new.product_id and p.tenant_id = new.tenant_id
  for update;
  if not found then raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  select c.avg_cost into v_old_cost
  from public.product_costs c
  where c.tenant_id = new.tenant_id and c.product_id = new.product_id
  for update;
  v_stock_before := v_stock_after - new.qty;
  v_new_cost := case
    when not found or v_stock_before <= 0 then new.unit_cost
    else (v_stock_before * v_old_cost + new.total) / (v_stock_before + new.qty)
  end;
  insert into public.product_costs (tenant_id, product_id, avg_cost, updated_at)
  values (new.tenant_id, new.product_id, v_new_cost, now())
  on conflict (tenant_id, product_id) do update
    set avg_cost = excluded.avg_cost, updated_at = excluded.updated_at;
  return new;
end;
$$;
revoke all on function public.purchase_update_product_cost() from public, anon, authenticated;
drop trigger if exists purchases_update_product_cost on public.purchases;
create trigger purchases_update_product_cost
  after insert on public.purchases
  for each row execute function public.purchase_update_product_cost();

revoke select on public.transactions from authenticated;
grant select (
  id, tenant_id, invoice, customer_name, subtotal, discount, tax, total, payment_method, status,
  payment_status, cash_received, change_amount, trx_date, trx_time, idempotency_key, stock_flag,
  created_by, created_at, verified_at, verified_by, shift_id, occurred_at, received_at,
  client_invoice_no, device_id, sync_flags, client_meta
) on public.transactions to authenticated;

create or replace function public.pos_transaction_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_role text;
  v_transactions jsonb;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  select p.tenant_id, p.role into v_tenant, v_role
  from public.profiles p where p.user_id = v_uid and p.is_active limit 1;
  if v_tenant is null then raise exception 'PROFIL_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  if public.tenant_access_reason(v_uid, v_tenant) is not null then
    raise exception '%', public.tenant_access_reason(v_uid, v_tenant) using errcode = '42501';
  end if;
  if not public.current_user_has_kasir_access() then
    raise exception 'AKSES_KASIR_DITOLAK' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(
    case when v_role = 'owner' then to_jsonb(t)
      else (to_jsonb(t) - 'items') || jsonb_build_object('items', (
        select coalesce(jsonb_agg(item.value - 'unit_cost' - 'cogs' order by item.ordinality), '[]'::jsonb)
        from jsonb_array_elements(t.items) with ordinality as item(value, ordinality)
      ))
    end order by t.created_at desc
  ), '[]'::jsonb)
  into v_transactions
  from public.transactions t
  where t.tenant_id = v_tenant;
  return jsonb_build_object('transactions', v_transactions);
end;
$$;
revoke all on function public.pos_transaction_list() from public, anon;
grant execute on function public.pos_transaction_list() to authenticated;

create or replace function public.sale_after_insert(p_tenant uuid, p_transaction_id bigint, p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shift uuid;
  v_device text := coalesce(p_payload ->> 'device_id', '');
  v_occurred timestamptz;
  v_tx public.transactions%rowtype;
  v_item jsonb;
  v_item_index bigint;
  v_recipe record;
  v_ing public.ingredients%rowtype;
  v_needed numeric(18, 3);
  v_key text;
  v_unit_cost numeric(14, 4);
  v_line_cogs numeric(14, 4);
  v_cost_known boolean;
  v_has_recipe boolean;
  v_is_pro boolean;
  v_cost_map jsonb := '{}'::jsonb;
begin
  begin
    v_shift := nullif(p_payload -> 'meta' ->> 'shift_id', '')::uuid;
    v_occurred := coalesce(nullif(p_payload ->> 'occurred_at', '')::timestamptz, now());
  exception when others then
    v_shift := null;
    v_occurred := now();
  end;

  if v_shift is null and length(btrim(v_device)) > 0 then
    select s.id into v_shift from public.cash_shifts s
    where s.tenant_id = p_tenant and s.device_id = v_device
      and s.opened_at <= v_occurred
      and (s.closed_at is null or v_occurred <= s.closed_at)
    order by s.opened_at desc limit 1;
  end if;
  if v_shift is not null and exists (
    select 1 from public.cash_shifts s where s.id = v_shift and s.tenant_id = p_tenant
  ) then
    update public.transactions set shift_id = v_shift
    where id = p_transaction_id and tenant_id = p_tenant and shift_id is null;
  end if;

  select * into v_tx from public.transactions t
  where t.id = p_transaction_id and t.tenant_id = p_tenant;
  if not found or v_tx.payment_status <> 'lunas' then return; end if;
  v_is_pro := public.tenant_has_pro_plan(p_tenant);

  for v_item, v_item_index in
    select item.value, item.ordinality
    from jsonb_array_elements(v_tx.items) with ordinality as item(value, ordinality)
  loop
    v_line_cogs := null;
    v_unit_cost := null;
    v_cost_known := true;
    select exists (
      select 1 from public.recipe_items r
      where r.tenant_id = p_tenant and r.product_id = (v_item->>'product_id')::bigint
    ) and v_is_pro into v_has_recipe;

    if v_has_recipe then
      v_line_cogs := 0;
      for v_recipe in
        select r.ingredient_id, r.qty_base from public.recipe_items r
        where r.tenant_id = p_tenant and r.product_id = (v_item->>'product_id')::bigint
      loop
        v_needed := v_recipe.qty_base * (v_item->>'qty')::integer;
        v_key := 'ing-sale:' || p_transaction_id::text || ':' || v_recipe.ingredient_id::text;
        select * into v_ing from public.ingredients i
        where i.id = v_recipe.ingredient_id and i.tenant_id = p_tenant
        for update;
        if not found then
          v_cost_known := false;
          continue;
        end if;
        if v_ing.avg_cost <= 0 then v_cost_known := false; end if;
        if not exists (select 1 from public.ingredient_movements m
            where m.tenant_id = p_tenant and m.idempotency_key = v_key) then
          insert into public.ingredient_movements
            (tenant_id, ingredient_id, delta_base, reason, actor_id, ref_type, ref_id, idempotency_key)
          values (p_tenant, v_recipe.ingredient_id, -v_needed, 'sale', v_tx.created_by,
            'sale', p_transaction_id::text, v_key);
          update public.ingredients set stock_base = stock_base - v_needed
          where id = v_recipe.ingredient_id and tenant_id = p_tenant;
        end if;
        v_line_cogs := v_line_cogs + v_needed * v_ing.avg_cost;
      end loop;
      if v_cost_known then
        v_unit_cost := v_line_cogs / (v_item->>'qty')::integer;
      else
        v_line_cogs := null;
      end if;
    else
      select c.avg_cost into v_unit_cost
      from public.product_costs c
      where c.tenant_id = p_tenant and c.product_id = (v_item->>'product_id')::bigint;
      if found then
        v_line_cogs := v_unit_cost * (v_item->>'qty')::integer;
      end if;
    end if;
    v_cost_map := v_cost_map || jsonb_build_object(v_item_index::text,
      jsonb_build_object('unit_cost', v_unit_cost, 'cogs', v_line_cogs));
  end loop;

  update public.transactions set items = (
    select jsonb_agg(
      coalesce(elem, '{}'::jsonb)
        || jsonb_build_object(
          'unit_cost', v_cost_map -> (ordinality::text) -> 'unit_cost',
          'cogs', v_cost_map -> (ordinality::text) -> 'cogs')
      order by ordinality)
    from jsonb_array_elements(items) with ordinality as e(elem, ordinality)
    where id = p_transaction_id
  ) where id = p_transaction_id and tenant_id = p_tenant;
exception when others then
  null;
end;
$$;
revoke all on function public.sale_after_insert(uuid, bigint, jsonb) from public, anon, authenticated;

create or replace function public.cash_shift_components(p_shift_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_active boolean;
  v_shift public.cash_shifts%rowtype;
  v_sales numeric(14, 0);
  v_voids numeric(14, 0);
  v_in numeric(14, 0);
  v_out numeric(14, 0);
  v_kasbon_in numeric(14, 0);
  v_end timestamptz;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  select p.tenant_id, p.is_active into v_tenant, v_active
  from public.profiles p where p.user_id = v_uid limit 1;
  if v_tenant is null then raise exception 'PROFIL_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  if not coalesce(v_active, false) then raise exception 'AKUN_NONAKTIF' using errcode = '42501'; end if;
  if public.tenant_access_reason(v_uid, v_tenant) is not null then
    raise exception '%', public.tenant_access_reason(v_uid, v_tenant) using errcode = '42501';
  end if;
  if not public.current_user_has_kasir_access() then
    raise exception 'AKSES_KASIR_DITOLAK' using errcode = '42501';
  end if;

  select * into v_shift from public.cash_shifts s
  where s.id = p_shift_id and s.tenant_id = v_tenant;
  if not found then raise exception 'SHIFT_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  v_end := coalesce(v_shift.closed_at, now());

  select coalesce(sum(t.total), 0) into v_sales
  from public.transactions t
  where t.tenant_id = v_shift.tenant_id and t.payment_method = 'Tunai' and t.payment_status = 'lunas'
    and ((t.shift_id = v_shift.id)
      or (t.shift_id is null and t.device_id = v_shift.device_id
          and coalesce(t.occurred_at, t.received_at, t.created_at) >= v_shift.opened_at
          and coalesce(t.occurred_at, t.received_at, t.created_at) <= v_end));

  select coalesce(sum(x.amount), 0) into v_voids
  from public.void_transactions x
  where x.tenant_id = v_shift.tenant_id and x.payment_method = 'Tunai'
    and x.device_id = v_shift.device_id
    and x.created_at >= v_shift.opened_at and x.created_at <= v_end;

  select
    coalesce(sum(m.amount) filter (where m.kind in ('in', 'correction_in')), 0),
    coalesce(sum(m.amount) filter (where m.kind in ('out', 'purchase_out', 'expense_out', 'payroll_out', 'correction_out')), 0)
  into v_in, v_out
  from public.cash_movements m
  where m.shift_id = v_shift.id and m.created_at <= v_end;

  select coalesce(sum(p.amount), 0) into v_kasbon_in
  from public.debt_payments p
  where p.tenant_id = v_shift.tenant_id and p.method = 'Tunai'
    and ((p.shift_id = v_shift.id)
      or (p.shift_id is null and p.device_id = v_shift.device_id
          and p.created_at >= v_shift.opened_at and p.created_at <= v_end));

  return jsonb_build_object(
    'opening_cash', v_shift.opening_cash,
    'cash_sales', v_sales,
    'kasbon_cash_in', v_kasbon_in,
    'void_cash_out', v_voids,
    'cash_in', v_in,
    'cash_out', v_out,
    'expected_cash', v_shift.opening_cash + v_sales + v_kasbon_in - v_voids + v_in - v_out
  );
end;
$$;
revoke all on function public.cash_shift_components(uuid) from public, anon, authenticated;
grant execute on function public.cash_shift_components(uuid) to authenticated;
