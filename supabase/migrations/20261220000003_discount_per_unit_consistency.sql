-- Diskon dihitung per unit (dibulatkan ke rupiah) lalu dikali jumlah, agar sama dengan harga di kartu produk.
create or replace function public.create_sale(idempotency_key text, payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_reason text;
  v_existing public.transactions%rowtype;
  v_tx public.transactions%rowtype;
  v_item jsonb;
  v_pid bigint;
  v_qty integer;
  v_prod record;
  v_items jsonb := '[]'::jsonb;
  v_subtotal numeric(14, 0) := 0;
  v_discount numeric(14, 0) := 0;
  v_line_gross numeric(14, 0);
  v_unit_discount numeric(14, 0);
  v_line_discount numeric(14, 0);
  v_line_total numeric(14, 0);
  v_tax_rate numeric := 0;
  v_tax numeric(14, 0) := 0;
  v_total numeric(14, 0) := 0;
  v_cash numeric(14, 0) := 0;
  v_change numeric(14, 0) := 0;
  v_stock_flag boolean := false;
  v_now timestamp := (now() at time zone 'Asia/Jakarta');
  v_payment text;
  v_payment_status text := 'lunas';
  v_qris_enabled boolean := false;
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

  v_reason := public.tenant_access_reason(v_uid, v_tenant);
  if v_reason is not null then
    raise exception '%', v_reason using errcode = '42501';
  end if;

  if $1 is null or length(btrim($1)) = 0 then
    raise exception 'IDEMPOTENCY_KEY_KOSONG' using errcode = '22023';
  end if;
  if $2 is null or jsonb_typeof($2) <> 'object' then
    raise exception 'PAYLOAD_TIDAK_VALID' using errcode = '22023';
  end if;

  select * into v_existing
  from public.transactions t
  where t.tenant_id = v_tenant and t.idempotency_key = btrim($1);
  if found then
    return to_jsonb(v_existing);
  end if;

  if jsonb_typeof($2->'items') is distinct from 'array' or jsonb_array_length($2->'items') = 0 then
    raise exception 'KERANJANG_KOSONG' using errcode = '22023';
  end if;

  v_payment := coalesce(nullif($2->>'payment_method', ''), 'Tunai');
  if v_payment not in ('Tunai', 'QRIS') then
    raise exception 'METODE_TIDAK_DIDUKUNG' using errcode = '22023';
  end if;

  if v_payment = 'QRIS' then
    select case
      when f.tenant_overrides ? v_tenant::text
        then lower(coalesce(f.tenant_overrides ->> v_tenant::text, 'false')) = 'true'
      when t.name is not null and f.tenant_overrides ? t.name
        then lower(coalesce(f.tenant_overrides ->> t.name, 'false')) = 'true'
      else f.enabled_global
    end
    into v_qris_enabled
    from public.feature_flags f
    left join public.tenants t on t.id = v_tenant
    where f.flag_key = 'qris_manual';
    if not coalesce(v_qris_enabled, false) then
      raise exception 'FITUR_QRIS_NONAKTIF' using errcode = '22023';
    end if;
    v_payment_status := 'menunggu';
  end if;

  for v_item in select value from jsonb_array_elements($2->'items') loop
    begin
      v_pid := (v_item->>'product_id')::bigint;
      v_qty := (v_item->>'qty')::integer;
    exception when others then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end;
    if v_pid is null or v_qty is null or v_qty <= 0 then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end if;

    select p.id, p.name, p.price, p.image, p.stock, p.discount_percent,
      coalesce((select c.name from public.categories c where c.id = p.category_id and c.tenant_id = p.tenant_id), 'Lainnya') as category
    into v_prod
    from public.products p
    where p.id = v_pid and p.tenant_id = v_tenant
    for update;
    if not found then
      raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001';
    end if;

    v_line_gross := v_prod.price * v_qty;
    v_unit_discount := round(v_prod.price * coalesce(v_prod.discount_percent, 0) / 100.0);
    v_line_discount := v_unit_discount * v_qty;
    v_line_total := (v_prod.price - v_unit_discount) * v_qty;

    if v_payment_status = 'lunas' then
      update public.products
      set stock = stock - v_qty
      where id = v_pid and tenant_id = v_tenant;
      if (v_prod.stock - v_qty) < 0 then
        v_stock_flag := true;
      end if;
    end if;

    v_items := v_items || jsonb_build_object(
      'product_id', v_prod.id,
      'name', v_prod.name,
      'price', v_prod.price,
      'qty', v_qty,
      'image', v_prod.image,
      'category', v_prod.category,
      'discount_percent', coalesce(v_prod.discount_percent, 0),
      'discount', v_line_discount,
      'total', v_line_total
    );
    v_subtotal := v_subtotal + v_line_gross;
    v_discount := v_discount + v_line_discount;
  end loop;

  select s.tax_rate into v_tax_rate from public.settings s where s.tenant_id = v_tenant;
  v_tax_rate := coalesce(v_tax_rate, 0);

  v_tax := round((v_subtotal - v_discount) * v_tax_rate / 100.0);
  v_total := v_subtotal - v_discount + v_tax;

  if v_payment = 'Tunai' then
    begin
      v_cash := coalesce(($2->>'cash_received')::numeric, 0);
    exception when others then
      raise exception 'UANG_TIDAK_VALID' using errcode = '22023';
    end;
    if v_cash < v_total then
      raise exception 'UANG_KURANG' using errcode = '22023';
    end if;
    v_change := v_cash - v_total;
  else
    v_cash := 0;
    v_change := 0;
  end if;

  insert into public.transactions (
    tenant_id, invoice, customer_name, items, subtotal, discount, tax, total,
    payment_method, status, payment_status, cash_received, change_amount, trx_date, trx_time,
    idempotency_key, stock_flag, created_by
  ) values (
    v_tenant,
    'TRX-' || to_char(v_now, 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    coalesce(nullif(btrim($2->>'customer_name'), ''), 'Pelanggan Umum'),
    v_items, v_subtotal, v_discount, v_tax, v_total,
    v_payment,
    case when v_payment = 'QRIS' then 'Menunggu Verifikasi QRIS' else 'Tersinkronisasi' end,
    v_payment_status,
    v_cash, v_change, v_now::date, to_char(v_now, 'HH24:MI'),
    btrim($1), v_stock_flag, v_uid
  ) returning * into v_tx;

  return to_jsonb(v_tx);

exception
  when unique_violation then
    select p.tenant_id into v_tenant from public.profiles p where p.user_id = v_uid limit 1;
    select * into v_existing
    from public.transactions t
    where t.tenant_id = v_tenant and t.idempotency_key = btrim($1);
    if found then
      return to_jsonb(v_existing);
    end if;
    raise;
end;
$$;
revoke all on function public.create_sale(text, jsonb) from public, anon;
grant execute on function public.create_sale(text, jsonb) to authenticated;
