begin;

select set_config('test.jakarta_date', ((now() at time zone 'Asia/Jakarta')::date)::text, false);

insert into auth.users (id, email) values
  ('c1111111-1111-1111-1111-111111111111', 'owner-e4-a@test.local'),
  ('c2222222-2222-2222-2222-222222222222', 'emp-e4-a@test.local'),
  ('c3333333-3333-3333-3333-333333333333', 'owner-e4-b@test.local'),
  ('c4444444-4444-4444-4444-444444444444', 'owner-e4-free@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
select public.create_tenant('Usaha E4 A');
select public.panel_employee_add('c2222222-2222-2222-2222-222222222222', 'password');
select set_config('request.jwt.claim.sub', 'c3333333-3333-3333-3333-333333333333', false);
select public.create_tenant('Usaha E4 B');
select set_config('request.jwt.claim.sub', 'c4444444-4444-4444-4444-444444444444', false);
select public.create_tenant('Usaha E4 Free');
reset role;

update public.tenant_admin_meta m
set plan = 'Pro'
from public.tenants t
where t.id = m.tenant_id and t.name in ('Usaha E4 A', 'Usaha E4 B');

set role authenticated;
select set_config('request.jwt.claim.sub', 'c4444444-4444-4444-4444-444444444444', false);
do $$
declare
  v_blocked boolean := false;
begin
  begin
    perform public.panel_finance_overview(
      current_setting('test.jakarta_date')::date - 7,
      current_setting('test.jakarta_date')::date
    );
    raise exception 'Finance Free tidak ditolak';
  exception when others then
    if sqlerrm not like '%FITUR_PRO_SAJA%' then raise; end if;
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Finance Free lolos'; end if;

  v_blocked := false;
  begin
    perform public.panel_expense_create('e4-exp-free', jsonb_build_object(
      'category', 'lain', 'description', 'Coba gratis', 'amount', 1000
    ));
    raise exception 'Pengeluaran Free tidak ditolak';
  exception when others then
    if sqlerrm not like '%FITUR_PRO_SAJA%' then raise; end if;
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Pengeluaran Free lolos'; end if;
end $$;
reset role;

update public.settings
set tax_rate = 0
where tenant_id = (select id from public.tenants where name = 'Usaha E4 A' limit 1);

insert into public.products (tenant_id, name, price, stock, unit)
values (
  (select id from public.tenants where name = 'Usaha E4 A' limit 1),
  'Produk E4', 10000, 10, 'pcs'
);

set role authenticated;
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);

-- Pengeluaran: validasi, idempotency, daftar, dan idempotency conflict.
do $$
declare
  v_payload jsonb := jsonb_build_object(
    'expense_date', current_date,
    'category', 'sewa',
    'description', 'Sewa kios',
    'paid_to', 'Pak Andi',
    'amount', 50000,
    'note', 'nota-01'
  );
  v_expense jsonb;
  v_id bigint;
  v_blocked boolean := false;
begin
  v_expense := public.panel_expense_create('e4-exp-1', v_payload);
  v_id := (v_expense->>'id')::bigint;
  perform set_config('test.expense_id', v_id::text, false);
  if v_expense->>'category' <> 'sewa' then raise exception 'Kategori pengeluaran salah: %', v_expense->>'category'; end if;
  if (v_expense->>'amount')::numeric <> 50000 then raise exception 'Nominal pengeluaran salah: %', v_expense->>'amount'; end if;
  if v_expense->>'paid_to' <> 'Pak Andi' then raise exception 'Dari siapa pengeluaran salah'; end if;
  if v_expense->>'note' <> 'nota-01' then raise exception 'Catatan pengeluaran salah'; end if;
  if v_expense->>'expense_date' <> current_date::text then raise exception 'Tanggal pengeluaran salah'; end if;
  if v_expense ? 'tenant_id' or v_expense ? 'idempotency_key' then raise exception 'Field internal pengeluaran bocor'; end if;

  v_expense := public.panel_expense_create('e4-exp-1', v_payload);
  if (v_expense->>'id')::bigint <> v_id then raise exception 'Idempotency pengeluaran membuat baris baru'; end if;
  if (select count(*) from public.expenses) <> 1 then raise exception 'Jumlah pengeluaran setelah retry salah'; end if;

  begin
    perform public.panel_expense_create('e4-exp-1', v_payload || '{"description":"Sewa berubah"}'::jsonb);
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Konflik idempotency pengeluaran diterima'; end if;

  v_blocked := false;
  begin
    perform public.panel_expense_create('e4-exp-invalid-1', v_payload || '{"category":"bonus"}'::jsonb);
  exception when invalid_parameter_value then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Kategori pengeluaran invalid diterima'; end if;

  v_blocked := false;
  begin
    perform public.panel_expense_create('e4-exp-invalid-2', v_payload || '{"amount":0}'::jsonb);
  exception when invalid_parameter_value then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Nominal pengeluaran nol diterima'; end if;

  v_blocked := false;
  begin
    perform public.panel_expense_create('e4-exp-invalid-3', v_payload || '{"description":"   "}'::jsonb);
  exception when invalid_parameter_value then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Keterangan kosong diterima'; end if;
end $$;

-- Karyawan ditolak membuat pengeluaran dan tidak melihat data tenant.
select set_config('request.jwt.claim.sub', 'c2222222-2222-2222-2222-222222222222', false);
do $$
declare
  v_count integer;
  v_blocked boolean := false;
begin
  select count(*) into v_count from public.expenses;
  if v_count <> 0 then raise exception 'Karyawan melihat pengeluaran: %', v_count; end if;

  begin
    perform public.panel_expense_create('e4-exp-emp', jsonb_build_object(
      'category', 'lain', 'description', 'Coba karyawan', 'amount', 1000
    ));
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Karyawan bisa membuat pengeluaran'; end if;
end $$;

-- Owner tenant lain tidak melihat atau menghapus pengeluaran tenant A.
select set_config('request.jwt.claim.sub', 'c3333333-3333-3333-3333-333333333333', false);
do $$
declare
  v_count integer;
  v_blocked boolean := false;
begin
  select count(*) into v_count from public.expenses;
  if v_count <> 0 then raise exception 'Tenant B melihat pengeluaran A: %', v_count; end if;

  begin
    perform public.panel_expense_delete('e4-exp-del-b', current_setting('test.expense_id')::bigint);
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Tenant B bisa menghapus pengeluaran A'; end if;
end $$;

-- Pembelian: stok bertambah, total benar, idempotent, dan ledger purchase tercatat.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
do $$
declare
  v_product_id bigint := (
    select p.id from public.products p
    join public.tenants t on t.id = p.tenant_id
    where t.name = 'Usaha E4 A' and p.name = 'Produk E4'
    limit 1
  );
  v_payload jsonb := jsonb_build_object(
    'purchase_date', current_date,
    'product_id', v_product_id,
    'qty', 5,
    'unit_cost', 8000,
    'supplier', 'CV Sumber',
    'note', 'nota-02'
  );
  v_purchase jsonb;
  v_id bigint;
  v_blocked boolean := false;
begin
  perform set_config('test.product_id', v_product_id::text, false);

  v_purchase := public.panel_purchase_create('e4-pur-1', v_payload);
  v_id := (v_purchase->>'id')::bigint;
  perform set_config('test.purchase_id', v_id::text, false);
  if (v_purchase->>'total')::numeric <> 40000 then raise exception 'Total pembelian salah: %', v_purchase->>'total'; end if;
  if (v_purchase->>'stock_after')::integer <> 15 then raise exception 'Stock after pembelian salah: %', v_purchase->>'stock_after'; end if;
  if v_purchase->>'product_name' <> 'Produk E4' then raise exception 'Nama produk pembelian salah'; end if;
  if v_purchase->>'supplier' <> 'CV Sumber' then raise exception 'Supplier pembelian salah'; end if;
  if (select stock from public.products where id = v_product_id) <> 15 then raise exception 'Stok produk tidak bertambah'; end if;

  v_purchase := public.panel_purchase_create('e4-pur-1', v_payload);
  if (v_purchase->>'id')::bigint <> v_id then raise exception 'Idempotency pembelian membuat baris baru'; end if;
  if (select stock from public.products where id = v_product_id) <> 15 then raise exception 'Stok berubah saat retry pembelian'; end if;
  if (select count(*) from public.purchases) <> 1 then raise exception 'Jumlah pembelian setelah retry salah'; end if;

  begin
    perform public.panel_purchase_create('e4-pur-1', v_payload || '{"qty":6}'::jsonb);
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Konflik idempotency pembelian diterima'; end if;

  v_blocked := false;
  begin
    perform public.panel_purchase_create('e4-pur-invalid-1', v_payload || '{"qty":0}'::jsonb);
  exception when invalid_parameter_value then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Qty pembelian nol diterima'; end if;

  v_blocked := false;
  begin
    perform public.panel_purchase_create('e4-pur-invalid-2', v_payload || '{"unit_cost":"abc"}'::jsonb);
  exception when invalid_parameter_value then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Harga beli invalid diterima'; end if;
end $$;

-- Verifikasi ledger sebagai pemilik database.
reset role;
do $$
declare
  v_tenant uuid := (select id from public.tenants where name = 'Usaha E4 A' limit 1);
  v_product_id bigint := current_setting('test.product_id')::bigint;
  v_movement public.stock_movements%rowtype;
  v_count integer;
begin
  select * into v_movement
  from public.stock_movements sm
  where sm.tenant_id = v_tenant and sm.product_id = v_product_id and sm.reason = 'purchase'
  order by sm.id desc
  limit 1;
  if not found then raise exception 'Ledger purchase tidak tercatat'; end if;
  if v_movement.delta <> 5 or v_movement.stock_before <> 10 or v_movement.stock_after <> 15 then
    raise exception 'Saldo ledger purchase salah: %/%/%', v_movement.stock_before, v_movement.delta, v_movement.stock_after;
  end if;
  if v_movement.operation <> 'stock.purchase' then raise exception 'Operation ledger purchase salah'; end if;
  if v_movement.idempotency_key <> 'e4-pur-1' then raise exception 'Idempotency ledger purchase salah'; end if;
  if v_movement.reference <> 'purchase:e4-pur-1' then raise exception 'Reference ledger purchase salah'; end if;
  if v_movement.request_hash is null or length(v_movement.request_hash) <> 32 then raise exception 'Request hash ledger purchase salah'; end if;
  if v_movement.actor_id <> 'c1111111-1111-1111-1111-111111111111'::uuid then raise exception 'Actor ledger purchase salah'; end if;

  select count(*) into v_count
  from public.stock_movements sm
  where sm.tenant_id = v_tenant and sm.product_id = v_product_id and sm.reason = 'purchase';
  if v_count <> 1 then raise exception 'Baris ledger purchase ganda: %', v_count; end if;

  select count(*) into v_count
  from public.operation_idempotency oi
  where oi.tenant_id = v_tenant and oi.operation = 'stock.purchase' and oi.idempotency_key = 'e4-pur-1';
  if v_count <> 1 then raise exception 'Operation idempotency purchase salah: %', v_count; end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', 'c2222222-2222-2222-2222-222222222222', false);
do $$
declare
  v_count integer;
  v_blocked boolean := false;
begin
  select count(*) into v_count from public.purchases;
  if v_count <> 0 then raise exception 'Karyawan melihat pembelian: %', v_count; end if;

  begin
    perform public.panel_purchase_create('e4-pur-emp', jsonb_build_object(
      'product_id', current_setting('test.product_id')::bigint, 'qty', 1, 'unit_cost', 1000
    ));
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Karyawan bisa membuat pembelian'; end if;

  v_blocked := false;
  begin
    perform public.panel_finance_overview(
      current_setting('test.jakarta_date')::date - 7,
      current_setting('test.jakarta_date')::date
    );
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Karyawan bisa membaca ringkasan keuangan'; end if;
end $$;

select set_config('request.jwt.claim.sub', 'c3333333-3333-3333-3333-333333333333', false);
do $$
declare
  v_count integer;
  v_overview jsonb;
  v_blocked boolean := false;
begin
  select count(*) into v_count from public.purchases;
  if v_count <> 0 then raise exception 'Tenant B melihat pembelian A: %', v_count; end if;

  begin
    perform public.panel_purchase_create('e4-pur-b', jsonb_build_object(
      'product_id', current_setting('test.product_id')::bigint, 'qty', 1, 'unit_cost', 1000
    ));
  exception when raise_exception then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Tenant B bisa membeli produk tenant A'; end if;

  v_overview := public.panel_finance_overview(
    current_setting('test.jakarta_date')::date - 7,
    current_setting('test.jakarta_date')::date
  );
  if (v_overview->'summary'->>'sales')::numeric <> 0
    or (v_overview->'summary'->>'expenses')::numeric <> 0
    or (v_overview->'summary'->>'purchases')::numeric <> 0
    or (v_overview->'summary'->>'profit')::numeric <> 0 then
    raise exception 'Ringkasan tenant B tidak kosong: %', v_overview->'summary';
  end if;
  if jsonb_array_length(v_overview->'expenses') <> 0 or jsonb_array_length(v_overview->'purchases') <> 0 then
    raise exception 'Daftar tenant B bocor';
  end if;
end $$;

-- Ringkasan laba: penjualan - pengeluaran; pembelian tidak mengurangi laba.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
do $$
declare
  v_product_id bigint := current_setting('test.product_id')::bigint;
  v_overview jsonb;
  v_sale jsonb;
  v_result jsonb;
  v_count integer;
  v_blocked boolean := false;
begin
  select count(*) into v_count from public.expenses;
  if v_count <> 1 then raise exception 'Owner A tidak melihat pengeluaran sendiri'; end if;

  v_sale := public.create_sale_v2('e4-sale-1', jsonb_build_object(
    'items', jsonb_build_array(jsonb_build_object('product_id', v_product_id, 'qty', 3)),
    'payment_method', 'Tunai',
    'cash_received', 30000
  ));
  if (v_sale->>'total')::numeric <> 30000 then raise exception 'Total sale E4 salah: %', v_sale->>'total'; end if;

  v_overview := public.panel_finance_overview(
    current_setting('test.jakarta_date')::date - 7,
    current_setting('test.jakarta_date')::date
  );
  if (v_overview->'summary'->>'sales')::numeric <> 30000 then raise exception 'Ringkasan penjualan salah: %', v_overview->'summary'; end if;
  if (v_overview->'summary'->>'expenses')::numeric <> 50000 then raise exception 'Ringkasan pengeluaran salah: %', v_overview->'summary'; end if;
  if (v_overview->'summary'->>'purchases')::numeric <> 40000 then raise exception 'Ringkasan pembelian salah: %', v_overview->'summary'; end if;
  if (v_overview->'summary'->>'profit')::numeric <> -20000 then raise exception 'Laba sederhana salah: %', v_overview->'summary'; end if;
  if jsonb_array_length(v_overview->'expenses') <> 1 or jsonb_array_length(v_overview->'purchases') <> 1 then raise exception 'Daftar keuangan owner A salah'; end if;
  if v_overview->'expenses'->0->>'description' <> 'Sewa kios' then raise exception 'Deskripsi pengeluaran pada overview salah'; end if;
  if v_overview->'purchases'->0->>'supplier' <> 'CV Sumber' then raise exception 'Supplier pembelian pada overview salah'; end if;
  if v_overview->'products'->0->>'name' <> 'Produk E4' then raise exception 'Daftar produk untuk pembelian salah'; end if;

  v_result := public.panel_expense_delete('e4-exp-del-1', current_setting('test.expense_id')::bigint);
  if (v_result->>'id')::bigint <> current_setting('test.expense_id')::bigint then raise exception 'Delete pengeluaran salah'; end if;
  v_overview := public.panel_finance_overview(
    current_setting('test.jakarta_date')::date - 7,
    current_setting('test.jakarta_date')::date
  );
  if (v_overview->'summary'->>'expenses')::numeric <> 0 or (v_overview->'summary'->>'profit')::numeric <> 30000 then
    raise exception 'Ringkasan setelah delete salah: %', v_overview->'summary';
  end if;
  if jsonb_array_length(v_overview->'expenses') <> 0 then raise exception 'Pengeluaran masih ada setelah delete'; end if;

  v_result := public.panel_expense_delete('e4-exp-del-1', current_setting('test.expense_id')::bigint);
  if (v_result->>'id')::bigint <> current_setting('test.expense_id')::bigint then raise exception 'Replay delete pengeluaran salah'; end if;

  begin
    perform public.panel_expense_delete('e4-exp-del-1', current_setting('test.expense_id')::bigint + 1);
  exception when raise_exception then
    if sqlerrm <> 'IDEMPOTENCY_CONFLICT' then raise; end if;
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Konflik idempotency delete pengeluaran diterima'; end if;
  v_blocked := false;

  begin
    perform public.panel_expense_delete('e4-exp-del-missing', 999999999);
  exception when raise_exception then
    if sqlerrm <> 'PENGELUARAN_TIDAK_DITEMUKAN' then raise; end if;
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Delete pengeluaran tidak ada seharusnya gagal'; end if;

  v_blocked := false;
  begin
    perform public.panel_finance_overview(current_date, current_date - 1);
  exception when invalid_parameter_value then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Rentang tanggal terbalik diterima'; end if;
end $$;

rollback;

select 1 as expenses_purchases_test_pass;
