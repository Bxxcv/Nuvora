\set ON_ERROR_STOP on

begin;

insert into auth.users (id, email) values
  ('e3000000-0000-4000-8000-000000000001', 'owner-finance-pos@test.local'),
  ('e3000000-0000-4000-8000-000000000002', 'employee-finance-pos@test.local'),
  ('e3000000-0000-4000-8000-000000000003', 'employee-no-finance-pos@test.local'),
  ('e3000000-0000-4000-8000-000000000004', 'other-owner-finance-pos@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Outlet Keuangan POS') as finance_pos_tenant \gset
select set_config('test.finance_pos_tenant', :'finance_pos_tenant', false);
reset role;
update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'finance_pos_tenant';
set role authenticated;
insert into public.products (tenant_id, name, price, stock, unit)
values (:'finance_pos_tenant', 'Kopi', 10000, 4, 'pcs')
returning id as finance_pos_product \gset
select set_config('test.finance_pos_product', :'finance_pos_product', false);
select public.shift_open('finance-pos-device', 100000, false, 'finance-pos-shift') as finance_pos_shift \gset
select set_config('test.finance_pos_shift', (:'finance_pos_shift'::jsonb ->> 'id'), false);
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000004', false);
select public.create_tenant('Outlet Keuangan Lain') as other_finance_pos_tenant \gset
select set_config('test.other_finance_pos_tenant', :'other_finance_pos_tenant', false);
reset role;
update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'other_finance_pos_tenant';

insert into public.profiles
  (user_id, tenant_id, role, full_name, email, is_active, access_mode, kasir_access, purchase_access)
values
  ('e3000000-0000-4000-8000-000000000002', :'finance_pos_tenant', 'employee', 'Karyawan Berizin', 'employee-finance-pos@test.local', true, 'password', true, true),
  ('e3000000-0000-4000-8000-000000000003', :'finance_pos_tenant', 'employee', 'Karyawan Tanpa Izin', 'employee-no-finance-pos@test.local', true, 'password', true, false);

select 1 / case when (
  select not p.purchase_access
  from public.profiles p where p.user_id = 'e3000000-0000-4000-8000-000000000003'
) then 1 else 0 end as assert_purchase_access_defaults_off;

-- Pemilik dapat menyimpan pembelian dari uang laci dan membukukan cash-out.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000001', false);
select public.panel_purchase_create('finance-pos-owner-purchase', jsonb_build_object(
  'purchase_date', (now() at time zone 'Asia/Jakarta')::date::text,
  'product_id', current_setting('test.finance_pos_product')::bigint,
  'qty', 2, 'unit_cost', 4000, 'supplier', 'Toko', 'note', '',
  'money_source', 'laci', 'shift_id', current_setting('test.finance_pos_shift')
)) as owner_purchase \gset
select 1 / case when (
  select money_source = 'laci' and shift_id = current_setting('test.finance_pos_shift')::uuid
  from public.purchases where id = (:'owner_purchase'::jsonb ->> 'id')::bigint
) then 1 else 0 end as assert_purchase_source_saved;
reset role;
select 1 / case when (
  select kind = 'purchase_out' and amount = 8000
  from public.cash_movements where idempotency_key = 'purchase-cash:finance-pos-owner-purchase'
) then 1 else 0 end as assert_purchase_cash_ledger;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000001', false);
select public.panel_expense_create('finance-pos-owner-expense', jsonb_build_object(
  'expense_date', (now() at time zone 'Asia/Jakarta')::date::text,
  'category', 'lain', 'description', 'Kantong plastik', 'paid_to', 'Toko', 'amount', '3000',
  'note', '', 'money_source', 'laci', 'shift_id', current_setting('test.finance_pos_shift')
)) as owner_expense \gset
select 1 / case when (
  select money_source = 'laci' and shift_id = current_setting('test.finance_pos_shift')::uuid
  from public.expenses where id = (:'owner_expense'::jsonb ->> 'id')::bigint
) then 1 else 0 end as assert_expense_source_saved;
reset role;
select 1 / case when (
  select kind = 'expense_out' and amount = 3000
  from public.cash_movements where idempotency_key = 'expense-cash:finance-pos-owner-expense'
) then 1 else 0 end as assert_expense_cash_ledger;
select 1 / case when (
  select (components ->> 'cash_out')::numeric = 11000
    and (components ->> 'expected_cash')::numeric = 89000
  from (select public.cash_shift_components(current_setting('test.finance_pos_shift')::uuid) as components) shift
) then 1 else 0 end as assert_cash_shift_expected_after_outflows;
set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000004', false);
do $$
begin
  begin
    perform public.cash_shift_components(current_setting('test.finance_pos_shift')::uuid);
    raise exception 'User dari tenant lain dapat membaca komponen kas';
  exception when sqlstate 'P0001' then
    if sqlerrm not like '%SHIFT_TIDAK_DITEMUKAN%' then raise; end if;
  end;
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000001', false);
select public.panel_expense_create('finance-pos-owner-historical-expense', jsonb_build_object(
  'expense_date', ((now() at time zone 'Asia/Jakarta')::date - 1)::text,
  'category', 'lain', 'description', 'Catatan kemarin', 'amount', '1000'
)) as owner_historical_expense \gset
select set_config('test.finance_pos_historical_expense', (:'owner_historical_expense'::jsonb ->> 'id'), false);

-- Employee without purchase_access is denied by both write RPCs.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000003', false);
do $$
begin
  begin
    perform public.panel_expense_create('finance-pos-denied-expense', jsonb_build_object(
      'category', 'lain', 'description', 'Ditolak', 'amount', '1000', 'money_source', 'pemilik'
    ));
    raise exception 'Expense RPC tidak menolak karyawan tanpa izin';
  exception when insufficient_privilege then
    if sqlerrm not like '%PEMBELIAN_DITOLAK%' then raise; end if;
  end;
  begin
    perform public.panel_purchase_create('finance-pos-denied-purchase', jsonb_build_object(
      'product_id', current_setting('test.finance_pos_product'), 'qty', '1',
      'unit_cost', '1000', 'money_source', 'pemilik'
    ));
    raise exception 'Purchase RPC tidak menolak karyawan tanpa izin';
  exception when insufficient_privilege then
    if sqlerrm not like '%PEMBELIAN_DITOLAK%' then raise; end if;
  end;
end $$;
reset role;

-- A separate tenant also has a record that must remain invisible cross-tenant.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000004', false);
select public.panel_expense_create('finance-pos-other-tenant-expense', jsonb_build_object(
  'category', 'lain', 'description', 'Outlet lain', 'amount', '1500'
)) as other_tenant_expense \gset
select set_config('test.finance_pos_other_expense', (:'other_tenant_expense'::jsonb ->> 'id'), false);
reset role;

-- Authorized employee may record today's entries, defaults old clients to owner-funded.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000002', false);
select public.panel_expense_create('finance-pos-employee-expense', jsonb_build_object(
  'expense_date', (now() at time zone 'Asia/Jakarta')::date::text,
  'category', 'lain', 'description', 'Air minum', 'amount', '2000'
)) as employee_expense \gset
select set_config('test.finance_pos_employee_expense', (:'employee_expense'::jsonb ->> 'id'), false);
select 1 / case when (
  select money_source = 'pemilik' and created_by = auth.uid()
  from public.expenses where id = current_setting('test.finance_pos_employee_expense')::bigint
) then 1 else 0 end as assert_legacy_source_default;

select public.panel_purchase_create('finance-pos-employee-purchase', jsonb_build_object(
  'purchase_date', (now() at time zone 'Asia/Jakarta')::date::text,
  'product_id', current_setting('test.finance_pos_product'), 'qty', '1',
  'unit_cost', '3500', 'supplier', '', 'note', '', 'money_source', 'pemilik'
)) as employee_purchase \gset
select set_config('test.finance_pos_employee_purchase', (:'employee_purchase'::jsonb ->> 'id'), false);

-- RLS permits the employee to see their own today records, but not another
-- employee's rows or any historical entries; owner scope remains full.
select 1 / case when (
  select count(*) = 1 from public.expenses
  where id = current_setting('test.finance_pos_employee_expense')::bigint
) then 1 else 0 end as assert_employee_reads_own_expense_today;
select 1 / case when (select count(*) = 0 from public.expenses where created_by = 'e3000000-0000-4000-8000-000000000001') then 1 else 0 end as assert_employee_cannot_read_owner_expenses;
select 1 / case when (
  select count(*) = 0 from public.expenses where id = current_setting('test.finance_pos_historical_expense')::bigint
) then 1 else 0 end as assert_employee_cannot_read_historical_expense;
select 1 / case when (
  select count(*) = 0 from public.expenses where id = current_setting('test.finance_pos_other_expense')::bigint
) then 1 else 0 end as assert_employee_cannot_read_cross_tenant_expense;
select 1 / case when (
  select count(*) = 1 from public.purchases
  where id = current_setting('test.finance_pos_employee_purchase')::bigint
) then 1 else 0 end as assert_employee_reads_own_purchase_today;

do $$
begin
  begin
    perform public.panel_expense_create('finance-pos-employee-old-date', jsonb_build_object(
      'expense_date', ((now() at time zone 'Asia/Jakarta')::date - 1)::text,
      'category', 'lain', 'description', 'Tanggal lama', 'amount', '1000'
    ));
    raise exception 'Karyawan berhasil mencatat pengeluaran di luar hari ini';
  exception when invalid_parameter_value then
    if sqlerrm not like '%TANGGAL_TIDAK_VALID%' then raise; end if;
  end;
end $$;
reset role;

-- New permission-setting switch uses the already-installed purchase_access column.
set role authenticated;
select set_config('request.jwt.claim.sub', 'e3000000-0000-4000-8000-000000000001', false);
select public.panel_employee_set_access('e3000000-0000-4000-8000-000000000003', p_purchase_access => true);
select 1 / case when (
  select p.purchase_access from public.profiles p
  where p.user_id = 'e3000000-0000-4000-8000-000000000003'
) then 1 else 0 end as assert_existing_permission_switch_column;
select 1 / case when (select count(*) = 3 from public.expenses) then 1 else 0 end as assert_owner_reads_all_tenant_expenses;
reset role;

rollback;
