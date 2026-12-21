-- Bucket foto absensi (RLS per tenant), mengikuti pola bucket foto produk.

do $$
begin
  if to_regclass('storage.buckets') is not null then
    execute $sql$
      insert into storage.buckets (id, name, public)
      values ('absensi-fotos', 'absensi-fotos', false)
      on conflict (id) do update set public = false
    $sql$;
  end if;

  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists absensi_fotos_select on storage.objects';
    execute 'drop policy if exists absensi_fotos_insert on storage.objects';
    execute 'drop policy if exists absensi_fotos_update on storage.objects';
    execute 'drop policy if exists absensi_fotos_delete on storage.objects';
    execute $sql$
      create policy absensi_fotos_select on storage.objects
        for select to authenticated
        using (bucket_id = 'absensi-fotos' and split_part(name, '/', 1) = public.current_tenant_id()::text)
    $sql$;
    execute $sql$
      create policy absensi_fotos_insert on storage.objects
        for insert to authenticated
        with check (bucket_id = 'absensi-fotos' and split_part(name, '/', 1) = public.current_tenant_id()::text)
    $sql$;
    execute $sql$
      create policy absensi_fotos_update on storage.objects
        for update to authenticated
        using (bucket_id = 'absensi-fotos' and split_part(name, '/', 1) = public.current_tenant_id()::text)
        with check (bucket_id = 'absensi-fotos' and split_part(name, '/', 1) = public.current_tenant_id()::text)
    $sql$;
    execute $sql$
      create policy absensi_fotos_delete on storage.objects
        for delete to authenticated
        using (bucket_id = 'absensi-fotos' and split_part(name, '/', 1) = public.current_tenant_id()::text)
    $sql$;
  end if;
end $$;
