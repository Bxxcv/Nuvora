-- Perbaiki resolusi nama kolom idempotency_key pada verifikasi QRIS.
create or replace function public.verify_qris_payment(idempotency_key text, transaction_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_reason text;
  v_key text := btrim(coalesce(idempotency_key, ''));
  v_tx public.transactions%rowtype;
  v_item jsonb;
  v_pid bigint;
  v_qty integer;
  v_prod record;
  v_hash text;
  v_inserted integer := 0;
  v_existing_hash text;
  v_existing_actor uuid;
  v_stock_flag boolean := false;
begin
  if v_uid is null then
    raise exception 'LOGIN_REQUIRED' using errcode = '28000';
  end if;
  select p.tenant_id into v_tenant
  from public.profiles p
  where p.user_id = v_uid
  limit 1;
  if v_tenant is null then
    raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  if v_key = '' then
    raise exception 'IDEMPOTENCY_KEY_KOSONG' using errcode = '22023';
  end if;

  v_reason := public.tenant_access_reason(v_uid, v_tenant);
  if v_reason is not null then
    raise exception '%', v_reason using errcode = '42501';
  end if;

  select * into v_tx
  from public.transactions t
  where t.id = transaction_id and t.tenant_id = v_tenant
  for update;
  if not found then
    raise exception 'TRANSAKSI_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  if v_tx.payment_method <> 'QRIS' then
    raise exception 'BUKAN_TRANSAKSI_QRIS' using errcode = '22023';
  end if;
  if v_tx.payment_status = 'lunas' then
    return to_jsonb(v_tx);
  end if;

  v_hash := md5('qris_verify:' || v_tx.id::text);
  insert into public.operation_idempotency (tenant_id, actor_id, operation, idempotency_key, request_hash)
  values (v_tenant, v_uid, 'qris_verify', v_key, v_hash)
  on conflict (tenant_id, operation, idempotency_key) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    select o.request_hash, o.actor_id into v_existing_hash, v_existing_actor
    from public.operation_idempotency o
    where o.tenant_id = v_tenant and o.operation = 'qris_verify' and o.idempotency_key = v_key;
    if v_existing_hash is distinct from v_hash or v_existing_actor is distinct from v_uid then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    select * into v_tx
    from public.transactions t
    where t.id = transaction_id and t.tenant_id = v_tenant;
    if not found or v_tx.payment_status <> 'lunas' then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    return to_jsonb(v_tx);
  end if;

  perform set_config('app.stock_reason', 'sale', true);
  perform set_config('app.stock_operation', 'sale', true);
  perform set_config('app.stock_idempotency_key', v_tx.idempotency_key, true);
  perform set_config('app.stock_request_hash', v_hash, true);
  perform set_config('app.stock_reference', 'sale:' || v_tx.idempotency_key, true);

  for v_item in select value from jsonb_array_elements(v_tx.items) loop
    v_pid := (v_item->>'product_id')::bigint;
    v_qty := (v_item->>'qty')::integer;
    if v_pid is null or v_qty is null or v_qty <= 0 then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end if;

    select p.id, p.stock into v_prod
    from public.products p
    where p.id = v_pid and p.tenant_id = v_tenant
    for update;
    if not found then
      raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001';
    end if;

    update public.products
    set stock = stock - v_qty
    where id = v_pid and tenant_id = v_tenant;
    if (v_prod.stock - v_qty) < 0 then
      v_stock_flag := true;
    end if;
  end loop;

  update public.transactions
  set payment_status = 'lunas',
      status = 'Tersinkronisasi',
      stock_flag = v_stock_flag,
      verified_at = now(),
      verified_by = v_uid
  where id = v_tx.id and tenant_id = v_tenant
  returning * into v_tx;

  return to_jsonb(v_tx);
end;
$$;
revoke all on function public.verify_qris_payment(text, bigint) from public, anon;
grant execute on function public.verify_qris_payment(text, bigint) to authenticated;
