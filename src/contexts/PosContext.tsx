import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { api } from '../lib/api';
import type { CartItem, Category, Connection, Customer, DailySale, PaymentMethod, Product, Settings, Transaction } from '../lib/types';

export type ToastItem = {
  id: number;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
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

type PosValue = {
  products: Product[];
  categories: Category[];
  transactions: Transaction[];
  customers: Customer[];
  settings: Settings;
  dailySales: DailySale[];
  loading: boolean;
  error: string | null;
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
  dismissToast: (id: number) => void;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  lastTransaction: Transaction | null;
  setLastTransaction: Dispatch<SetStateAction<Transaction | null>>;
};

const PosContext = createContext<PosValue | null>(null);

export function PosProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [dailySales, setDailySales] = useState<DailySale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] = useState<Connection>('online');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountPct, setDiscountPct] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [cashReceived, setCashReceived] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastTransaction, setLastTransaction] = useState<Transaction | null>(null);
  const toastId = useRef(0);

  const refresh = useCallback(async () => {
    try {
      const [p, c, t, cu, s, d] = await Promise.all([
        api<Product[]>('products'),
        api<Category[]>('categories'),
        api<Transaction[]>('transactions'),
        api<Customer[]>('customers'),
        api<Settings | null>('settings'),
        api<DailySale[]>('daily-sales'),
      ]);
      setProducts(p || []);
      setCategories(c || []);
      setTransactions(t || []);
      setCustomers(cu || []);
      setSettings(s || DEFAULT_SETTINGS);
      setDailySales(d || []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data dari server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', settings.accent || '#2563EB');
  }, [settings.accent]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { ...t, id }]);
    window.setTimeout(() => dismissToast(id), 4200);
  }, [dismissToast]);

  const syncPending = useCallback(async () => {
    const pending = transactions.filter((t) => t.status !== 'Tersinkronisasi').map((t) => t.id);
    if (!pending.length) return;
    try {
      await api('transactions', { method: 'PUT', body: JSON.stringify({ ids: pending, status: 'Menunggu Sinkronisasi' }) });
      await refresh();
      await new Promise((r) => window.setTimeout(r, 1700));
      await api('transactions', { method: 'PUT', body: JSON.stringify({ ids: pending, status: 'Tersinkronisasi' }) });
      await refresh();
      showToast({ type: 'success', title: 'Sinkronisasi selesai', message: `${pending.length} transaksi berhasil tersinkronisasi.` });
    } catch (e) {
      showToast({ type: 'error', title: 'Sinkronisasi gagal', message: e instanceof Error ? e.message : undefined });
    }
  }, [transactions, refresh, showToast]);

  const toggleConnection = useCallback(() => {
    const next: Connection = connection === 'online' ? 'offline' : 'online';
    setConnection(next);
    if (next === 'offline') {
      showToast({ type: 'warning', title: 'Mode Offline aktif', message: 'Transaksi baru akan disimpan secara lokal.' });
    } else {
      showToast({ type: 'info', title: 'Koneksi kembali online', message: 'Memeriksa transaksi yang tertunda…' });
      void syncPending();
    }
  }, [connection, showToast, syncPending]);

  const addToCart = useCallback((p: Product) => {
    if (p.stock <= 0) {
      showToast({ type: 'error', title: 'Stok habis', message: `${p.name} sedang tidak tersedia.` });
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
  }, [cart, showToast]);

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
    setCashReceived(0);
  }, []);

  const saveSettings = useCallback(async (patch: Partial<Settings>) => {
    const updated = await api<Settings>('settings', { method: 'PUT', body: JSON.stringify(patch) });
    setSettings(updated);
    showToast({ type: 'success', title: 'Pengaturan tersimpan', message: 'Perubahan langsung diterapkan ke aplikasi.' });
  }, [showToast]);

  const value: PosValue = {
    products, categories, transactions, customers, settings, dailySales,
    loading, error, refresh,
    connection, toggleConnection, syncPending,
    cart, addToCart, setQty, removeFromCart, clearCart,
    discountPct, setDiscountPct, paymentMethod, setPaymentMethod, cashReceived, setCashReceived,
    toasts, showToast, dismissToast, saveSettings,
    lastTransaction, setLastTransaction,
  };

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
}

export function usePos() {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos harus dipakai di dalam PosProvider');
  return ctx;
}
