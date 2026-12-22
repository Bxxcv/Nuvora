-- Keputusan pemilik 22 Des 2026: paket Gratis boleh 5 pengguna (sebelumnya 2).
-- Pro tetap 10. Fungsi diganti lewat migration baru; migration lama tidak diedit.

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
  v_limit := case when v_plan = 'Pro' then 10 else 5 end;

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
