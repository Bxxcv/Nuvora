grant update (
  receipt_header,
  receipt_show_logo,
  receipt_logo_url,
  receipt_show_address,
  receipt_show_phone,
  receipt_show_cashier,
  receipt_show_customer,
  receipt_show_footer,
  receipt_show_powered_by
) on public.settings to authenticated;

drop function if exists public.panel_expense_delete(bigint);

create or replace function public.panel_expense_delete(idempotency_key text, p_expense_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_tenant uuid;
  v_key text := btrim(coalesce(idempotency_key, ''));
  v_hash text;
  v_inserted integer := 0;
  v_existing_hash text;
  v_existing_actor uuid;
  v_id bigint;
begin
  v_uid := auth.uid();
  v_tenant := public.panel_owner_tenant();
  if not public.tenant_has_pro_plan(v_tenant) then
    raise exception 'FITUR_PRO_SAJA' using errcode = '42501';
  end if;
  if v_key = '' or length(v_key) > 200 then
    raise exception 'IDEMPOTENCY_KEY_KOSONG' using errcode = '22023';
  end if;
  if p_expense_id is null or p_expense_id <= 0 then
    raise exception 'PENGELUARAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  v_hash := md5('expense.delete|' || v_tenant::text || '|' || p_expense_id::text);

  insert into public.operation_idempotency (tenant_id, actor_id, operation, idempotency_key, request_hash)
  values (v_tenant, v_uid, 'expense.delete', v_key, v_hash)
  on conflict (tenant_id, operation, idempotency_key) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select o.request_hash, o.actor_id
    into v_existing_hash, v_existing_actor
    from public.operation_idempotency o
    where o.tenant_id = v_tenant
      and o.operation = 'expense.delete'
      and o.idempotency_key = v_key;
    if v_existing_hash is distinct from v_hash or v_existing_actor is distinct from v_uid then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    return jsonb_build_object('id', p_expense_id);
  end if;

  delete from public.expenses e
  where e.id = p_expense_id and e.tenant_id = v_tenant
  returning e.id into v_id;

  if v_id is null then
    raise exception 'PENGELUARAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  return jsonb_build_object('id', v_id);
end;
$$;
revoke all on function public.panel_expense_delete(text, bigint) from public, anon;
grant execute on function public.panel_expense_delete(text, bigint) to authenticated;
