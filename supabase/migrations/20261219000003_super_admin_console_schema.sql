-- Skema konsol Super Admin Nuvora. Metadata admin terpisah dari data operasional tenant.

alter table public.platform_admins
  add column name text not null default 'Super Admin',
  add column role text not null default 'Super Admin'
    check (role in ('Super Admin', 'Operator Support', 'Operator Keuangan', 'Auditor')),
  add column permissions text[] not null default array['ringkasan', 'usaha', 'pengguna', 'langganan', 'ppn', 'audit'],
  add column status text not null default 'aktif'
    check (status in ('aktif', 'nonaktif')),
  add column invited_by text,
  add column last_login_at timestamptz,
  add column updated_at timestamptz not null default now();

update public.platform_admins pa
set name = coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1)),
    last_login_at = u.last_sign_in_at
from auth.users u
where u.id = pa.user_id;

create table public.admin_sessions (
  id bigint generated always as identity primary key,
  admin_id uuid not null references public.platform_admins(user_id) on delete cascade,
  admin_email text not null default '',
  admin_name text not null default '',
  device text not null default 'Web Browser',
  ip_masked text not null default '',
  location text not null default '',
  status text not null default 'aktif'
    check (status in ('aktif', 'logout', 'kedaluwarsa', 'dipaksa_logout', 'gagal')),
  reason text not null default '',
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()
);
create index admin_sessions_admin_idx on public.admin_sessions (admin_id, created_at desc);

create table public.platform_settings (
  id smallint primary key default 1 check (id = 1),
  platform_name text not null default 'Nuvora',
  tagline text not null default 'POS + absensi untuk UMKM Indonesia',
  support_email text not null default 'support@nuvora.id',
  default_ppn_rate numeric(5, 2) not null default 11 check (default_ppn_rate between 0 and 25),
  free_plan_price numeric(14, 0) not null default 0,
  pro_plan_price numeric(14, 0) not null default 149000,
  accepted_payment_methods jsonb not null default '[
    {"key":"transfer","label":"Transfer Bank","enabled":true,"detail":"Transfer manual ke rekening Nuvora"},
    {"key":"qris_statis","label":"QRIS Statis","enabled":true,"detail":"QRIS statis diverifikasi manual"},
    {"key":"cash_offline","label":"Cash / Offline","enabled":true,"detail":"Pembayaran tunai dicatat manual"}
  ]'::jsonb,
  announcement_template text not null default 'Pemberitahuan Nuvora: ',
  maintenance_mode boolean not null default false,
  maintenance_message text not null default '',
  max_login_attempts integer not null default 5 check (max_login_attempts between 3 and 10),
  lockout_minutes integer not null default 15 check (lockout_minutes between 5 and 120),
  session_timeout_minutes integer not null default 60 check (session_timeout_minutes between 15 and 480),
  require_2fa_for_admins boolean not null default true,
  require_reason_for_tenant_access boolean not null default true,
  notification_prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

create table public.tenant_admin_meta (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  code text not null unique,
  owner_name text not null default '',
  owner_phone text not null default '',
  city text not null default '',
  category text not null default 'Umum',
  status text not null default 'aktif'
    check (status in ('aktif', 'suspended', 'trial', 'expired')),
  plan text not null default 'Gratis'
    check (plan in ('Gratis', 'Pro')),
  sync_failed_count integer not null default 0 check (sync_failed_count >= 0),
  app_version text not null default '1.0.0',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subscriptions (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tenant_name text not null default '',
  plan text not null default 'Gratis' check (plan in ('Gratis', 'Pro')),
  status text not null default 'trial'
    check (status in ('aktif', 'trial', 'grace_period', 'expired', 'suspended')),
  start_date timestamptz not null default now(),
  end_date timestamptz not null default now() + interval '30 days',
  amount_due numeric(14, 0) not null default 0 check (amount_due >= 0),
  billing_status text not null default 'lunas'
    check (billing_status in ('lunas', 'belum_lunas', 'jatuh_tempo')),
  auto_reminder_sent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_tenant_idx on public.subscriptions (tenant_id, end_date desc);

create table public.payments (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tenant_name text not null default '',
  subscription_id bigint references public.subscriptions(id) on delete set null,
  method text not null default 'transfer'
    check (method in ('transfer', 'qris_statis', 'cash_offline')),
  amount numeric(14, 0) not null check (amount > 0),
  paid_at timestamptz not null default now(),
  period_label text not null default '',
  reference_no text not null,
  notes text not null default '',
  status text not null default 'lunas' check (status in ('lunas', 'belum_lunas')),
  recorded_by text not null default '',
  created_at timestamptz not null default now()
);
create index payments_tenant_idx on public.payments (tenant_id, paid_at desc);

create table public.ppn_history (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tenant_name text not null default '',
  old_rate numeric(5, 2) not null default 0,
  new_rate numeric(5, 2) not null default 0,
  reason text not null check (length(btrim(reason)) between 3 and 500),
  changed_by text not null default '',
  changed_by_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index ppn_history_tenant_idx on public.ppn_history (tenant_id, created_at desc);

create table public.tenant_notes (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  author text not null default '',
  author_id uuid references auth.users(id) on delete set null,
  note_type text not null default 'support' check (note_type in ('support', 'tindakan', 'keuangan')),
  content text not null check (length(btrim(content)) > 0),
  created_at timestamptz not null default now()
);
create index tenant_notes_tenant_idx on public.tenant_notes (tenant_id, created_at desc);

create table public.tenant_user_admin (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'aktif' check (status in ('aktif', 'suspended', 'banned')),
  admin_notes text not null default '',
  device text not null default 'Web Browser',
  last_login_at timestamptz,
  two_fa_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tenant_user_login_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  device text not null default 'Web Browser',
  ip text not null default '',
  status text not null default 'berhasil'
);
create index tenant_user_login_history_user_idx on public.tenant_user_login_history (user_id, at desc);

create table public.notifications (
  id bigint generated always as identity primary key,
  title text not null,
  message text not null default '',
  category text not null default 'info'
    check (category in ('tenant_baru', 'tagihan', 'pembayaran', 'error_sistem', 'backup', 'login_mencurigakan', 'info')),
  severity text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  is_read boolean not null default false,
  channel text not null default 'in_app',
  related_route text not null default '/',
  created_at timestamptz not null default now()
);
create index notifications_created_idx on public.notifications (created_at desc);

create table public.system_health (
  id bigint generated always as identity primary key,
  category text not null check (category in ('service', 'incident', 'version', 'backup')),
  name text not null,
  status text not null check (status in ('sehat', 'peringatan', 'gangguan', 'terselesaikan', 'investigasi')),
  metric_value text not null default '',
  detail text not null default '',
  recorded_at timestamptz not null default now()
);

create table public.feature_flags (
  id bigint generated always as identity primary key,
  flag_key text not null unique,
  name text not null,
  description text not null default '',
  enabled_global boolean not null default false,
  tenant_overrides jsonb not null default '{}'::jsonb,
  min_app_version text not null default '1.0.0',
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);

create table public.announcements (
  id bigint generated always as identity primary key,
  title text not null,
  message text not null,
  type text not null default 'info' check (type in ('info', 'maintenance', 'peringatan', 'rilis')),
  target_scope text not null default 'semua' check (target_scope in ('semua', 'pro', 'gratis', 'tertentu')),
  is_active boolean not null default true,
  show_as_banner boolean not null default false,
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create table public.commission_configs (
  id bigint generated always as identity primary key,
  scheme_name text not null default 'Komisi Platform (Draft)',
  rate_percent numeric(5, 2) not null default 0 check (rate_percent between 0 and 100),
  basis_description text not null default 'Subtotal setelah diskon, di luar PPN',
  is_active boolean not null default false,
  approval_status text not null default 'menunggu_persetujuan'
    check (approval_status in ('menunggu_persetujuan', 'disetujui')),
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.commission_configs (scheme_name, approval_status, is_active)
select 'Komisi Platform (Draft)', 'menunggu_persetujuan', false
where not exists (select 1 from public.commission_configs);

create table public.commission_reports (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tenant_name text not null default '',
  period text not null default '',
  base_subtotal numeric(14, 0) not null default 0,
  commission_rate numeric(5, 2) not null default 0,
  commission_amount numeric(14, 0) not null default 0,
  refund_adjustment numeric(14, 0) not null default 0,
  net_commission numeric(14, 0) not null default 0,
  status text not null default 'draft' check (status in ('draft', 'final', 'ditagih', 'dibayar')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table public.daily_metrics (
  id bigint generated always as identity primary key,
  metric_date date not null unique,
  total_tenants integer not null default 0,
  active_tenants integer not null default 0,
  inactive_tenants integer not null default 0,
  new_tenants integer not null default 0,
  daily_transactions integer not null default 0,
  aggregate_revenue numeric(14, 0) not null default 0,
  platform_revenue numeric(14, 0) not null default 0,
  created_at timestamptz not null default now()
);

alter table public.admin_sessions enable row level security;
alter table public.platform_settings enable row level security;
alter table public.tenant_admin_meta enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.ppn_history enable row level security;
alter table public.tenant_notes enable row level security;
alter table public.tenant_user_admin enable row level security;
alter table public.tenant_user_login_history enable row level security;
alter table public.notifications enable row level security;
alter table public.system_health enable row level security;
alter table public.feature_flags enable row level security;
alter table public.announcements enable row level security;
alter table public.commission_configs enable row level security;
alter table public.commission_reports enable row level security;
alter table public.daily_metrics enable row level security;

revoke all on table
  public.admin_sessions,
  public.platform_settings,
  public.tenant_admin_meta,
  public.subscriptions,
  public.payments,
  public.ppn_history,
  public.tenant_notes,
  public.tenant_user_admin,
  public.tenant_user_login_history,
  public.notifications,
  public.system_health,
  public.feature_flags,
  public.announcements,
  public.commission_configs,
  public.commission_reports,
  public.daily_metrics
from public, anon, authenticated;

revoke all on sequence
  public.admin_sessions_id_seq,
  public.subscriptions_id_seq,
  public.payments_id_seq,
  public.ppn_history_id_seq,
  public.tenant_notes_id_seq,
  public.tenant_user_login_history_id_seq,
  public.notifications_id_seq,
  public.system_health_id_seq,
  public.feature_flags_id_seq,
  public.announcements_id_seq,
  public.commission_configs_id_seq,
  public.commission_reports_id_seq,
  public.daily_metrics_id_seq
from public, anon, authenticated;

insert into public.tenant_admin_meta (tenant_id, code, owner_name, owner_phone, city, category, status, plan)
select
  t.id,
  'NV-' || upper(substr(replace(t.id::text, '-', ''), 1, 8)),
  coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)),
  coalesce(s.phone, ''),
  '',
  'Umum',
  'aktif',
  'Gratis'
from public.tenants t
left join public.settings s on s.tenant_id = t.id
left join public.profiles p on p.tenant_id = t.id and p.role = 'owner'
left join auth.users u on u.id = p.user_id
on conflict (tenant_id) do nothing;

insert into public.subscriptions (tenant_id, tenant_name, plan, status, start_date, end_date, amount_due, billing_status)
select t.id, t.name, 'Gratis', 'aktif', t.created_at, t.created_at + interval '3650 days', 0, 'lunas'
from public.tenants t
where not exists (select 1 from public.subscriptions s where s.tenant_id = t.id);

insert into public.tenant_user_admin (user_id, status, device, last_login_at)
select u.id, 'aktif', 'Web Browser', u.last_sign_in_at
from auth.users u
join public.profiles p on p.user_id = u.id
on conflict (user_id) do nothing;

insert into public.tenant_user_login_history (user_id, at, device, status)
select u.id, u.last_sign_in_at, 'Web Browser', 'berhasil'
from auth.users u
join public.profiles p on p.user_id = u.id
where u.last_sign_in_at is not null
  and not exists (select 1 from public.tenant_user_login_history h where h.user_id = u.id);

insert into public.system_health (category, name, status, metric_value, detail, recorded_at) values
  ('service', 'API Nuvora', 'sehat', '100%', 'Endpoint aplikasi merespons normal.', now()),
  ('service', 'Database Supabase', 'sehat', '100%', 'Koneksi database dan RLS aktif.', now()),
  ('service', 'Sinkronisasi POS', 'sehat', '0 antrean', 'Tidak ada antrean gagal.', now()),
  ('backup', 'Backup Harian', 'sehat', 'Tersedia', 'Backup terakhir tersimpan.', now()),
  ('version', 'Nuvora POS', 'sehat', '1.0.0', 'Versi stabil terpasang.', now()),
  ('version', 'Nuvora Absensi', 'sehat', '1.0.0', 'Versi stabil terpasang.', now())
on conflict do nothing;

insert into public.feature_flags (flag_key, name, description, enabled_global, min_app_version) values
  ('absensi', 'Absensi', 'Modul absensi karyawan.', true, '1.0.0'),
  ('qris_manual', 'QRIS Manual', 'Verifikasi QRIS manual oleh kasir.', true, '1.0.0'),
  ('panel_pemilik', 'Panel Pemilik', 'Panel laporan dan pengaturan pemilik.', true, '1.0.0')
on conflict (flag_key) do nothing;

insert into public.daily_metrics (
  metric_date, total_tenants, active_tenants, inactive_tenants,
  new_tenants, daily_transactions, aggregate_revenue, platform_revenue
)
select
  d::date,
  (select count(*) from public.tenants),
  (select count(*) from public.tenants t where t.created_at::date <= d::date),
  0,
  (select count(*) from public.tenants t where t.created_at::date = d::date),
  coalesce((select count(*) from public.transactions tr where tr.trx_date = d::date), 0),
  coalesce((select sum(tr.total) from public.transactions tr where tr.trx_date = d::date), 0),
  0
from generate_series(current_date - interval '29 days', current_date, interval '1 day') d
on conflict (metric_date) do nothing;

create or replace function public.admin_seed_tenant_meta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.tenant_admin_meta (tenant_id, code, status, plan)
  values (
    new.id,
    'NV-' || upper(substr(replace(new.id::text, '-', ''), 1, 8)),
    'aktif',
    'Gratis'
  )
  on conflict (tenant_id) do nothing;

  insert into public.subscriptions (tenant_id, tenant_name, plan, status, start_date, end_date, amount_due, billing_status)
  values (new.id, new.name, 'Gratis', 'aktif', now(), now() + interval '3650 days', 0, 'lunas');

  insert into public.notifications (title, message, category, severity, related_route)
  values ('Usaha baru terdaftar', new.name || ' baru saja bergabung.', 'tenant_baru', 'info', '/usaha');

  return new;
end;
$$;

revoke all on function public.admin_seed_tenant_meta() from public, anon, authenticated;

drop trigger if exists tenants_admin_seed on public.tenants;
create trigger tenants_admin_seed
  after insert on public.tenants
  for each row execute function public.admin_seed_tenant_meta();

create or replace function public.admin_seed_tenant_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.tenant_user_admin (user_id, status, last_login_at)
  values (new.user_id, 'aktif', now())
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.admin_seed_tenant_user() from public, anon, authenticated;

drop trigger if exists profiles_admin_seed on public.profiles;
create trigger profiles_admin_seed
  after insert on public.profiles
  for each row execute function public.admin_seed_tenant_user();

commit;
