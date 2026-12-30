alter table public.expenses
  add column if not exists money_source text not null default 'pemilik'
    check (money_source in ('laci', 'pemilik')),
  add column if not exists shift_id uuid references public.cash_shifts(id) on delete set null;

alter table public.purchases
  add column if not exists money_source text not null default 'pemilik'
    check (money_source in ('laci', 'pemilik')),
  add column if not exists shift_id uuid references public.cash_shifts(id) on delete set null;

alter table public.cash_movements drop constraint if exists cash_movements_kind_check;
alter table public.cash_movements
  add constraint cash_movements_kind_check
  check (kind in ('in', 'out', 'purchase_out', 'expense_out', 'payroll_out', 'correction_in', 'correction_out'));

create or replace function public.pos_finance_tenant()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_active boolean;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  if not public.current_user_has_purchase_access() then
    raise exception 'PEMBELIAN_DITOLAK' using errcode = '42501';
  end if;

  select p.tenant_id, p.is_active
  into v_tenant, v_active
  from public.profiles p where p.user_id = v_uid limit 1;
  if v_tenant is null then raise exception 'PROFIL_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  if not coalesce(v_active, false) then raise exception 'AKUN_NONAKTIF' using errcode = '42501'; end if;

  if public.tenant_access_reason(v_uid, v_tenant) is not null then
    raise exception '%', public.tenant_access_reason(v_uid, v_tenant) using errcode = '42501';
  end if;
  if not public.tenant_has_pro_plan(v_tenant) then
    raise exception 'FITUR_PRO_SAJA' using errcode = '42501';
  end if;
  return v_tenant;
end;
$$;
revoke all on function public.pos_finance_tenant() from public, anon, authenticated;

drop policy if exists expenses_select_owner on public.expenses;
create policy expenses_select_owner_or_own_today on public.expenses
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (
      public.current_user_role() = 'owner'
      or (
        public.current_user_has_purchase_access()
        and created_by = auth.uid()
        and expense_date = (now() at time zone 'Asia/Jakarta')::date
      )
    )
  );

drop policy if exists purchases_select_owner on public.purchases;
create policy purchases_select_owner_or_own_today on public.purchases
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (
      public.current_user_role() = 'owner'
      or (
        public.current_user_has_purchase_access()
        and created_by = auth.uid()
        and purchase_date = (now() at time zone 'Asia/Jakarta')::date
      )
    )
  );

create or replace function public.panel_expense_create(idempotency_key text, payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_key text := btrim(coalesce(idempotency_key, ''));
  v_payload jsonb := coalesce(payload, '{}'::jsonb);
  v_raw text;
  v_date date;
  v_category text;
  v_description text;
  v_paid_to text;
  v_amount numeric(14, 0);
  v_note text;
  v_source text;
  v_shift public.cash_shifts%rowtype;
  v_hash text;
  v_inserted integer := 0;
  v_existing_hash text;
  v_existing_actor uuid;
  v_expense public.expenses%rowtype;
begin
  v_tenant := public.pos_finance_tenant();
  if v_key = '' or length(v_key) > 200 then
    raise exception 'IDEMPOTENCY_KEY_KOSONG' using errcode = '22023';
  end if;
  if jsonb_typeof(v_payload) <> 'object' then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  v_raw := btrim(coalesce(v_payload->>'expense_date', ''));
  if v_raw = '' then
    v_date := (now() at time zone 'Asia/Jakarta')::date;
  else
    begin v_date := v_raw::date;
    exception when others then raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023'; end;
  end if;
  if public.current_user_role() = 'employee'
     and v_date <> (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023';
  end if;

  v_category := btrim(coalesce(v_payload->>'category', ''));
  if v_category not in ('gaji_lembur', 'servis_alat', 'sewa', 'lain') then
    raise exception 'KATEGORI_TIDAK_VALID' using errcode = '22023';
  end if;
  v_description := btrim(coalesce(v_payload->>'description', ''));
  if length(v_description) < 1 or length(v_description) > 200 then
    raise exception 'KETERANGAN_TIDAK_VALID' using errcode = '22023';
  end if;
  v_paid_to := btrim(coalesce(v_payload->>'paid_to', ''));
  if length(v_paid_to) > 120 then raise exception 'DATA_TIDAK_VALID' using errcode = '22023'; end if;

  v_raw := btrim(coalesce(v_payload->>'amount', ''));
  if v_raw !~ '^[0-9]{1,14}$' then raise exception 'NOMINAL_TIDAK_VALID' using errcode = '22023'; end if;
  v_amount := v_raw::numeric;
  if v_amount <= 0 then raise exception 'NOMINAL_TIDAK_VALID' using errcode = '22023'; end if;

  v_note := btrim(coalesce(v_payload->>'note', ''));
  if length(v_note) > 500 then raise exception 'DATA_TIDAK_VALID' using errcode = '22023'; end if;
  v_source := coalesce(nullif(v_payload->>'money_source', ''), 'pemilik');
  if v_source not in ('laci', 'pemilik') then raise exception 'SUMBER_UANG_TIDAK_VALID' using errcode = '22023'; end if;

  v_hash := md5(
    'expense|' || v_tenant::text || '|' || v_date::text || '|' || v_category || '|' ||
    v_description || '|' || v_paid_to || '|' || v_amount::text || '|' || v_note ||
    case when v_payload ? 'money_source' then '|money_source=' || v_source else '' end
  );
  insert into public.operation_idempotency (tenant_id, actor_id, operation, idempotency_key, request_hash)
  values (v_tenant, v_uid, 'expense.create', v_key, v_hash)
  on conflict (tenant_id, operation, idempotency_key) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select o.request_hash, o.actor_id into v_existing_hash, v_existing_actor
    from public.operation_idempotency o
    where o.tenant_id = v_tenant and o.operation = 'expense.create' and o.idempotency_key = v_key;
    if v_existing_hash is distinct from v_hash or v_existing_actor is distinct from v_uid then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    select e.* into v_expense from public.expenses e
    where e.tenant_id = v_tenant and e.idempotency_key = v_key;
    if not found then raise exception 'PENGELUARAN_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
    return to_jsonb(v_expense) - 'tenant_id' - 'idempotency_key' - 'created_by';
  end if;

  if v_source = 'laci' then
    if nullif(v_payload->>'shift_id', '') is not null then
      select * into v_shift from public.cash_shifts s
      where s.id = (v_payload->>'shift_id')::uuid and s.tenant_id = v_tenant and s.status = 'open';
    elsif nullif(btrim(coalesce(v_payload->>'device_id', '')), '') is not null then
      select * into v_shift from public.cash_shifts s
      where s.tenant_id = v_tenant and s.device_id = btrim(v_payload->>'device_id') and s.status = 'open';
    end if;
    if not found then raise exception 'SHIFT_TIDAK_TERBUKA' using errcode = 'P0001'; end if;
  end if;

  insert into public.expenses (
    tenant_id, expense_date, category, description, paid_to, amount, note,
    idempotency_key, created_by, money_source, shift_id
  ) values (
    v_tenant, v_date, v_category, v_description, v_paid_to, v_amount, v_note,
    v_key, v_uid, v_source, case when v_source = 'laci' then v_shift.id else null end
  ) returning * into v_expense;

  if v_source = 'laci' then
    insert into public.cash_movements (tenant_id, shift_id, kind, amount, reason, idempotency_key, created_by)
    values (v_tenant, v_shift.id, 'expense_out', v_amount, 'Pengeluaran: ' || v_description, 'expense-cash:' || v_key, v_uid)
    on conflict (tenant_id, idempotency_key) where idempotency_key <> '' do nothing;
  end if;
  return to_jsonb(v_expense) - 'tenant_id' - 'idempotency_key' - 'created_by';
end;
$$;
revoke all on function public.panel_expense_create(text, jsonb) from public, anon;
grant execute on function public.panel_expense_create(text, jsonb) to authenticated;

create or replace function public.panel_purchase_create(idempotency_key text, payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_key text := btrim(coalesce(idempotency_key, ''));
  v_payload jsonb := coalesce(payload, '{}'::jsonb);
  v_raw text;
  v_product_id bigint;
  v_qty integer;
  v_unit_cost numeric(14, 0);
  v_total numeric(14, 0);
  v_date date;
  v_supplier text;
  v_note text;
  v_source text;
  v_shift public.cash_shifts%rowtype;
  v_hash text;
  v_inserted integer := 0;
  v_existing_hash text;
  v_existing_actor uuid;
  v_product public.products%rowtype;
  v_purchase public.purchases%rowtype;
  v_next bigint;
begin
  v_tenant := public.pos_finance_tenant();
  if v_key = '' or length(v_key) > 200 then raise exception 'IDEMPOTENCY_KEY_KOSONG' using errcode = '22023'; end if;
  if jsonb_typeof(v_payload) <> 'object' then raise exception 'DATA_TIDAK_VALID' using errcode = '22023'; end if;

  v_raw := btrim(coalesce(v_payload->>'product_id', ''));
  if v_raw !~ '^[0-9]{1,18}$' then raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  v_product_id := v_raw::bigint;
  v_raw := btrim(coalesce(v_payload->>'qty', ''));
  if v_raw !~ '^[0-9]{1,10}$' or v_raw::numeric < 1 or v_raw::numeric > 2147483647 then
    raise exception 'JUMLAH_TIDAK_VALID' using errcode = '22023';
  end if;
  v_qty := v_raw::integer;
  v_raw := btrim(coalesce(v_payload->>'unit_cost', ''));
  if v_raw !~ '^[0-9]{1,14}$' then raise exception 'HARGA_BELI_TIDAK_VALID' using errcode = '22023'; end if;
  v_unit_cost := v_raw::numeric;
  if v_unit_cost <= 0 then raise exception 'HARGA_BELI_TIDAK_VALID' using errcode = '22023'; end if;
  v_total := v_unit_cost * v_qty;
  if v_total > 99999999999999::numeric then raise exception 'NOMINAL_TIDAK_VALID' using errcode = '22023'; end if;

  v_raw := btrim(coalesce(v_payload->>'purchase_date', ''));
  if v_raw = '' then
    v_date := (now() at time zone 'Asia/Jakarta')::date;
  else
    begin v_date := v_raw::date;
    exception when others then raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023'; end;
  end if;
  if public.current_user_role() = 'employee'
     and v_date <> (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023';
  end if;
  v_supplier := btrim(coalesce(v_payload->>'supplier', ''));
  if length(v_supplier) > 120 then raise exception 'DATA_TIDAK_VALID' using errcode = '22023'; end if;
  v_note := btrim(coalesce(v_payload->>'note', ''));
  if length(v_note) > 500 then raise exception 'DATA_TIDAK_VALID' using errcode = '22023'; end if;
  v_source := coalesce(nullif(v_payload->>'money_source', ''), 'pemilik');
  if v_source not in ('laci', 'pemilik') then raise exception 'SUMBER_UANG_TIDAK_VALID' using errcode = '22023'; end if;

  v_hash := md5(
    'purchase|' || v_tenant::text || '|' || v_product_id::text || '|' || v_qty::text || '|' ||
    v_unit_cost::text || '|' || v_date::text || '|' || v_supplier || '|' || v_note ||
    case when v_payload ? 'money_source' then '|money_source=' || v_source else '' end
  );
  insert into public.operation_idempotency (tenant_id, actor_id, operation, idempotency_key, request_hash)
  values (v_tenant, v_uid, 'stock.purchase', v_key, v_hash)
  on conflict (tenant_id, operation, idempotency_key) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select o.request_hash, o.actor_id into v_existing_hash, v_existing_actor
    from public.operation_idempotency o
    where o.tenant_id = v_tenant and o.operation = 'stock.purchase' and o.idempotency_key = v_key;
    if v_existing_hash is distinct from v_hash or v_existing_actor is distinct from v_uid then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    select p.* into v_purchase from public.purchases p
    where p.tenant_id = v_tenant and p.idempotency_key = v_key;
    if not found then raise exception 'PEMBELIAN_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
    return to_jsonb(v_purchase) - 'tenant_id' - 'idempotency_key' - 'created_by';
  end if;

  if v_source = 'laci' then
    if nullif(v_payload->>'shift_id', '') is not null then
      select * into v_shift from public.cash_shifts s
      where s.id = (v_payload->>'shift_id')::uuid and s.tenant_id = v_tenant and s.status = 'open';
    elsif nullif(btrim(coalesce(v_payload->>'device_id', '')), '') is not null then
      select * into v_shift from public.cash_shifts s
      where s.tenant_id = v_tenant and s.device_id = btrim(v_payload->>'device_id') and s.status = 'open';
    end if;
    if not found then raise exception 'SHIFT_TIDAK_TERBUKA' using errcode = 'P0001'; end if;
  end if;

  select * into v_product from public.products p
  where p.id = v_product_id and p.tenant_id = v_tenant for update;
  if not found then raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  v_next := v_product.stock::bigint + v_qty::bigint;
  if v_next > 2147483647 or v_next < -2147483648 then raise exception 'STOK_TIDAK_VALID' using errcode = '22023'; end if;

  perform set_config('app.stock_reason', 'purchase', true);
  perform set_config('app.stock_operation', 'stock.purchase', true);
  perform set_config('app.stock_idempotency_key', v_key, true);
  perform set_config('app.stock_request_hash', v_hash, true);
  perform set_config('app.stock_reference', 'purchase:' || v_key, true);
  update public.products set stock = v_next::integer
  where id = v_product_id and tenant_id = v_tenant returning * into v_product;

  insert into public.purchases (
    tenant_id, purchase_date, product_id, product_name, qty, unit_cost, total,
    supplier, note, idempotency_key, created_by, money_source, shift_id
  ) values (
    v_tenant, v_date, v_product_id, coalesce(v_product.name, ''), v_qty, v_unit_cost, v_total,
    v_supplier, v_note, v_key, v_uid, v_source, case when v_source = 'laci' then v_shift.id else null end
  ) returning * into v_purchase;

  if v_source = 'laci' then
    insert into public.cash_movements (tenant_id, shift_id, kind, amount, reason, idempotency_key, created_by)
    values (v_tenant, v_shift.id, 'purchase_out', v_total, 'Beli barang: ' || v_product.name, 'purchase-cash:' || v_key, v_uid)
    on conflict (tenant_id, idempotency_key) where idempotency_key <> '' do nothing;
  end if;
  return (to_jsonb(v_purchase) - 'tenant_id' - 'idempotency_key' - 'created_by')
    || jsonb_build_object('stock_after', v_product.stock);
end;
$$;
revoke all on function public.panel_purchase_create(text, jsonb) from public, anon;
grant execute on function public.panel_purchase_create(text, jsonb) to authenticated;

-- Cash-out rows remain part of the existing shift ledger and expected-cash calculation.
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
