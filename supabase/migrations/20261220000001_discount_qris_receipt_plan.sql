-- Diskon persen per produk, QRIS manual (pending + verifikasi), pengaturan struk,
-- dan batas pengguna paket Gratis/Pro.

alter table public.products
  add column if not exists discount_percent numeric(5, 2) not null default 0;
alter table public.products drop constraint if exists products_discount_percent_check;
alter table public.products
  add constraint products_discount_percent_check check (discount_percent >= 0 and discount_percent <= 100);

create or replace function public.prevent_employee_price_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.current_user_role() = 'employee' and (
    new.price is distinct from old.price
    or new.discount_percent is distinct from old.discount_percent
  ) then
    raise exception 'Karyawan tidak boleh mengubah harga produk' using errcode = '42501';
  end if;
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function public.prevent_employee_price_change() from public, anon;
grant execute on function public.prevent_employee_price_change() to authenticated;

alter table public.settings
  add column if not exists receipt_header text not null default '',
  add column if not exists receipt_show_logo boolean not null default true,
  add column if not exists receipt_show_address boolean not null default true,
  add column if not exists receipt_show_phone boolean not null default true,
  add column if not exists receipt_show_cashier boolean not null default true,
  add column if not exists receipt_show_customer boolean not null default true,
  add column if not exists receipt_show_footer boolean not null default true,
  add column if not exists receipt_show_powered_by boolean not null default true;

alter table public.transactions
  add column if not exists payment_status text not null default 'lunas',
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by uuid;
alter table public.transactions drop constraint if exists transactions_payment_status_check;
alter table public.transactions
  add constraint transactions_payment_status_check check (payment_status in ('lunas', 'menunggu'));
create index if not exists transactions_pending_qris_idx
  on public.transactions (tenant_id, created_at desc)
  where payment_status = 'menunggu';

-- Batas pengguna per paket: Gratis 2, Pro 10. Data lama tidak dihapus.
create or replace function public.enforce_plan_user_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_limit integer;
  v_count integer;
begin
  perform 1 from public.tenants t where t.id = new.tenant_id for update;
  select coalesce(m.plan, 'Gratis') into v_plan
  from public.tenant_admin_meta m
  where m.tenant_id = new.tenant_id;
  v_plan := coalesce(v_plan, 'Gratis');
  v_limit := case when v_plan = 'Pro' then 10 else 2 end;

  select count(*) into v_count
  from public.profiles p
  where p.tenant_id = new.tenant_id;

  if v_count >= v_limit then
    raise exception 'BATAS_PENGGUNA_TERCAPAI' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_plan_user_limit() from public, anon, authenticated;

drop trigger if exists profiles_enforce_plan_user_limit on public.profiles;
create trigger profiles_enforce_plan_user_limit
  before insert on public.profiles
  for each row execute function public.enforce_plan_user_limit();

-- Penjualan: diskon dihitung server dari diskon persen tiap produk.
-- QRIS membuat transaksi menunggu verifikasi tanpa mengurangi stok.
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
    v_line_discount := round(v_line_gross * coalesce(v_prod.discount_percent, 0) / 100.0);
    v_line_total := v_line_gross - v_line_discount;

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

-- Normalisasi payload: diskon manual checkout tidak lagi dipakai (diskon berasal dari produk).
create or replace function public.create_sale_v2(idempotency_key text, payload jsonb)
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
  v_payload jsonb;
  v_items jsonb;
  v_item jsonb;
  v_pid bigint;
  v_qty bigint;
  v_hash text;
  v_inserted integer := 0;
  v_existing_hash text;
  v_existing_actor uuid;
  v_existing public.transactions%rowtype;
  v_tx jsonb;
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
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'PAYLOAD_TIDAK_VALID' using errcode = '22023';
  end if;
  if jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_array_length(payload->'items') = 0 then
    raise exception 'KERANJANG_KOSONG' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(payload->'items') loop
    if jsonb_typeof(v_item) is distinct from 'object' then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end if;
    begin
      v_pid := (v_item->>'product_id')::bigint;
      v_qty := (v_item->>'qty')::bigint;
    exception when others then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end;
    if v_pid is null or v_qty is null or v_qty <= 0 or v_qty > 2147483647 then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end if;
  end loop;

  begin
    if exists (
      select 1
      from jsonb_array_elements(payload->'items') as item
      group by (item->>'product_id')::bigint
      having sum((item->>'qty')::bigint) > 2147483647
    ) then
      raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
    end if;
    select jsonb_agg(jsonb_build_object('product_id', s.pid, 'qty', s.total_qty) order by s.pid)
    into v_items
    from (
      select (item->>'product_id')::bigint as pid,
             sum((item->>'qty')::bigint) as total_qty
      from jsonb_array_elements(payload->'items') as item
      group by 1
    ) s;
  exception when others then
    if sqlerrm = 'ITEM_TIDAK_VALID' then raise; end if;
    raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
  end;
  if v_items is null then
    raise exception 'ITEM_TIDAK_VALID' using errcode = '22023';
  end if;

  v_payload := jsonb_set(payload, '{items}', v_items, true) - 'discount_pct';
  v_hash := md5(v_payload::text);

  insert into public.operation_idempotency (tenant_id, actor_id, operation, idempotency_key, request_hash)
  values (v_tenant, v_uid, 'sale', v_key, v_hash)
  on conflict (tenant_id, operation, idempotency_key) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select o.request_hash, o.actor_id into v_existing_hash, v_existing_actor
    from public.operation_idempotency o
    where o.tenant_id = v_tenant and o.operation = 'sale' and o.idempotency_key = v_key;
    if v_existing_hash is distinct from v_hash or v_existing_actor is distinct from v_uid then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    select * into v_existing
    from public.transactions t
    where t.tenant_id = v_tenant and t.idempotency_key = v_key;
    if not found then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    return to_jsonb(v_existing);
  end if;

  select * into v_existing
  from public.transactions t
  where t.tenant_id = v_tenant and t.idempotency_key = v_key;
  if found then
    raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
  end if;

  perform set_config('app.stock_reason', 'sale', true);
  perform set_config('app.stock_operation', 'sale', true);
  perform set_config('app.stock_idempotency_key', v_key, true);
  perform set_config('app.stock_request_hash', v_hash, true);
  perform set_config('app.stock_reference', 'sale:' || v_key, true);
  v_tx := public.create_sale(v_key, v_payload);
  return v_tx;
end;
$$;
revoke all on function public.create_sale_v2(text, jsonb) from public, anon;
grant execute on function public.create_sale_v2(text, jsonb) to authenticated;

-- Verifikasi manual QRIS oleh kasir: kurangi stok sekali dan tandai lunas.
create or replace function public.verify_qris_payment(idempotency_key text, transaction_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
