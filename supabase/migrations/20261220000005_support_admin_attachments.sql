-- Admin dapat membalas chat dengan lampiran (gambar/PDF, maks. 3 file, 5 MB)
-- dan mengunggahnya ke bucket privat support-attachments.

create or replace function public.admin_support_storage_path_ok(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_parts text[] := string_to_array(coalesce(p_name, ''), '/');
  v_tenant uuid;
  v_user uuid;
begin
  if not public.admin_can_access_support() then
    return false;
  end if;
  if coalesce(array_length(v_parts, 1), 0) <> 3 then
    return false;
  end if;
  if v_parts[3] = '' or position('..' in v_parts[3]) > 0 or v_parts[3] ~ '[^A-Za-z0-9._-]' then
    return false;
  end if;
  begin
    v_tenant := v_parts[1]::uuid;
    v_user := v_parts[2]::uuid;
  exception when others then
    return false;
  end;
  return exists (
    select 1 from public.profiles p
    where p.tenant_id = v_tenant and p.user_id = v_user
  );
end;
$$;
revoke all on function public.admin_support_storage_path_ok(text) from public, anon;
grant execute on function public.admin_support_storage_path_ok(text) to authenticated;

drop function if exists public.admin_support_reply(uuid, uuid, text);

create or replace function public.admin_support_reply(
  p_tenant_id uuid,
  p_user_id uuid,
  p_body text default '',
  p_attachments jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
  v_attachments jsonb := coalesce(p_attachments, '[]'::jsonb);
  v_att jsonb;
  v_prefix text;
  v_path text;
  v_rest text;
  v_file_name text;
  v_mime text;
  v_size bigint;
  v_id bigint;
  v_attachment_id bigint;
  v_created_at timestamptz;
  v_actor_name text;
  v_out jsonb := '[]'::jsonb;
begin
  if not public.is_platform_admin_secure() then
    raise exception 'AKSES_SUPER_ADMIN_DITOLAK' using errcode = '42501';
  end if;
  if not public.admin_has_permission('pengguna') then
    raise exception 'AKSES_MODUL_DITOLAK' using errcode = '42501';
  end if;

  if length(v_body) > 2000 then
    raise exception 'PESAN_TERLALU_PANJANG' using errcode = '22023';
  end if;
  if jsonb_typeof(v_attachments) = 'null' then
    v_attachments := '[]'::jsonb;
  end if;
  if jsonb_typeof(v_attachments) <> 'array' then
    raise exception 'LAMPIRAN_TIDAK_VALID' using errcode = '22023';
  end if;
  if jsonb_array_length(v_attachments) > 3 then
    raise exception 'LAMPIRAN_TERLALU_BANYAK' using errcode = '22023';
  end if;
  if v_body = '' and jsonb_array_length(v_attachments) = 0 then
    raise exception 'PESAN_KOSONG' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.support_messages m
    where m.tenant_id = p_tenant_id and m.user_id = p_user_id
  ) then
    raise exception 'THREAD_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  insert into public.support_messages (tenant_id, user_id, author_id, sender, body)
  values (p_tenant_id, p_user_id, v_uid, 'support', v_body)
  returning id, created_at into v_id, v_created_at;

  v_prefix := p_tenant_id::text || '/' || p_user_id::text || '/';

  for v_att in select value from jsonb_array_elements(v_attachments) loop
    if jsonb_typeof(v_att) <> 'object' then
      raise exception 'LAMPIRAN_TIDAK_VALID' using errcode = '22023';
    end if;

    v_path := btrim(coalesce(v_att->>'storage_path', ''));
    v_file_name := btrim(coalesce(v_att->>'file_name', ''));
    v_mime := btrim(coalesce(v_att->>'mime_type', ''));
    v_rest := substring(v_path from length(v_prefix) + 1);

    if left(v_path, length(v_prefix)) <> v_prefix
      or v_rest = ''
      or length(v_path) > 260
      or position('..' in v_rest) > 0
      or v_rest ~ '[^A-Za-z0-9._-]'
    then
      raise exception 'LAMPIRAN_TIDAK_VALID' using errcode = '22023';
    end if;
    if v_file_name = '' or length(v_file_name) > 180 or v_file_name ~ '[[:cntrl:]]' then
      raise exception 'LAMPIRAN_TIDAK_VALID' using errcode = '22023';
    end if;
    if v_mime not in ('image/png', 'image/jpeg', 'image/webp', 'application/pdf') then
      raise exception 'LAMPIRAN_TIDAK_VALID' using errcode = '22023';
    end if;
    begin
      v_size := (v_att->>'size_bytes')::bigint;
    exception when others then
      raise exception 'LAMPIRAN_TIDAK_VALID' using errcode = '22023';
    end;
    if v_size is null or v_size < 1 or v_size > 5242880 then
      raise exception 'LAMPIRAN_TIDAK_VALID' using errcode = '22023';
    end if;

    begin
      insert into public.support_attachments (
        message_id, tenant_id, thread_user_id, uploaded_by, storage_path, file_name, mime_type, size_bytes
      ) values (
        v_id, p_tenant_id, p_user_id, v_uid, v_path, v_file_name, v_mime, v_size
      ) returning id into v_attachment_id;
    exception when unique_violation then
      raise exception 'LAMPIRAN_TIDAK_VALID' using errcode = '22023';
    end;

    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'id', v_attachment_id,
      'file_name', v_file_name,
      'mime_type', v_mime,
      'size_bytes', v_size,
      'storage_path', v_path
    ));
  end loop;

  v_actor_name := coalesce(nullif(public.admin_actor_info() ->> 'name', ''), 'Support Nuvora');

  return jsonb_build_object(
    'id', v_id,
    'tenant_id', p_tenant_id,
    'user_id', p_user_id,
    'sender', 'support',
    'body', v_body,
    'created_at', v_created_at,
    'author_name', v_actor_name,
    'attachments', v_out
  );
end;
$$;
revoke all on function public.admin_support_reply(uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.admin_support_reply(uuid, uuid, text, jsonb) to authenticated;

do $$
begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists support_attachments_admin_insert on storage.objects';
    execute 'drop policy if exists support_attachments_admin_delete on storage.objects';

    execute $sql$
      create policy support_attachments_admin_insert on storage.objects
        for insert to authenticated
        with check (
          bucket_id = 'support-attachments'
          and public.admin_support_storage_path_ok(name)
        )
    $sql$;
    execute $sql$
      create policy support_attachments_admin_delete on storage.objects
        for delete to authenticated
        using (
          bucket_id = 'support-attachments'
          and public.admin_can_access_support()
          and not exists (
            select 1 from public.support_attachments a where a.storage_path = storage.objects.name
          )
        )
    $sql$;
  end if;
end $$;

notify pgrst, 'reload schema';
