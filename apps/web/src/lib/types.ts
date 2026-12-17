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
  status: string;
  cash_received: number;
  change_amount: number;
  trx_date: string;
  trx_time: string;
  stock_flag?: boolean;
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

export type PaymentMethod = 'Tunai';
export type Connection = 'online' | 'offline';
