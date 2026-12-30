export interface AppError {
  code: string;
  title: string;
  message: string;
  action: string;
}

export interface Tenant {
  id: string;
  owner_user_id: string;
  owner_email: string;
  owner_name: string;
  business_name: string;
  plan_name: 'Gratis' | 'Pro';
  user_limit: number | null;
  outlet_name: string;
  outlet_address: string;
  outlet_phone: string;
  receipt_info: string;
  setup_business_name: boolean;
  setup_product: boolean;
  setup_employee: boolean;
  setup_trial_tx: boolean;
  created_at?: string;
}

export interface PackageInfo {
  nama_paket: 'Gratis' | 'Pro';
  pengguna_terpakai: number;
  aktif_terpakai?: number;
  batas_pengguna: number | null;
}

export interface AttendanceToday {
  hadir: number;
  telat: number;
  belum_checkin: number;
}

export interface DashboardSummary {
  attendance_available?: boolean;
  penjualan_hari_ini: number;
  jumlah_transaksi: number;
  untung_hari_ini?: number;
  item_modal_belum_diisi?: number;
  produk_terlaris: string;
  produk_terlaris_qty: number;
  stok_hampir_habis: number;
  stok_items_note: string;
  kehadiran_hari_ini: AttendanceToday;
}

export interface DashboardData {
  tenant: Tenant;
  summary: DashboardSummary;
  packageInfo: PackageInfo;
}

export interface Employee {
  id: string;
  tenant_id: string;
  nama: string;
  email: string;
  status_aktif: boolean;
  supervisor_absensi: boolean;
  kasir_access: boolean;
  purchase_access: boolean;
  invite_status: string;
  access_mode: 'invite' | 'password';
  last_invited_at?: string;
  created_at?: string;
}

export type ExpenseCategory = 'gaji_lembur' | 'servis_alat' | 'sewa' | 'lain';

export interface Expense {
  id: number;
  expense_date: string;
  category: ExpenseCategory;
  description: string;
  paid_to: string;
  amount: number;
  note: string;
  created_at: string;
}

export interface Purchase {
  id: number;
  purchase_date: string;
  product_id: number;
  product_name: string;
  qty: number;
  unit_cost: number;
  total: number;
  supplier: string;
  note: string;
  created_at: string;
}

export interface FinanceProduct {
  id: number;
  name: string;
  stock: number;
  unit: string;
}

export interface FinanceSummary {
  sales: number;
  expenses: number;
  purchases: number;
  profit: number;
}

export interface FinanceOverview {
  period: { from: string; to: string };
  summary: FinanceSummary;
  expenses: Expense[];
  purchases: Purchase[];
  products: FinanceProduct[];
}
