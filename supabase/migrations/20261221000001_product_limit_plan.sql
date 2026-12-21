-- Batas produk paket Gratis: 1.000 produk; paket Pro tidak dibatasi.
-- Ditegakkan di server (trigger), bukan hanya di UI.

create or replace function public.enforce_product_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text := 'Gratis';
  v_count integer := 0;
begin
  select coalesce(m.plan, 'Gratis') into v_plan
  from public.tenant_admin_meta m
  where m.tenant_id = new.tenant_id;

  if coalesce(v_plan, 'Gratis') = 'Pro' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext('produk_limit:' || new.tenant_id::text));

  select count(*) into v_count
  from public.products
  where tenant_id = new.tenant_id;

  if v_count >= 1000 then
    raise exception 'Batas paket Gratis: maksimal 1000 produk. Upgrade ke Pro untuk menambah produk.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists products_enforce_plan_limit on public.products;
create trigger products_enforce_plan_limit
  before insert on public.products
  for each row execute function public.enforce_product_limit();

revoke all on function public.enforce_product_limit() from public, anon, authenticated;
