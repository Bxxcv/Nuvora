-- Offline v1 (docs/specs/01-offline.md): create_sale_v3 menerima salinan struk dari perangkat.
-- Harga mengikuti struk; server menandai selisih harga/PPN, waktu di luar kewajaran,
-- dan izin yang berubah saat sinkron. Usaha suspend tetap ditolak. Versi lama tetap ada.

alter table public.transactions
  add column if not exists occurred_at timestamptz,
  add column if not exists received_at timestamptz not null default now(),
  add column if not exists client_invoice_no text not null default '',
  add column if not exists device_id text not null default '',
  add column if not exists sync_flags jsonb not null default '[]'::jsonb,
  add column if not exists client_meta jsonb not null default '{}'::jsonb;

-- Kait efek samping penjualan (shift/bahan/kasbon di migration berikutnya mengganti isi fungsi ini).
create or replace function public.sale_after_insert(p_tenant uuid, p_transaction_id bigint, p_payload jsonb)
returns void language plpgsql security definer set search_path = ''
as $$ begin end; $$;
revoke all on function public.sale_after_insert(uuid, bigint, jsonb) from public, anon, authenticated;

create or replace function public.create_sale_v3(idempotency_key text, payload jsonb)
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
  v_existing public.transactions%rowtype;
  v_tx public.transactions%rowtype;
  v_item jsonb;
  v_pid bigint;
  v_qty integer;
  v_prod record;
  v_items jsonb := '[]'::jsonb;
  v_subtotal numeric(14, 0) := 0;
  v_discount numeric(14, 0) := 0;
  v_expected_total numeric(14, 0) := 0;
  v_expected_discount numeric(14, 0) := 0;
  v_client_price numeric(14, 0);
  v_client_unit_discount numeric(14, 0);
  v_server_unit_discount numeric(14, 0);
  v_line_discount numeric(14, 0);
  v_line_total numeric(14, 0);
  v_tax_rate numeric := 0;
  v_server_tax_rate numeric := 0;
  v_tax numeric(14, 0) := 0;
  v_total numeric(14, 0) := 0;
  v_cash numeric(14, 0) := 0;
  v_change numeric(14, 0) := 0;
  v_stock_flag boolean := false;
  v_payment text;
  v_payment_status text := 'lunas';
  v_qris_enabled boolean := false;
  v_occurred_at timestamptz;
  v_flags text[] := '{}';
  v_invoice text;
  v_hash text;
  v_inserted integer := 0;
  v_existing_hash text;
  v_existing_actor uuid;
  v_user_status text;
  v_tenant_status text;
  v_maintenance boolean := false;
  v_is_active boolean;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  if v_key = '' then raise exception 'IDEMPOTENCY_KEY_KOSONG' using errcode = '22023'; end if;
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'PAYLOAD_TIDAK_VALID' using errcode = '22023';
  end if;
  if jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_array_length(payload->'items') = 0 then
    raise exception 'KERANJANG_KOSONG' using errcode = '22023';
  end if;

  select p.tenant_id, p.is_active into v_tenant, v_is_active
  from public.profiles p where p.user_id = v_uid limit 1;
  if v_tenant is null then raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  select a.status into v_user_status from public.tenant_user_admin a where a.user_id = v_uid;
  if v_user_status = 'suspended' then raise exception 'AKUN_DISUSPEND' using errcode = '42501'; end if;
  if v_user_status = 'banned' then raise exception 'AKUN_DIBANNED' using errcode = '42501'; end if;

  select m.status into v_tenant_status from public.tenant_admin_meta m where m.tenant_id = v_tenant;
  if v_tenant_status = 'suspended' then raise exception 'TENANT_DISUSPEND' using errcode = '42501'; end if;
  if v_tenant_status = 'expired' then raise exception 'TENANT_EXPIRED' using errcode = '42501'; end if;

  select coalesce(s.maintenance_mode, false) into v_maintenance from public.platform_settings s where s.id = 1;
  if v_maintenance then raise exception 'MAINTENANCE' using errcode = '42501'; end if;

  if not coalesce(v_is_active, false) or not public.current_user_has_kasir_access() then
    v_flags := v_flags || ARRAY['izin_berubah'];
  end if;

  v_hash := md5((payload - 'discount_pct')::text);
  insert into public.operation_idempotency (tenant_id, actor_id, operation, idempotency_key, request_hash)
  values (v_tenant, v_uid, 'sale_v3', v_key, v_hash)
  on conflict (tenant_id, operation, idempotency_key) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    select o.request_hash, o.actor_id into v_existing_hash, v_existing_actor
    from public.operation_idempotency o
    where o.tenant_id = v_tenant and o.operation = 'sale_v3' and o.idempotency_key = v_key;
    if v_existing_hash is distinct from v_hash or v_existing_actor is distinct from v_uid then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    select * into v_existing from public.transactions t
    where t.tenant_id = v_tenant and t.idempotency_key = v_key;
    if not found then raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001'; end if;
    return to_jsonb(v_existing);
  end if;
  select * into v_existing from public.transactions t
  where t.tenant_id = v_tenant and t.idempotency_key = v_key;
  if found then raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001'; end if;

  begin
    v_occurred_at := coalesce(nullif(payload->>'occurred_at', '')::timestamptz, now());
  exception when others then
    raise exception 'PAYLOAD_TIDAK_VALID' using errcode = '22023';
  end;
  if v_occurred_at > now() + interval '1 day' then v_flags := v_flags || ARRAY['waktu_masa_depan']; end if;
  if v_occurred_at < now() - interval '7 days' then v_flags := v_flags || ARRAY['waktu_lama']; end if;

  v_payment := coalesce(nullif(payload->>'payment_method', ''), 'Tunai');
  if v_payment not in ('Tunai', 'QRIS') then
    raise exception 'METODE_TIDAK_DIDUKUNG' using errcode = '22023';
  end if;
  if v_payment = 'QRIS' then
    select case
      when f.tenant_overrides ? v_tenant::text then lower(coalesce(f.tenant_overrides ->> v_tenant::text, 'false')) = 'true'
      when t.name is not null and f.tenant_overrides ? t.name then lower(coalesce(f.tenant_overrides ->> t.name, 'false')) = 'true'
      else f.enabled_global end
    into v_qris_enabled
    from public.feature_flags f
    left join public.tenants t on t.id = v_tenant
    where f.flag_key = 'qris_manual';
    if not coalesce(v_qris_enabled, false) then
      raise exception 'FITUR_QRIS_NONAKTIF' using errcode = '22023';
    end if;
    v_payment_status := 'menunggu';
  end if;

  perform set_config('app.stock_reason', 'sale', true);
  perform set_config('app.stock_operation', 'sale', true);
  perform set_config('app.stock_idempotency_key', v_key, true);
  perform set_config('app.stock_request_hash', v_hash, true);
  perform set_config('app.stock_reference', 'sale:' || v_key, true);

  for v_item in select value from jsonb_array_elements(payload->'items') loop
    if jsonb_typeof(v_item) is distinct from 'object' then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end if;
    begin
      v_pid := (v_item->>'product_id')::bigint;
      v_qty := (v_item->>'qty')::integer;
      v_client_price := coalesce((v_item->>'price')::numeric, null);
    exception when others then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end;
    if v_pid is null or v_qty is null or v_qty <= 0 then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end if;

    select p.id, p.name, p.price, p.image, p.stock, p.discount_percent, p.discount_type, p.discount_nominal,
      coalesce((select c.name from public.categories c where c.id = p.category_id and c.tenant_id = p.tenant_id), 'Lainnya') as category
    into v_prod
    from public.products p
    where p.id = v_pid and p.tenant_id = v_tenant
    for update;
    if not found then raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

    v_client_price := coalesce(v_client_price, v_prod.price);
    if v_client_price < 0 then raise exception 'ITEM_TIDAK_VALID' using errcode = '22023'; end if;

    v_server_unit_discount := case
      when v_prod.discount_type = 'nominal'
        then least(v_prod.price, greatest(0::numeric, coalesce(v_prod.discount_nominal, 0::numeric)))
      else round(v_prod.price * coalesce(v_prod.discount_percent, 0) / 100.0) end;

    if coalesce(v_item->>'discount_type', '') = 'nominal' and (v_item->>'discount_nominal') is not null then
      begin v_client_unit_discount := least(v_client_price, greatest(0::numeric, (v_item->>'discount_nominal')::numeric));
      exception when others then raise exception 'ITEM_TIDAK_VALID' using errcode = '22023'; end;
    elsif (v_item->>'discount_percent') is not null then
      begin v_client_unit_discount := round(v_client_price * least(100, greatest(0, (v_item->>'discount_percent')::numeric)) / 100.0);
      exception when others then raise exception 'ITEM_TIDAK_VALID' using errcode = '22023'; end;
    else
      v_client_unit_discount := v_server_unit_discount;
      v_client_price := v_prod.price;
    end if;

    v_line_discount := v_client_unit_discount * v_qty;
    v_line_total := (v_client_price - v_client_unit_discount) * v_qty;
    v_expected_discount := v_expected_discount + v_server_unit_discount * v_qty;
    v_expected_total := v_expected_total + (v_prod.price - v_server_unit_discount) * v_qty;

    if v_payment_status = 'lunas' then
      update public.products set stock = stock - v_qty where id = v_pid and tenant_id = v_tenant;
      if (v_prod.stock - v_qty) < 0 then v_stock_flag := true; end if;
    end if;

    v_items := v_items || jsonb_build_object(
      'product_id', v_prod.id, 'name', v_prod.name, 'price', v_client_price, 'qty', v_qty,
      'image', v_prod.image, 'category', v_prod.category,
      'discount_type', coalesce(v_item->>'discount_type', v_prod.discount_type, 'percent'),
      'discount_percent', coalesce((v_item->>'discount_percent')::numeric, v_prod.discount_percent, 0),
      'discount_nominal', coalesce((v_item->>'discount_nominal')::numeric, v_prod.discount_nominal, 0),
      'discount', v_line_discount, 'total', v_line_total,
      'server_price', v_prod.price, 'server_discount', v_server_unit_discount * v_qty
    );
    v_subtotal := v_subtotal + v_client_price * v_qty;
    v_discount := v_discount + v_line_discount;
  end loop;

  select s.tax_rate into v_server_tax_rate from public.settings s where s.tenant_id = v_tenant;
  v_server_tax_rate := coalesce(v_server_tax_rate, 0);
  begin
    v_tax_rate := coalesce((payload->>'tax_rate')::numeric, v_server_tax_rate);
  exception when others then
    v_tax_rate := v_server_tax_rate;
  end;
  if v_tax_rate is distinct from v_server_tax_rate then v_flags := v_flags || ARRAY['ppn_berbeda']; end if;

  v_tax := round((v_subtotal - v_discount) * v_tax_rate / 100.0);
  v_total := v_subtotal - v_discount + v_tax;
  v_expected_total := v_expected_total + round(v_expected_total * v_server_tax_rate / 100.0);
  if v_total is distinct from v_expected_total then v_flags := v_flags || ARRAY['harga_berubah']; end if;

  if v_payment = 'Tunai' then
    begin v_cash := coalesce((payload->>'cash_received')::numeric, 0);
    exception when others then raise exception 'UANG_TIDAK_VALID' using errcode = '22023'; end;
    if v_cash < v_total then raise exception 'UANG_KURANG' using errcode = '22023'; end if;
    v_change := v_cash - v_total;
  end if;

  v_invoice := coalesce(nullif(btrim(payload->>'invoice_no', ''), ''), nullif(btrim(payload->>'invoice', ''), ''));
  if v_invoice is null or length(v_invoice) > 50 then
    v_invoice := 'TRX-' || to_char((v_occurred_at at time zone 'Asia/Jakarta'), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  end if;

  insert into public.transactions (
    tenant_id, invoice, customer_name, items, subtotal, discount, tax, total,
    payment_method, status, payment_status, cash_received, change_amount, trx_date, trx_time,
    idempotency_key, stock_flag, created_by,
    occurred_at, received_at, client_invoice_no, device_id, sync_flags, client_meta
  ) values (
    v_tenant, v_invoice,
    coalesce(nullif(btrim(payload->>'customer_name'), ''), 'Pelanggan Umum'),
    v_items, v_subtotal, v_discount, v_tax, v_total,
    v_payment,
    case when v_payment = 'QRIS' then 'Menunggu Verifikasi QRIS' else 'Tersinkronisasi' end,
    v_payment_status, v_cash, v_change,
    (v_occurred_at at time zone 'Asia/Jakarta')::date,
    to_char(v_occurred_at at time zone 'Asia/Jakarta', 'HH24:MI'),
    v_key, v_stock_flag, v_uid,
    v_occurred_at, now(), coalesce(payload->>'invoice_no', ''),
    coalesce(nullif(payload->>'device_id', ''), ''),
    to_jsonb(v_flags),
    coalesce(payload->'meta', '{}'::jsonb)
      || case when payload ? 'customer_id' then jsonb_build_object('customer_id', payload->'customer_id') else '{}'::jsonb end
  ) returning * into v_tx;

  perform public.sale_after_insert(v_tenant, v_tx.id, payload);
  select * into v_tx from public.transactions t where t.id = v_tx.id;
  return to_jsonb(v_tx);

exception
  when unique_violation then
    select p.tenant_id into v_tenant from public.profiles p where p.user_id = v_uid limit 1;
    select * into v_existing from public.transactions t
    where t.tenant_id = v_tenant and t.idempotency_key = v_key;
    if found then return to_jsonb(v_existing); end if;
    raise;
end;
$$;
revoke all on function public.create_sale_v3(text, jsonb) from public, anon;
grant execute on function public.create_sale_v3(text, jsonb) to authenticated;
