/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AppError, configurationError, isSupabaseConfigured, supabase, toUserError } from '../lib/api';
import type { UserError } from '../lib/api';
import type { CartItem, Category, Connection, Customer, DailySale, PaymentMethod, Product, Profile, Settings, Transaction, TxItem } from '../lib/types';

export type ToastItem = {
  id: number;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
  cause?: string;
  code?: string;
  nextLabel?: string;
  onNext?: () => void;
};

export type SalePayload = {
  customer_name: string;
  items: { product_id: number; qty: number }[];
  discount_pct: number;
  cash_received: number;
};

const DEFAULT_SETTINGS: Settings = {
  id: 1,
  outlet_name: 'Nuvora Coffee & Mart',
  address: 'Jl. Melati Raya No. 24, Bandung',
  phone: '022-1234-5678',
  tax_rate: 11,
  receipt_footer: 'Terima kasih telah berbelanja di Nuvora 🙏',
  cashier_name: 'Ayu Rahmawati',
  accent: '#2563EB',
};

type DbCategoryRow = { id: number | string; name?: string | null; color?: string | null; icon?: string | null };
type DbProductRow = {
  id: number | string;
  name?: string | null;
  sku?: string | null;
  price?: number | string | null;
  stock?: number | string | null;
  image?: string | null;
  unit?: string | null;
  category_id?: number | string | null;
  created_at?: string | null;
};
type DbSettingsRow = {
  outlet_name?: string | null;
  address?: string | null;
  phone?: string | null;
  tax_rate?: number | string | null;
  receipt_footer?: string | null;
  cashier_name?: string | null;
  accent?: string | null;
};
type DbTransactionRow = {
  id: number | string;
  invoice?: string | null;
  customer_name?: string | null;
  items?: unknown;
  subtotal?: number | string | null;
  discount?: number | string | null;
  tax?: number | string | null;
  total?: number | string | null;
  payment_method?: string | null;
  status?: string | null;
  cash_received?: number | string | null;
  change_amount?: number | string | null;
  trx_date?: string | null;
  trx_time?: string | null;
  stock_flag?: boolean | null;
  idempotency_key?: string | null;
  created_at?: string | null;
};

function mapTransaction(row: DbTransactionRow): Transaction {
  const rawItems = Array.isArray(row.items) ? row.items : [];
  const items: TxItem[] = rawItems.map((raw) => {
    const it = raw as Partial<TxItem>;
    return {
      product_id: Number(it.product_id ?? 0),
      name: String(it.name ?? ''),
      price: Number(it.price ?? 0),
      qty: Number(it.qty ?? 0),
      image: String(it.image ?? '/images/kopi-susu.png'),
      category: String(it.category ?? 'Lainnya'),
    };
  });
  return {
    id: Number(row.id),
    invoice: String(row.invoice ?? ''),
    customer_name: String(row.customer_name ?? 'Pelanggan Umum'),
    items,
    subtotal: Number(row.subtotal ?? 0),
    discount: Number(row.discount ?? 0),
    tax: Number(row.tax ?? 0),
    total: Number(row.total ?? 0),
    payment_method: String(row.payment_method ?? 'Tunai'),
    status: String(row.status ?? 'Tersinkronisasi'),
    cash_received: Number(row.cash_received ?? 0),
    change_amount: Number(row.change_amount ?? 0),
    trx_date: String(row.trx_date ?? ''),
    trx_time: String(row.trx_time ?? ''),
    stock_flag: Boolean(row.stock_flag),
    idempotency_key: row.idempotency_key ?? undefined,
    created_at: row.created_at ?? undefined,
  };
}

function mapSettings(row: DbSettingsRow | null): Settings {
  if (!row) return DEFAULT_SETTINGS;
  return {
    id: 1,
    outlet_name: row.outlet_name || DEFAULT_SETTINGS.outlet_name,
    address: row.address || '',
    phone: row.phone || '',
    tax_rate: Number(row.tax_rate ?? 0),
    receipt_footer: row.receipt_footer || '',
    cashier_name: row.cashier_name || 'Kasir',
    accent: row.accent || '#2563EB',
  };
}

function buildDailySales(transactions: Transaction[]): DailySale[] {
  const byDate = new Map<string, { revenue: number; count: number }>();
  for (const t of transactions) {
    const prev = byDate.get(t.trx_date) || { revenue: 0, count: 0 };
    byDate.set(t.trx_date, { revenue: prev.revenue + t.total, count: prev.count + 1 });
  }
  const out: DailySale[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const stat = byDate.get(iso) || { revenue: 0, count: 0 };
    out.push({
      id: 13 - i,
      date: iso,
      day_label: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(d),
      revenue: stat.revenue,
      trx_count: stat.count,
    });
  }
  return out;
}

type PosValue = {
  session: Session | null;
  profile: Profile | null;
  authLoading: boolean;
  profileLoading: boolean;
  authError: UserError | null;
  authNotice: string | null;
  clearAuthError: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (businessName: string, email: string, password: string) => Promise<void>;
  createTenant: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
  products: Product[];
  categories: Category[];
  transactions: Transaction[];
  customers: Customer[];
  settings: Settings;
  dailySales: DailySale[];
  loading: boolean;
  error: UserError | null;
  refresh: () => Promise<void>;
  connection: Connection;
  toggleConnection: () => void;
  syncPending: () => Promise<void>;
  cart: CartItem[];
  addToCart: (p: Product) => void;
  setQty: (id: number, qty: number) => void;
  removeFromCart: (id: number) => void;
  clearCart: () => void;
  discountPct: number;
  setDiscountPct: (n: number) => void;
  paymentMethod: PaymentMethod;
  setPaymentMethod: (m: PaymentMethod) => void;
  cashReceived: number;
  setCashReceived: (n: number) => void;
  toasts: ToastItem[];
  showToast: (t: Omit<ToastItem, 'id'>) => void;
  showError: (what: string, error: unknown, onNext?: () => void) => void;
  dismissToast: (id: number) => void;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  createSale: (idempotencyKey: string, payload: SalePayload) => Promise<Transaction>;
  lastTransaction: Transaction | null;
  setLastTransaction: Dispatch<SetStateAction<Transaction | null>>;
};

const PosContext = createContext<PosValue | null>(null);

export function PosProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<UserError | null>(null);
  const profileReq = useRef(0);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UserError | null>(null);
  const [connection, setConnection] = useState<Connection>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online',
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountPct, setDiscountPct] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [cashReceived, setCashReceived] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastTransaction, setLastTransaction] = useState<Transaction | null>(null);
  const toastId = useRef(0);

  const loadProfile = useCallback(async (userId: string) => {
    const req = ++profileReq.current;
    setProfileLoading(true);
    if (!isSupabaseConfigured) {
      if (req === profileReq.current) {
        setAuthError(configurationError('Gagal memuat profil'));
        setProfileLoading(false);
      }
      return;
    }
    const { data, error: profileError } = await supabase
      .from('profiles')
      .select('user_id, tenant_id, role')
      .eq('user_id', userId)
      .maybeSingle();
    if (req !== profileReq.current) return;
    setProfileLoading(false);
    if (profileError) {
      setAuthError(toUserError(profileError, 'Gagal memuat profil'));
      setProfile(null);
      return;
    }
    if (!data) {
      setProfile(null);
      return;
    }
    const row = data as Profile;
    setProfile({ user_id: String(row.user_id), tenant_id: String(row.tenant_id), role: row.role === 'owner' ? 'owner' : 'employee' });
    setAuthError(null);
  }, []);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(async ({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setAuthError(toUserError(sessionError, 'Gagal memeriksa sesi'));
      if (data.session) await loadProfile(data.session.user.id);
      if (!active) return;
      setSession(data.session ?? null);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (!nextSession) {
        profileReq.current += 1;
        setProfile(null);
        setProfileLoading(false);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
      profileReq.current += 1;
    };
  }, [loadProfile]);

  useEffect(() => {
    if (!session) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadProfile(session.user.id);
  }, [session, loadProfile]);

  useEffect(() => {
    const onOnline = () => setConnection('online');
    const onOffline = () => setConnection('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { ...t, id }]);
    if (t.type !== 'error') {
      window.setTimeout(() => dismissToast(id), 4200);
    }
  }, [dismissToast]);

  const showError = useCallback((what: string, err: unknown, onNext?: () => void) => {
    const info = toUserError(err, what);
    showToast({
      type: 'error',
      title: info.what,
      cause: info.cause,
      code: info.code,
      nextLabel: info.nextLabel,
      onNext,
    });
  }, [showToast]);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    setAuthNotice(null);
    if (!isSupabaseConfigured) {
      setAuthError(configurationError('Login gagal'));
      return;
    }
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      setProfileLoading(true);
      setSession(data.session);
    } catch (err) {
      setAuthError(toUserError(err, 'Login gagal'));
    }
  }, []);

  const signUp = useCallback(async (businessName: string, email: string, password: string) => {
    setAuthError(null);
    setAuthNotice(null);
    if (!isSupabaseConfigured) {
      setAuthError(configurationError('Pendaftaran gagal'));
      return;
    }
    if (!businessName.trim()) {
      setAuthError({ code: 'SYS-00', what: 'Pendaftaran gagal', cause: 'Nama usaha wajib diisi.', nextLabel: 'Isi nama usaha lalu coba lagi' });
      return;
    }
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (signUpError) throw signUpError;
      if (!data.session) {
        setAuthNotice('Pendaftaran berhasil. Cek email untuk konfirmasi, lalu masuk melalui layar login.');
        return;
      }
      setProfileLoading(true);
      setSession(data.session);
      const { error: rpcError } = await supabase.rpc('create_tenant', { name: businessName.trim() });
      if (rpcError) throw rpcError;
      await loadProfile(data.session.user.id);
    } catch (err) {
      setAuthError(toUserError(err, 'Pendaftaran gagal'));
    }
  }, [loadProfile]);

  const createTenant = useCallback(async (name: string) => {
    setAuthError(null);
    setAuthNotice(null);
    if (!isSupabaseConfigured) {
      setAuthError(configurationError('Gagal mendaftarkan usaha'));
      return;
    }
    if (!name.trim()) {
      setAuthError({ code: 'SYS-00', what: 'Gagal mendaftarkan usaha', cause: 'Nama usaha wajib diisi.', nextLabel: 'Isi nama usaha lalu coba lagi' });
      return;
    }
    try {
      const { error: rpcError } = await supabase.rpc('create_tenant', { name: name.trim() });
      if (rpcError) throw rpcError;
      if (session) await loadProfile(session.user.id);
    } catch (err) {
      setAuthError(toUserError(err, 'Gagal mendaftarkan usaha'));
    }
  }, [session, loadProfile]);

  const signOut = useCallback(async () => {
    profileReq.current += 1;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setProfileLoading(false);
    setProducts([]);
    setCategories([]);
    setTransactions([]);
    setSettings(DEFAULT_SETTINGS);
    setLastTransaction(null);
    setCart([]);
    setDiscountPct(0);
    setPaymentMethod('Tunai');
    setCashReceived(0);
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [catRes, prodRes, txRes, setRes] = await Promise.all([
        supabase.from('categories').select('id,name,color,icon').order('name'),
        supabase.from('products').select('id,name,sku,price,stock,image,unit,category_id').order('name'),
        supabase.from('transactions').select('*').order('created_at', { ascending: false }),
        supabase.from('settings').select('*').limit(1).maybeSingle(),
      ]);
      const firstError = catRes.error || prodRes.error || txRes.error || setRes.error;
      if (firstError) throw firstError;

      const categories = ((catRes.data ?? []) as DbCategoryRow[]).map((c) => ({
        id: Number(c.id),
        name: String(c.name ?? 'Lainnya'),
        color: String(c.color ?? '#2563EB'),
        icon: String(c.icon ?? 'package'),
      }));
      setCategories(categories);
      const categoryNames = new Map(categories.map((c) => [c.id, c.name]));

      setProducts(((prodRes.data ?? []) as DbProductRow[]).map((p) => {
        const categoryId = p.category_id == null ? null : Number(p.category_id);
        return {
          id: Number(p.id),
          name: String(p.name ?? ''),
          sku: String(p.sku ?? ''),
          category: (categoryId == null ? undefined : categoryNames.get(categoryId)) ?? 'Lainnya',
          category_id: categoryId,
          price: Number(p.price ?? 0),
          stock: Number(p.stock ?? 0),
          image: String(p.image ?? '/images/kopi-susu.png'),
          unit: String(p.unit ?? 'pcs'),
          created_at: p.created_at ?? undefined,
        };
      }));

      setTransactions(((txRes.data ?? []) as DbTransactionRow[]).map(mapTransaction));
      setSettings(mapSettings(setRes.data as DbSettingsRow | null));
      setError(null);
    } catch (err) {
      setError(toUserError(err, 'Gagal memuat data'));
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [profile, refresh]);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', settings.accent || '#2563EB');
  }, [settings.accent]);

  const toggleConnection = useCallback(() => {}, []);
  const syncPending = useCallback(async () => {}, []);

  const addToCart = useCallback((p: Product) => {
    if (p.stock <= 0) {
      showError('Stok habis', new AppError({
        code: 'SYS-00',
        what: 'Stok habis',
        cause: `${p.name} sedang tidak tersedia.`,
        nextLabel: 'Pilih produk lain',
      }));
      return;
    }
    const existing = cart.find((i) => i.product.id === p.id);
    if (existing && existing.qty >= p.stock) {
      showToast({ type: 'warning', title: 'Batas stok tercapai', message: `Stok ${p.name} hanya ${p.stock} ${p.unit}.` });
      return;
    }
    setCart((prev) => {
      const found = prev.find((i) => i.product.id === p.id);
      if (found) return prev.map((i) => (i.product.id === p.id ? { ...i, qty: i.qty + 1 } : i));
      return [...prev, { product: p, qty: 1 }];
    });
  }, [cart, showToast, showError]);

  const setQty = useCallback((id: number, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== id));
      return;
    }
    const item = cart.find((i) => i.product.id === id);
    if (item && qty > item.product.stock) {
      showToast({ type: 'warning', title: 'Batas stok tercapai', message: `Stok ${item.product.name} hanya ${item.product.stock} ${item.product.unit}.` });
      return;
    }
    setCart((prev) => prev.map((i) => (i.product.id === id ? { ...i, qty } : i)));
  }, [cart, showToast]);

  const removeFromCart = useCallback((id: number) => {
    setCart((prev) => prev.filter((i) => i.product.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setDiscountPct(0);
    setPaymentMethod('Tunai');
    setCashReceived(0);
  }, []);

  const saveSettings = useCallback(async (patch: Partial<Settings>) => {
    if (!profile) throw new Error('TENANT_TIDAK_DITEMUKAN');
    const rest: Partial<Settings> = { ...patch };
    delete rest.id;
    const { data, error: updateError } = await supabase
      .from('settings')
      .upsert({ tenant_id: profile.tenant_id, ...rest, updated_at: new Date().toISOString() })
      .select('*')
      .single();
    if (updateError) throw updateError;
    setSettings(mapSettings(data as DbSettingsRow));
    showToast({ type: 'success', title: 'Pengaturan tersimpan', message: 'Perubahan langsung diterapkan ke aplikasi.' });
  }, [profile, showToast]);

  const createSale = useCallback(async (idempotencyKey: string, payload: SalePayload) => {
    if (!profile) throw new Error('TENANT_TIDAK_DITEMUKAN');
    if (!isSupabaseConfigured) {
      throw new AppError(configurationError('Transaksi gagal disimpan'));
    }
    const { data, error: rpcError } = await supabase.rpc('create_sale', {
      idempotency_key: idempotencyKey,
      payload: { ...payload, payment_method: 'Tunai' },
    });
    if (rpcError) throw new AppError(toUserError(rpcError, 'Transaksi gagal disimpan'));
    const created = mapTransaction(data as DbTransactionRow);
    await refresh();
    return created;
  }, [profile, refresh]);

  const dailySales = useMemo(() => buildDailySales(transactions), [transactions]);
  const customers: Customer[] = [];

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const value: PosValue = {
    session, profile, authLoading, profileLoading, authError, authNotice, clearAuthError, signIn, signUp, createTenant, signOut,
    products, categories, transactions, customers, settings, dailySales,
    loading, error, refresh,
    connection, toggleConnection, syncPending,
    cart, addToCart, setQty, removeFromCart, clearCart,
    discountPct, setDiscountPct, paymentMethod, setPaymentMethod, cashReceived, setCashReceived,
    toasts, showToast, showError, dismissToast, saveSettings,
    createSale,
    lastTransaction, setLastTransaction,
  };

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
}

export function usePos() {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos harus dipakai di dalam PosProvider');
  return ctx;
}
