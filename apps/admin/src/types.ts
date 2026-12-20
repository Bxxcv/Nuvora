export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'Super Admin' | 'Operator Support' | 'Operator Keuangan' | 'Auditor';
  permissions: string[];
  status: 'aktif' | 'nonaktif' | 'terundang';
  two_fa_enabled: boolean;
  has_2fa_secret?: boolean;
  two_fa_hint?: string | null;
  failed_attempts: number;
  locked_until: string | null;
  last_login_at: string | null;
  invited_by: string | null;
  created_at: string;
  is_invite?: boolean;
}

export interface AdminSession {
  id: number;
  admin_id: string | null;
  admin_email: string;
  admin_name: string;
  session_token?: string | null;
  device: string;
  ip_masked: string;
  location: string;
  status: 'aktif' | 'logout' | 'kedaluwarsa' | 'dipaksa_logout' | 'gagal';
  reason: string;
  is_current: boolean;
  created_at: string;
  expires_at: string;
}

export interface Tenant {
  id: string;
  code: string;
  name: string;
  outlet_name: string;
  owner_name: string;
  owner_email_masked: string;
  owner_phone_masked: string;
  city: string;
  category: string;
  status: 'aktif' | 'suspended' | 'trial' | 'expired';
  plan: 'Gratis' | 'Pro';
  user_count: number;
  transaction_count: number;
  daily_tx: number;
  revenue: number;
  subscription_status: 'aktif' | 'trial' | 'grace_period' | 'expired' | 'suspended';
  subscription_start: string;
  subscription_end: string;
  last_active_at: string;
  sync_failed_count: number;
  app_version: string;
  joined_at: string;
}

export interface TenantUser {
  id: string;
  tenant_id: string;
  tenant_name: string;
  name: string;
  email_masked: string;
  phone_masked: string;
  role: 'Pemilik' | 'Karyawan';
  status: 'aktif' | 'suspended' | 'banned';
  two_fa_enabled: boolean;
  device: string;
  last_login_at: string;
  login_history: { at: string; device: string; ip: string; status: string }[];
  admin_notes: string;
  created_at: string;
}

export interface TenantNote {
  id: number;
  tenant_id: string;
  author: string;
  note_type: 'support' | 'tindakan' | 'keuangan';
  content: string;
  created_at: string;
}

export interface Subscription {
  id: number;
  tenant_id: string;
  tenant_name: string;
  plan: 'Gratis' | 'Pro';
  status: 'aktif' | 'trial' | 'grace_period' | 'expired' | 'suspended';
  start_date: string;
  end_date: string;
  amount_due: number;
  billing_status: 'lunas' | 'belum_lunas' | 'jatuh_tempo';
  auto_reminder_sent: boolean;
  updated_at: string;
}

export interface Payment {
  id: number;
  tenant_id: string;
  tenant_name: string;
  subscription_id: number;
  method: 'transfer' | 'qris_statis' | 'cash_offline';
  amount: number;
  paid_at: string;
  period_label: string;
  reference_no: string;
  notes: string;
  status: 'lunas' | 'belum_lunas';
  recorded_by: string;
  created_at: string;
}

export interface CommissionConfig {
  id: number;
  scheme_name: string;
  rate_percent: number;
  basis_description: string;
  is_active: boolean;
  approval_status: 'menunggu_persetujuan' | 'disetujui';
  updated_by: string;
  updated_at: string;
}

export interface CommissionReport {
  id: number;
  tenant_id: string;
  tenant_name: string;
  period: string;
  base_subtotal: number;
  commission_rate: number;
  commission_amount: number;
  refund_adjustment: number;
  net_commission: number;
  status: 'draft' | 'final' | 'ditagih' | 'dibayar';
  notes: string;
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor_name: string;
  actor_email: string;
  actor_role: string;
  action_type: string;
  target_type: string;
  target_id: string;
  tenant_name: string;
  old_value: string;
  new_value: string;
  reason: string;
  severity: 'info' | 'warning' | 'critical';
  created_at: string;
}

export interface SystemHealthItem {
  id: number;
  category: 'service' | 'incident' | 'version' | 'backup';
  name: string;
  status: 'sehat' | 'peringatan' | 'gangguan' | 'terselesaikan' | 'investigasi';
  metric_value: string;
  detail: string;
  recorded_at: string;
}

export interface FeatureFlag {
  id: number;
  flag_key: string;
  name: string;
  description: string;
  enabled_global: boolean;
  tenant_overrides: Record<string, boolean>;
  min_app_version: string;
  updated_by: string;
  updated_at: string;
}

export interface Announcement {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'maintenance' | 'peringatan' | 'rilis';
  target_scope: 'semua' | 'pro' | 'gratis' | 'tertentu';
  is_active: boolean;
  show_as_banner: boolean;
  created_by: string;
  created_at: string;
}

export interface AppNotification {
  id: number;
  title: string;
  message: string;
  category: 'tenant_baru' | 'tagihan' | 'pembayaran' | 'error_sistem' | 'backup' | 'login_mencurigakan';
  severity: 'info' | 'warning' | 'critical';
  is_read: boolean;
  channel: string;
  related_route: string;
  created_at: string;
}

export interface DailyMetric {
  id: number;
  metric_date: string;
  total_tenants: number;
  active_tenants: number;
  inactive_tenants: number;
  new_tenants: number;
  daily_transactions: number;
  aggregate_revenue: number;
  platform_revenue: number;
}

export interface PlatformSettings {
  id: number;
  platform_name: string;
  tagline: string;
  support_email: string;
  free_plan_price: number;
  pro_plan_price: number;
  accepted_payment_methods: { key: string; label: string; enabled: boolean; detail: string }[];
  announcement_template: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  max_login_attempts: number;
  lockout_minutes: number;
  session_timeout_minutes: number;
  require_2fa_for_admins: boolean;
  require_reason_for_tenant_access: boolean;
  notification_prefs: Record<string, { in_app: boolean; email_nanti: boolean; whatsapp_nanti: boolean }>;
  updated_at: string;
}
