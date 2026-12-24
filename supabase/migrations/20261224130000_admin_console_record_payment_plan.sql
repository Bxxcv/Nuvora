-- Catat pembayaran manual sekaligus aktifkan paket tenant dalam satu transaksi.
-- Root cause A: record_payment hanya memperpanjang langganan tanpa mengubah plan.

create or replace function public.admin_console_record_payment(p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data jsonb := coalesce(p_data, '{}'::jsonb);
  v_result jsonb;
  v_plan text := nullif(btrim(coalesce(v_data ->> 'plan', '')), '');
  v_tenant uuid;
begin
  if not public.is_platform_admin_secure() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;

  if not public.admin_has_permission('langganan') then
    raise exception 'AKSES_MODUL_DITOLAK' using errcode = '42501';
  end if;

  if v_plan is not null and v_plan not in ('Gratis', 'Pro') then
    raise exception 'PAKET_TIDAK_VALID' using errcode = '22023';
  end if;

  if v_plan is not null and not public.admin_has_permission('usaha') then
    raise exception 'AKSES_MODUL_DITOLAK' using errcode = '42501';
  end if;

  v_result := public.admin_write('billing', 'record_payment', v_data);

  if v_plan is not null then
    v_tenant := coalesce(
      nullif(v_result ->> 'tenant_id', '')::uuid,
      nullif(v_data ->> 'tenant_id', '')::uuid
    );
    if v_tenant is null then
      raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = '22023';
    end if;

    perform public.admin_write('tenants', 'update_tenant', jsonb_build_object(
      'id', v_tenant,
      'plan', v_plan,
      'reason', coalesce(
        nullif(btrim(coalesce(v_data ->> 'reason', '')), ''),
        'Paket ' || v_plan || ' aktif setelah pembayaran manual'
      )
    ));
  end if;

  return v_result;
end;
$$;

revoke all on function public.admin_console_record_payment(jsonb) from public, anon;
grant execute on function public.admin_console_record_payment(jsonb) to authenticated, service_role;
