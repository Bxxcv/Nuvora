\set ON_ERROR_STOP on

begin;

insert into auth.users (id, email) values
  ('f4000000-0000-4000-8000-000000000001', 'owner-cost-a@test.local'),
  ('f4000000-0000-4000-8000-000000000002', 'employee-cost-a@test.local'),
  ('f4000000-0000-4000-8000-000000000003', 'owner-cost-b@test.local')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', 'f4000000-0000-4000-8000-000000000001', false);
select public.create_tenant('Outlet Modal A') as cost_tenant_a \gset
select set_config('test.cost_tenant_a', :'cost_tenant_a', false);
reset role;
update public.tenant_admin_meta set plan = 'Pro' where tenant_id = :'cost_tenant_a';
insert into public.profiles (user_id, tenant_id, role, full_name, email, is_active, access_mode, kasir_access)
values ('f4000000-0000-4000-8000-000000000002', :'cost_tenant_a', 'employee', 'Karyawan Modal',
  'employee-cost-a@test.local', true, 'password', true);

set role authenticated;
insert into public.products (tenant_id, name, price, stock, unit)
values (:'cost_tenant_a', 'Kopi Modal', 3000, 10, 'pcs')
returning id as cost_product \gset
select set_config('test.cost_product', :'cost_product', false);
select public.shift_open('cost-test-device', 0, false, 'cost-test-shift') ->> 'id' as cost_shift \gset
select set_config('test.cost_shift', :'cost_shift', false);

-- A sale with no configured product or recipe cost keeps its immutable empty snapshot.
select public.create_sale_v3('cost-sale-before', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.cost_product')::bigint, 'qty', 1)),
  'payment_method', 'Tunai', 'cash_received', 3000, 'device_id', 'cost-test-device'
)) as sale_before \gset
reset role;
select (items->0)::text as old_item_snapshot
from public.transactions where id = (:'sale_before'::jsonb ->> 'id')::bigint \gset

set role authenticated;
select set_config('request.jwt.claim.sub', 'f4000000-0000-4000-8000-000000000001', false);
do $$
begin
  begin
    perform public.product_cost_set(current_setting('test.cost_product')::bigint, 0::numeric);
    raise exception 'Modal nol tidak ditolak';
  exception when sqlstate '22023' then
    null;
  end;
end $$;
select public.product_cost_set(current_setting('test.cost_product')::bigint, 1000::numeric);
select public.panel_purchase_create('cost-purchase-1', jsonb_build_object(
  'product_id', current_setting('test.cost_product')::bigint,
  'qty', 2, 'unit_cost', 2000, 'purchase_date', (now() at time zone 'Asia/Jakarta')::date::text,
  'money_source', 'pemilik'
));
select public.create_sale_v3('cost-sale-after', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', current_setting('test.cost_product')::bigint, 'qty', 3)),
  'payment_method', 'Tunai', 'cash_received', 9000, 'device_id', 'cost-test-device'
)) as sale_after \gset
select 1 / case when exists (
  select 1
  from jsonb_array_elements(public.pos_transaction_list()->'transactions') t
  cross join lateral jsonb_array_elements(t->'items') i
  where t->>'id' = (:'sale_after'::jsonb ->> 'id') and i ? 'unit_cost' and i ? 'cogs'
) then 1 else 0 end as assert_owner_can_read_item_cost_snapshot;
reset role;
select 1 / case when (
  select abs((items->0->>'unit_cost')::numeric - 1181.8182) < 0.0001
    and (items->0->>'cogs')::numeric = 3545.4546
  from public.transactions where id = (:'sale_after'::jsonb ->> 'id')::bigint
) then 1 else 0 end as assert_purchase_average_cost_snapshot;
select 1 / case when (
  select abs(avg_cost - 1181.8182) < 0.0001
  from public.product_costs
  where tenant_id = current_setting('test.cost_tenant_a')::uuid
    and product_id = current_setting('test.cost_product')::bigint
) then 1 else 0 end as assert_average_cost_after_purchase;
select 1 / case when (
  select items->0 = :'old_item_snapshot'::jsonb
  from public.transactions where id = (:'sale_before'::jsonb ->> 'id')::bigint
) then 1 else 0 end as assert_old_transaction_not_rewritten;

set role authenticated;
select set_config('request.jwt.claim.sub', 'f4000000-0000-4000-8000-000000000001', false);
insert into public.products (tenant_id, name, price, stock, unit)
values (current_setting('test.cost_tenant_a')::uuid, 'Roti Resep', 20000, 3, 'pcs')
returning id as recipe_product \gset
select public.ingredient_create('Tepung Modal', 'g', 0) as cost_ingredient \gset
select set_config('test.cost_ingredient', (:'cost_ingredient'::jsonb ->> 'id'), false);
reset role;
update public.ingredients set stock_base = 10000, avg_cost = 2
where id = current_setting('test.cost_ingredient')::bigint;
set role authenticated;
select public.recipe_set(
  (:'recipe_product')::bigint,
  jsonb_build_array(jsonb_build_object(
    'ingredient_id', current_setting('test.cost_ingredient')::bigint,
    'qty_base', 50
  ))
);
select public.product_cost_set((:'recipe_product')::bigint, 5000::numeric);
select public.create_sale_v3('cost-sale-recipe', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', (:'recipe_product')::bigint, 'qty', 2)),
  'payment_method', 'Tunai', 'cash_received', 40000, 'device_id', 'cost-test-device'
)) as recipe_sale \gset
reset role;
select 1 / case when (
  select (items->0->>'unit_cost')::numeric = 100
    and (items->0->>'cogs')::numeric = 200
  from public.transactions where id = (:'recipe_sale'::jsonb ->> 'id')::bigint
) then 1 else 0 end as assert_recipe_cost_overrides_product_cost;

set role authenticated;
select set_config('request.jwt.claim.sub', 'f4000000-0000-4000-8000-000000000002', false);
select 1 / case when (
  select not (public.product_cost_list()->>'can_manage')::boolean
    and jsonb_array_length(public.product_cost_list()->'costs') = 0
) then 1 else 0 end as assert_employee_cannot_read_product_cost;
select 1 / case when (
  select count(*) = 0 from public.product_costs
) then 1 else 0 end as assert_product_cost_rls_hides_rows_from_employee;
select 1 / case when (
  select not exists (
    select 1
    from jsonb_array_elements(public.pos_transaction_list()->'transactions') t
    cross join lateral jsonb_array_elements(t->'items') i
    where i ? 'unit_cost' or i ? 'cogs'
  )
) then 1 else 0 end as assert_employee_transaction_items_sanitized;
do $$
begin
  begin
    perform public.product_cost_set(current_setting('test.cost_product')::bigint, 900::numeric);
    raise exception 'Employee dapat mengubah modal produk';
  exception when insufficient_privilege then
    null;
  end;
  begin
    perform items from public.transactions;
    raise exception 'Employee dapat membaca snapshot HPP mentah';
  exception when insufficient_privilege then
    null;
  end;
end $$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', 'f4000000-0000-4000-8000-000000000003', false);
select public.create_tenant('Outlet Modal B') as cost_tenant_b \gset
do $$
begin
  begin
    perform public.product_cost_set(current_setting('test.cost_product')::bigint, 500::numeric);
    raise exception 'Pemilik tenant B dapat mengubah modal tenant A';
  exception when sqlstate 'P0001' then
    if sqlerrm not like '%PRODUK_TIDAK_DITEMUKAN%' then raise; end if;
  end;
  begin
    perform public.cash_shift_components(current_setting('test.cost_shift')::uuid);
    raise exception 'Pemilik tenant B dapat membaca komponen shift tenant A';
  exception when sqlstate 'P0001' then
    if sqlerrm not like '%SHIFT_TIDAK_DITEMUKAN%' then raise; end if;
  end;
end $$;

rollback;

select 1 as specs_product_costs_test_pass;
