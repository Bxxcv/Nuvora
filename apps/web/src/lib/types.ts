export type Role = 'owner' | 'employee';

export type Profile = {
  user_id: string;
  tenant_id: string;
  role: Role;
};

export type Product = {
  id: number;
  name: string;
  sku: string;
  category: string;
  category_id?: number | null;
  price: number;
  discount_type: 'percent' | 'nominal';
  discount_percent: number;
  discount_nominal: number;
  stock: number;
  image: string;
  unit: string;
  created_at?: string;
};

export type CartItem = { product: Product; qty: number };

export type TxItem = {
  product_id: number;
  name: string;
  price: number;
  qty: number;
  image: string;
  category: string;
  discount_type?: 'percent' | 'nominal';
  discount_percent?: number;
  discount_nominal?: number;
  discount?: number;
  total?: number;
  cogs?: number | null;
};

export type SalePayloadItem = {
  product_id: number;
  qty: number;
  price?: number;
  discount_type?: 'percent' | 'nominal';
  discount_percent?: number;
  discount_nominal?: number;
};

export type SalePayload = {
  customer_name: string;
  items: SalePayloadItem[];
  payment_method: PaymentMethod;
  cash_received: number;
  customer_id?: number;
  invoice_no?: string;
  occurred_at?: string;
  device_id?: string;
  tax_rate?: number;
  meta?: Record<string, unknown>;
};

export type Transaction = {
  id: number;
  invoice: string;
  customer_name: string;
  items: TxItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  payment_method: string;
  payment_status: 'lunas' | 'menunggu';
  status: string;
  cash_received: number;
  change_amount: number;
  trx_date: string;
  trx_time: string;
  stock_flag?: boolean;
  idempotency_key?: string;
  verified_at?: string | null;
  verified_by?: string | null;
  created_at?: string;
};

export type HeldOrder = {
  id: number;
  customer_name: string;
  table_label?: string;
  items: TxItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  payment_method: string;
  status: 'ditahan';
  idempotency_key?: string;
  created_at?: string;
};

export type Customer = {
  id: number;
  name: string;
  phone: string;
  email: string;
  points: number;
  total_spent: number;
  tier: string;
  joined_at?: string;
};

export type Settings = {
  id: number;
  outlet_name: string;
  address: string;
  phone: string;
  tax_rate: number;
  receipt_footer: string;
  receipt_header: string;
  receipt_logo_url: string;
  receipt_show_logo: boolean;
  receipt_show_address: boolean;
  receipt_show_phone: boolean;
  receipt_show_cashier: boolean;
  receipt_show_customer: boolean;
  receipt_show_footer: boolean;
  receipt_show_powered_by: boolean;
  cashier_name: string;
  accent: string;
};

export type Category = { id: number; name: string; color: string; icon: string };

export type DailySale = {
  id: number;
  date: string;
  day_label: string;
  revenue: number;
  trx_count: number;
};

export type PaymentMethod = 'Tunai' | 'QRIS' | 'Kasbon';
export type Connection = 'online' | 'offline';

export type AccessReason =
  | 'LOGIN_REQUIRED'
  | 'AKUN_DISUSPEND'
  | 'AKUN_DIBANNED'
  | 'SESI_DIPUTUS'
  | 'TENANT_DISUSPEND'
  | 'TENANT_EXPIRED'
  | 'MAINTENANCE';

export type AppAnnouncement = {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'maintenance' | 'peringatan' | 'rilis';
  show_as_banner: boolean;
  created_at: string;
};

export type AccessContext = {
  authenticated: boolean;
  allowed: boolean;
  reason: AccessReason | null;
  profile: (Profile & {
    full_name?: string;
    email?: string;
    outlet_name?: string;
    phone?: string;
  }) | null;
  tenant: {
    name?: string | null;
    outlet_name?: string;
    code?: string | null;
    status?: string;
    plan?: string;
    owner_name?: string;
    owner_phone?: string;
    city?: string;
    category?: string;
  } | null;
  maintenance_mode: boolean;
  maintenance_message: string;
  flags: Record<string, boolean>;
  announcements: AppAnnouncement[];
};
