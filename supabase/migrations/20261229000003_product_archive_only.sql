-- Semua "hapus produk" menjadi arsip; tidak ada hapus permanen.
-- Produk arsip tetap disimpan untuk laporan, resep, dan penjualan offline yang masih antre,
-- tetapi tersembunyi dari katalog (RLS select) dan tidak dihitung ke batas paket.

alter table public.products
  add column if not exists archived_at timestamptz;

create or replace function public.product_delete_preview(p_product_id bigint)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_prod public.products%rowtype;
  v_sold boolean := false;
  v_recipe boolean := false;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  select p.tenant_id into v_tenant from public.profiles p where p.user_id = v_uid limit 1;
  if v_tenant is null then raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  select * into v_prod
  from public.products p
  where p.id = p_product_id and p.tenant_id = v_tenant;
  if not found then raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  select exists (
    select 1
    from public.transactions t
    where t.tenant_id = v_tenant
      and jsonb_typeof(t.items) = 'array'
      and exists (
        select 1
        from jsonb_array_elements(t.items) item
        where coalesce(item->>'product_id', '') = p_product_id::text
      )
  ) into v_sold;
  select exists (
    select 1 from public.recipe_items r
    where r.tenant_id = v_tenant and r.product_id = p_product_id
  ) into v_recipe;

  return jsonb_build_object(
    'id', v_prod.id,
    'name', v_prod.name,
    'image', v_prod.image,
    'sold', v_sold,
    'used_in_recipe', v_recipe,
    'action', 'archive',
    'already_archived', v_prod.archived_at is not null
  );
end;
$$;
revoke all on function public.product_delete_preview(bigint) from public, anon, authenticated;
grant execute on function public.product_delete_preview(bigint) to authenticated;

create or replace function public.product_delete(p_product_id bigint)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_prod public.products%rowtype;
  v_sold boolean := false;
  v_recipe boolean := false;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED' using errcode = '28000'; end if;
  select p.tenant_id into v_tenant from public.profiles p where p.user_id = v_uid limit 1;
  if v_tenant is null then raise exception 'TENANT_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  select * into v_prod
  from public.products p
  where p.id = p_product_id and p.tenant_id = v_tenant
  for update;
  if not found then raise exception 'PRODUK_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;

  select exists (
    select 1
    from public.transactions t
    where t.tenant_id = v_tenant
      and jsonb_typeof(t.items) = 'array'
      and exists (
        select 1
        from jsonb_array_elements(t.items) item
        where coalesce(item->>'product_id', '') = p_product_id::text
      )
  ) into v_sold;
  select exists (
    select 1 from public.recipe_items r
    where r.tenant_id = v_tenant and r.product_id = p_product_id
  ) into v_recipe;

  if v_prod.archived_at is null then
    update public.products
    set archived_at = now(), image = ''
    where id = p_product_id and tenant_id = v_tenant;
  end if;

  return jsonb_build_object(
    'id', v_prod.id,
    'name', v_prod.name,
    'image', v_prod.image,
    'sold', v_sold,
    'used_in_recipe', v_recipe,
    'action', 'archive',
    'already_archived', v_prod.archived_at is not null
  );
end;
$$;
revoke all on function public.product_delete(bigint) from public, anon, authenticated;
grant execute on function public.product_delete(bigint) to authenticated;

-- Aplikasi versi lama yang masih memanggil DELETE langsung tetap diarsipkan, bukan dihapus.
create or replace function public.archive_product_instead_of_delete()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.products
  set archived_at = coalesce(archived_at, now()),
      image = ''
  where id = old.id and tenant_id = old.tenant_id;
  return null;
end;
$$;
revoke all on function public.archive_product_instead_of_delete() from public, anon, authenticated;

drop trigger if exists products_archive_instead_of_delete on public.products;
create trigger products_archive_instead_of_delete
  before delete on public.products
  for each row execute function public.archive_product_instead_of_delete();

-- Produk arsip tidak terlihat di katalog aplikasi baru maupun lama.
alter policy products_select_tenant on public.products
  using (tenant_id = public.current_tenant_id() and archived_at is null);
