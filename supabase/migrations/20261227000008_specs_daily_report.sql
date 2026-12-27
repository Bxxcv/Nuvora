-- Rapor Tutup Toko (docs/specs/07-rapor-pesanan-printer-diskon.md) + label meja pesanan ditahan.
-- Pengeluaran kategori gaji_lembur dikeluarkan dari laba di sini agar gaji modul tidak terhitung dua kali.

alter table public.held_orders
  add column if not exists table_label text not null default '';

create or replace function public.save_held_order(idempotency_key text, payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_reason text;
  v_existing public.held_orders%rowtype;
  v_held public.held_orders%rowtype;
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
  v_payment text;
  v_qris_enabled boolean := false;
begin
  if v_uid is null then
    raise exception 'LOGIN_REQUIRED' using errcode = '28000';
  end if;

  if not public.current_user_has_kasir_access() then
    raise exception 'AKSES_KASIR_DITOLAK' using errcode = '42501';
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
  from public.held_orders h
  where h.tenant_id = v_tenant and h.idempotency_key = btrim($1);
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

    select p.id, p.name, p.price, p.image, p.discount_percent, p.discount_type, p.discount_nominal,
      coalesce((select c.name from public.categories c where c.id = p.category_id and c.tenant_id = p.tenant_id), 'Lainnya') as category
    into v_prod
    from public.products p
    where p.id = v_pid and p.tenant_id = v_tenant;
    if not found then
      raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001';
    end if;

    v_line_gross := v_prod.price * v_qty;
    v_unit_discount := case
      when v_prod.discount_type = 'nominal'
        then least(v_prod.price, greatest(0::numeric, coalesce(v_prod.discount_nominal, 0::numeric)))
      else round(v_prod.price * coalesce(v_prod.discount_percent, 0) / 100.0)
    end;
    v_line_discount := v_unit_discount * v_qty;
    v_line_total := (v_prod.price - v_unit_discount) * v_qty;

    v_items := v_items || jsonb_build_object(
      'product_id', v_prod.id,
      'name', v_prod.name,
      'price', v_prod.price,
      'qty', v_qty,
      'image', v_prod.image,
      'category', v_prod.category,
      'discount_type', coalesce(v_prod.discount_type, 'percent'),
      'discount_percent', coalesce(v_prod.discount_percent, 0),
      'discount_nominal', coalesce(v_prod.discount_nominal, 0),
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

  insert into public.held_orders (
    tenant_id, customer_name, table_label, items, subtotal, discount, tax, total,
    payment_method, status, idempotency_key, created_by
  ) values (
    v_tenant,
    coalesce(nullif(btrim($2->>'customer_name'), ''), 'Pelanggan Umum'),
    coalesce(nullif(btrim($2->>'table_label'), ''), nullif(btrim($2->>'label'), ''), ''),
    v_items, v_subtotal, v_discount, v_tax, v_total,
    v_payment, 'ditahan', btrim($1), v_uid
  ) returning * into v_held;

  return to_jsonb(v_held);

exception
  when unique_violation then
    select p.tenant_id into v_tenant from public.profiles p where p.user_id = v_uid limit 1;
    select * into v_existing
    from public.held_orders h
    where h.tenant_id = v_tenant and h.idempotency_key = btrim($1);
    if found then
      return to_jsonb(v_existing);
    end if;
    raise;
end;
$$;
revoke all on function public.save_held_order(text, jsonb) from public, anon;
grant execute on function public.save_held_order(text, jsonb) to authenticated;

create or replace function public.panel_daily_report(p_date date)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_omzet numeric(14, 0) := 0;
  v_tunai numeric(14, 0) := 0;
  v_qris numeric(14, 0) := 0;
  v_kasbon_baru numeric(14, 0) := 0;
  v_tax numeric(14, 0) := 0;
  v_diskon numeric(14, 0) := 0;
  v_hpp numeric(18, 4) := 0;
  v_tx_count integer := 0;
  v_kasbon_bayar_tunai numeric(14, 0) := 0;
  v_kasbon_bayar_qris numeric(14, 0) := 0;
  v_pengeluaran numeric(14, 0) := 0;
  v_gaji_paid numeric(14, 0) := 0;
  v_void_count integer := 0;
  v_void_total numeric(14, 0) := 0;
  v_variance numeric(14, 0) := 0;
  v_open_shifts integer := 0;
  v_pending_qris integer := 0;
  v_flagged jsonb;
  v_void_by jsonb;
  v_low_ingredients jsonb;
  v_negative_products jsonb;
begin
  if p_date is null then raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023'; end if;
  if not public.tenant_has_pro_plan(v_tenant) then raise exception 'FITUR_PRO_SAJA' using errcode = '42501'; end if;

  select
    coalesce(sum(t.total), 0),
    coalesce(sum(t.total) filter (where t.payment_method = 'Tunai'), 0),
    coalesce(sum(t.total) filter (where t.payment_method = 'QRIS'), 0),
    coalesce(sum(t.total) filter (where t.payment_method = 'Kasbon'), 0),
    coalesce(sum(t.tax), 0),
    coalesce(sum(t.discount), 0),
    count(*)
  into v_omzet, v_tunai, v_qris, v_kasbon_baru, v_tax, v_diskon, v_tx_count
  from public.transactions t
  where t.tenant_id = v_tenant and t.trx_date = p_date
    and t.payment_status = 'lunas' and t.status is distinct from 'Void';

  select coalesce(sum(coalesce((elem->>'cogs')::numeric, 0)), 0) into v_hpp
  from public.transactions t, jsonb_array_elements(t.items) elem
  where t.tenant_id = v_tenant and t.trx_date = p_date
    and t.payment_status = 'lunas' and t.status is distinct from 'Void';

  select
    coalesce(sum(p.amount) filter (where p.method = 'Tunai'), 0),
    coalesce(sum(p.amount) filter (where p.method = 'QRIS'), 0)
  into v_kasbon_bayar_tunai, v_kasbon_bayar_qris
  from public.debt_payments p
  where p.tenant_id = v_tenant
    and (p.created_at at time zone 'Asia/Jakarta')::date = p_date;

  select coalesce(sum(e.amount), 0) into v_pengeluaran
  from public.expenses e
  where e.tenant_id = v_tenant and e.expense_date = p_date
    and e.category is distinct from 'gaji_lembur';

  select coalesce(sum(s.net_amount), 0) into v_gaji_paid
  from public.payroll_slips s
  join public.payroll_runs r on r.id = s.run_id
  where s.tenant_id = v_tenant and r.status = 'paid'
    and (r.paid_at at time zone 'Asia/Jakarta')::date = p_date;

  select count(*), coalesce(sum(x.amount), 0) into v_void_count, v_void_total
  from public.void_transactions x
  where x.tenant_id = v_tenant
    and (x.created_at at time zone 'Asia/Jakarta')::date = p_date;

  select coalesce(jsonb_agg(to_jsonb(g)), '[]'::jsonb)
  into v_void_by
  from (
    select x.created_by,
      coalesce(nullif(pp.full_name, ''), '') as name,
      count(*) as jumlah, sum(x.amount) as total
    from public.void_transactions x
    left join public.profiles pp on pp.user_id = x.created_by
    where x.tenant_id = v_tenant
      and (x.created_at at time zone 'Asia/Jakarta')::date = p_date
    group by x.created_by, pp.full_name
  ) g;

  select coalesce(sum(s.variance_cash), 0), count(*) filter (where s.status = 'open')
  into v_variance, v_open_shifts
  from public.cash_shifts s
  where s.tenant_id = v_tenant and s.shift_date = p_date;

  select count(*) into v_pending_qris
  from public.transactions t
  where t.tenant_id = v_tenant and t.trx_date = p_date and t.payment_status = 'menunggu';

  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'invoice', t.invoice, 'sync_flags', t.sync_flags)
    order by t.id), '[]'::jsonb)
  into v_flagged
  from (
    select * from public.transactions t2
    where t2.tenant_id = v_tenant and t2.trx_date = p_date
      and t2.sync_flags is distinct from '[]'::jsonb
    order by t2.id limit 50
  ) t;

  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name,
      'stock_base', i.stock_base, 'unit_base', i.unit_base, 'low_threshold_base', i.low_threshold)
    order by i.name), '[]'::jsonb)
  into v_low_ingredients
  from public.ingredients i
  where i.tenant_id = v_tenant and i.is_active and i.stock_base <= i.low_threshold;

  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'stock', p.stock)
    order by p.name), '[]'::jsonb)
  into v_negative_products
  from public.products p
  where p.tenant_id = v_tenant and p.stock < 0;

  return jsonb_build_object(
    'date', p_date,
    'transaction_count', v_tx_count,
    'omzet', v_omzet,
    'tunai', v_tunai,
    'qris', v_qris,
    'kasbon_baru', v_kasbon_baru,
    'kasbon_bayar_tunai', v_kasbon_bayar_tunai,
    'kasbon_bayar_qris', v_kasbon_bayar_qris,
    'kasbon_bayar_total', v_kasbon_bayar_tunai + v_kasbon_bayar_qris,
    'ppn', v_tax,
    'diskon', v_diskon,
    'hpp', round(v_hpp, 0),
    'laba_kotor', (v_omzet - v_tax) - round(v_hpp, 0),
    'pengeluaran', v_pengeluaran,
    'gaji_paid', v_gaji_paid,
    'laba_bersih', (v_omzet - v_tax) - round(v_hpp, 0) - v_pengeluaran - v_gaji_paid,
    'void_count', v_void_count,
    'void_total', v_void_total,
    'void_by_cashier', coalesce(v_void_by, '[]'::jsonb),
    'drawer_variance', v_variance,
    'open_shift_count', v_open_shifts,
    'pending_qris_count', v_pending_qris,
    'flagged_transactions', v_flagged,
    'flagged_count', jsonb_array_length(v_flagged),
    'low_ingredients', v_low_ingredients,
    'negative_stock_products', v_negative_products,
    'belum_lengkap', v_open_shifts > 0 or v_pending_qris > 0 or jsonb_array_length(v_flagged) > 0
  );
end;
$$;
revoke all on function public.panel_daily_report(date) from public, anon, authenticated;
grant execute on function public.panel_daily_report(date) to authenticated;
