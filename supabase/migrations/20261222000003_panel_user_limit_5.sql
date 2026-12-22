-- Paket Gratis 5 pengguna (keputusan pemilik). Fungsi panel diganti utuh; migration lama tidak diedit.

create or replace function public.panel_context_payload(p_tenant uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_created_at timestamptz;
  v_plan text;
  v_owner_user_id uuid;
  v_owner_name text;
  v_owner_email text;
  v_outlet_name text;
  v_address text;
  v_phone text;
  v_receipt text;
  v_users int;
  v_active_users int;
  v_employees int;
  v_products int;
  v_transactions int;
  v_limit int;
begin
  select t.name, t.created_at
  into v_name, v_created_at
  from public.tenants t
  where t.id = p_tenant;

  select coalesce(nullif(m.plan, ''), 'Gratis')
  into v_plan
  from public.tenant_admin_meta m
  where m.tenant_id = p_tenant;
  v_plan := coalesce(v_plan, 'Gratis');

  select
    p.user_id,
    coalesce(nullif(p.full_name, ''), nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)),
    coalesce(nullif(p.email, ''), lower(coalesce(u.email, '')))
  into v_owner_user_id, v_owner_name, v_owner_email
  from public.profiles p
  left join auth.users u on u.id = p.user_id
  where p.tenant_id = p_tenant and p.role = 'owner'
  order by p.created_at
  limit 1;

  select s.outlet_name, s.address, s.phone, s.receipt_footer
  into v_outlet_name, v_address, v_phone, v_receipt
  from public.settings s
  where s.tenant_id = p_tenant;

  select count(*), count(*) filter (where p.is_active)
  into v_users, v_active_users
  from public.profiles p
  where p.tenant_id = p_tenant;

  select count(*)
  into v_employees
  from public.profiles p
  where p.tenant_id = p_tenant and p.role = 'employee';

  select count(*)
  into v_products
  from public.products p
  where p.tenant_id = p_tenant;

  select count(*)
  into v_transactions
  from public.transactions t
  where t.tenant_id = p_tenant;

  v_limit := case when v_plan = 'Pro' then 10 else 5 end;
  v_outlet_name := coalesce(nullif(v_outlet_name, ''), v_name, '');
  v_address := coalesce(v_address, '');
  v_phone := coalesce(v_phone, '');
  v_receipt := coalesce(v_receipt, '');

  return jsonb_build_object(
    'tenant', jsonb_build_object(
      'id', p_tenant,
      'owner_user_id', v_owner_user_id,
      'owner_email', coalesce(v_owner_email, ''),
      'owner_name', coalesce(v_owner_name, ''),
      'business_name', coalesce(v_name, ''),
      'plan_name', v_plan,
      'user_limit', v_limit,
      'outlet_name', v_outlet_name,
      'outlet_address', v_address,
      'outlet_phone', v_phone,
      'receipt_info', v_receipt,
      'setup_business_name', (length(btrim(v_outlet_name)) > 0 and length(btrim(v_phone)) > 0),
      'setup_product', v_products > 0,
      'setup_employee', v_employees > 0,
      'setup_trial_tx', v_transactions > 0,
      'created_at', v_created_at
    ),
    'packageInfo', jsonb_build_object(
      'nama_paket', v_plan,
      'pengguna_terpakai', v_users,
      'aktif_terpakai', v_active_users,
      'batas_pengguna', v_limit
    )
  );
end;
$$;
