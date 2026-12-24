-- Perbaikan resolusi nama kolom vs variabel di fungsi pengeluaran dan pembelian.

create or replace function public.panel_expense_create(idempotency_key text, payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid;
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
  v_hash text;
  v_inserted integer := 0;
  v_existing_hash text;
  v_existing_actor uuid;
  v_expense public.expenses%rowtype;
begin
  v_uid := auth.uid();
  v_tenant := public.panel_owner_tenant();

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
    begin
      v_date := v_raw::date;
    exception when others then
      raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023';
    end;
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
  if length(v_paid_to) > 120 then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  v_raw := btrim(coalesce(v_payload->>'amount', ''));
  if v_raw !~ '^[0-9]{1,14}$' then
    raise exception 'NOMINAL_TIDAK_VALID' using errcode = '22023';
  end if;
  v_amount := v_raw::numeric;
  if v_amount <= 0 then
    raise exception 'NOMINAL_TIDAK_VALID' using errcode = '22023';
  end if;

  v_note := btrim(coalesce(v_payload->>'note', ''));
  if length(v_note) > 500 then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  v_hash := md5(
    'expense|' || v_tenant::text || '|' || v_date::text || '|' || v_category || '|' ||
    v_description || '|' || v_paid_to || '|' || v_amount::text || '|' || v_note
  );

  insert into public.operation_idempotency (tenant_id, actor_id, operation, idempotency_key, request_hash)
  values (v_tenant, v_uid, 'expense.create', v_key, v_hash)
  on conflict (tenant_id, operation, idempotency_key) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select o.request_hash, o.actor_id
    into v_existing_hash, v_existing_actor
    from public.operation_idempotency o
    where o.tenant_id = v_tenant
      and o.operation = 'expense.create'
      and o.idempotency_key = v_key;
    if v_existing_hash is distinct from v_hash or v_existing_actor is distinct from v_uid then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    select e.* into v_expense
    from public.expenses e
    where e.tenant_id = v_tenant and e.idempotency_key = v_key;
    if not found then
      raise exception 'PENGELUARAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
    end if;
    return to_jsonb(v_expense) - 'tenant_id' - 'idempotency_key' - 'created_by';
  end if;

  insert into public.expenses (
    tenant_id, expense_date, category, description, paid_to, amount, note, idempotency_key, created_by
  ) values (
    v_tenant, v_date, v_category, v_description, v_paid_to, v_amount, v_note, v_key, v_uid
  )
  returning * into v_expense;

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
  v_uid uuid;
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
  v_hash text;
  v_inserted integer := 0;
  v_existing_hash text;
  v_existing_actor uuid;
  v_product public.products%rowtype;
  v_purchase public.purchases%rowtype;
  v_next bigint;
begin
  v_uid := auth.uid();
  v_tenant := public.panel_owner_tenant();

  if v_key = '' or length(v_key) > 200 then
    raise exception 'IDEMPOTENCY_KEY_KOSONG' using errcode = '22023';
  end if;
  if jsonb_typeof(v_payload) <> 'object' then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  v_raw := btrim(coalesce(v_payload->>'product_id', ''));
  if v_raw !~ '^[0-9]{1,18}$' then
    raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  v_product_id := v_raw::bigint;

  v_raw := btrim(coalesce(v_payload->>'qty', ''));
  if v_raw !~ '^[0-9]{1,10}$' or v_raw::numeric < 1 or v_raw::numeric > 2147483647 then
    raise exception 'JUMLAH_TIDAK_VALID' using errcode = '22023';
  end if;
  v_qty := v_raw::integer;

  v_raw := btrim(coalesce(v_payload->>'unit_cost', ''));
  if v_raw !~ '^[0-9]{1,14}$' then
    raise exception 'HARGA_BELI_TIDAK_VALID' using errcode = '22023';
  end if;
  v_unit_cost := v_raw::numeric;
  if v_unit_cost <= 0 then
    raise exception 'HARGA_BELI_TIDAK_VALID' using errcode = '22023';
  end if;
  v_total := v_unit_cost * v_qty;
  if v_total > 99999999999999::numeric then
    raise exception 'NOMINAL_TIDAK_VALID' using errcode = '22023';
  end if;

  v_raw := btrim(coalesce(v_payload->>'purchase_date', ''));
  if v_raw = '' then
    v_date := (now() at time zone 'Asia/Jakarta')::date;
  else
    begin
      v_date := v_raw::date;
    exception when others then
      raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023';
    end;
  end if;

  v_supplier := btrim(coalesce(v_payload->>'supplier', ''));
  if length(v_supplier) > 120 then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  v_note := btrim(coalesce(v_payload->>'note', ''));
  if length(v_note) > 500 then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  v_hash := md5(
    'purchase|' || v_tenant::text || '|' || v_product_id::text || '|' || v_qty::text || '|' ||
    v_unit_cost::text || '|' || v_date::text || '|' || v_supplier || '|' || v_note
  );

  insert into public.operation_idempotency (tenant_id, actor_id, operation, idempotency_key, request_hash)
  values (v_tenant, v_uid, 'stock.purchase', v_key, v_hash)
  on conflict (tenant_id, operation, idempotency_key) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select o.request_hash, o.actor_id
    into v_existing_hash, v_existing_actor
    from public.operation_idempotency o
    where o.tenant_id = v_tenant
      and o.operation = 'stock.purchase'
      and o.idempotency_key = v_key;
    if v_existing_hash is distinct from v_hash or v_existing_actor is distinct from v_uid then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    select p.* into v_purchase
    from public.purchases p
    where p.tenant_id = v_tenant and p.idempotency_key = v_key;
    if not found then
      raise exception 'PEMBELIAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
    end if;
    return to_jsonb(v_purchase) - 'tenant_id' - 'idempotency_key' - 'created_by';
  end if;

  select * into v_product
  from public.products p
  where p.id = v_product_id and p.tenant_id = v_tenant
  for update;
  if not found then
    raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  v_next := v_product.stock::bigint + v_qty::bigint;
  if v_next > 2147483647 or v_next < -2147483648 then
    raise exception 'STOK_TIDAK_VALID' using errcode = '22023';
  end if;

  perform set_config('app.stock_reason', 'purchase', true);
  perform set_config('app.stock_operation', 'stock.purchase', true);
  perform set_config('app.stock_idempotency_key', v_key, true);
  perform set_config('app.stock_request_hash', v_hash, true);
  perform set_config('app.stock_reference', 'purchase:' || v_key, true);

  update public.products
  set stock = v_next::integer
  where id = v_product_id and tenant_id = v_tenant
  returning * into v_product;

  insert into public.purchases (
    tenant_id, purchase_date, product_id, product_name, qty, unit_cost, total,
    supplier, note, idempotency_key, created_by
  ) values (
    v_tenant, v_date, v_product_id, coalesce(v_product.name, ''), v_qty, v_unit_cost, v_total,
    v_supplier, v_note, v_key, v_uid
  )
  returning * into v_purchase;

  return (to_jsonb(v_purchase) - 'tenant_id' - 'idempotency_key' - 'created_by')
    || jsonb_build_object('stock_after', v_product.stock);
end;
$$;
revoke all on function public.panel_purchase_create(text, jsonb) from public, anon;
grant execute on function public.panel_purchase_create(text, jsonb) to authenticated;
