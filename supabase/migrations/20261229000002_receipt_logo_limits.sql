-- Logo usaha (Backlog Batch 1): bucket receipt-logos dibatasi 2 MB dan hanya PNG/JPG/WebP.
-- Akses unggah tetap Fitur Pro untuk pemilik (policy receipt_logos_* di migration 20261225000001).

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'receipt-logos',
      'receipt-logos',
      true,
      2097152,
      array['image/png', 'image/jpeg', 'image/webp']
    )
    on conflict (id) do update
      set file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;
