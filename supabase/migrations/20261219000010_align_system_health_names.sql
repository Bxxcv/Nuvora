-- Samakan nama health database dengan data seed dan hilangkan baris duplikat.

delete from public.system_health
where category = 'service' and name = 'Database PostgreSQL';

create or replace function public.admin_refresh_system_health()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_failed bigint := 0;
  v_updated integer;
begin
  select coalesce(sum(m.sync_failed_count), 0) into v_failed
  from public.tenant_admin_meta m;

  update public.system_health
  set status = 'sehat',
      metric_value = 'Endpoint merespons',
      detail = 'Endpoint admin merespons normal saat pemeriksaan.',
      recorded_at = now()
  where category = 'service' and name = 'API Nuvora';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    insert into public.system_health (category, name, status, metric_value, detail)
    values ('service', 'API Nuvora', 'sehat', 'Endpoint merespons', 'Endpoint admin merespons normal saat pemeriksaan.');
  end if;

  update public.system_health
  set status = 'sehat',
      metric_value = 'Query normal',
      detail = 'Koneksi database merespons normal saat pemeriksaan.',
      recorded_at = now()
  where category = 'service' and name = 'Database Supabase';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    insert into public.system_health (category, name, status, metric_value, detail)
    values ('service', 'Database Supabase', 'sehat', 'Query normal', 'Koneksi database merespons normal saat pemeriksaan.');
  end if;

  update public.system_health
  set status = case when v_failed > 0 then 'peringatan' else 'sehat' end,
      metric_value = case when v_failed > 0 then v_failed || ' antrean gagal' else '0 antrean gagal' end,
      detail = case when v_failed > 0
        then 'Ada ' || v_failed || ' antrean sinkron gagal di usaha tenant. Periksa daftar usaha di bawah.'
        else 'Tidak ada antrean sinkron gagal yang tercatat.' end,
      recorded_at = now()
  where category = 'service' and name = 'Sinkronisasi POS';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    insert into public.system_health (category, name, status, metric_value, detail)
    values ('service', 'Sinkronisasi POS', case when v_failed > 0 then 'peringatan' else 'sehat' end,
      case when v_failed > 0 then v_failed || ' antrean gagal' else '0 antrean gagal' end,
      case when v_failed > 0 then 'Ada ' || v_failed || ' antrean sinkron gagal di usaha tenant.'
        else 'Tidak ada antrean sinkron gagal yang tercatat.' end);
  end if;

  update public.system_health
  set status = 'peringatan',
      metric_value = 'Belum terverifikasi',
      detail = 'Status backup tidak dapat diperiksa dari aplikasi. Verifikasi di dashboard Supabase.',
      recorded_at = now()
  where category = 'backup' and name = 'Backup Harian';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    insert into public.system_health (category, name, status, metric_value, detail)
    values ('backup', 'Backup Harian', 'peringatan', 'Belum terverifikasi', 'Status backup tidak dapat diperiksa dari aplikasi. Verifikasi di dashboard Supabase.');
  end if;
end;
$$;

revoke all on function public.admin_refresh_system_health() from public, anon, authenticated;
