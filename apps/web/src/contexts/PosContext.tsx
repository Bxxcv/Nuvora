/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AppError, configurationError, isSupabaseConfigured, supabase, toUserError } from '../lib/api';
import type { UserError } from '../lib/api';
import { isoDateOffset } from '../lib/format';
import type { AccessContext, AppAnnouncement, CartItem, Category, Connection, Customer, DailySale, HeldOrder, Product, Profile, SalePayload, Settings, Transaction, TxItem } from '../lib/types';
import {
  deleteOutbox, deleteSetting, getOrCreateDevice, getSetting, listOutbox, loadCatalog, nextInvoiceNo,
  saveCatalog, saveSaleToOutbox, setSetting,
} from '../lib/offlineDb';
import { syncOutboxOnce } from '../lib/syncWorker';
import {
  isNetworkError,
  isSessionRejected,
  shouldRequireReLogin,
} from '../lib/sessionGuard';
import Modal from '../components/Modal';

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



export type HeldOrderPayload = Omit<SalePayload, 'cash_received'> & { table_label?: string };

const DEFAULT_SETTINGS: Settings = {
  id: 1,
  outlet_name: 'Nuvora POS',
  address: '',
  phone: '',
  tax_rate: 0,
  receipt_footer: '',
  receipt_header: '',
  receipt_logo_url: '',
  receipt_show_logo: true,
  receipt_show_address: true,
  receipt_show_phone: true,
  receipt_show_cashier: true,
  receipt_show_customer: true,
  receipt_show_footer: true,
  receipt_show_powered_by: true,
  cashier_name: 'Kasir',
  accent: '#2563EB',
};

const LOGIN_ATTEMPTS_STORAGE_KEY = 'nuvora.login_attempts.v1';
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_MS = 5 * 60 * 1000;

type LoginAttempt = { count: number; lockedUntil: number };

function readLoginAttempts(): Record<string, LoginAttempt> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOGIN_ATTEMPTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed as Record<string, LoginAttempt> : {};
  } catch {
    return {};
  }
}

function writeLoginAttempts(value: Record<string, LoginAttempt>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOGIN_ATTEMPTS_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Penyimpanan lokal tidak tersedia; login tetap berjalan tanpa kunci percobaan.
  }
}

type DbCategoryRow = { id: number | string; name?: string | null; color?: string | null; icon?: string | null };
type DbProductRow = {
  id: number | string;
  name?: string | null;
  sku?: string | null;
  price?: number | string | null;
  discount_type?: string | null;
  discount_percent?: number | string | null;
  discount_nominal?: number | string | null;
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
  receipt_header?: string | null;
  receipt_logo_url?: string | null;
  receipt_show_logo?: boolean | null;
  receipt_show_address?: boolean | null;
  receipt_show_phone?: boolean | null;
  receipt_show_cashier?: boolean | null;
  receipt_show_customer?: boolean | null;
  receipt_show_footer?: boolean | null;
  receipt_show_powered_by?: boolean | null;
  cashier_name?: string | null;
  accent?: string | null;
};
type DbCustomerRow = {
  id: number | string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  points?: number | string | null;
  total_spent?: number | string | null;
  tier?: string | null;
  joined_at?: string | null;
};
type DbTransactionRow = {
  id: number | string;
  invoice?: string | null;
  customer_name?: string | null;
  table_label?: string | null;
  items?: unknown;
  subtotal?: number | string | null;
  discount?: number | string | null;
  tax?: number | string | null;
  total?: number | string | null;
  payment_method?: string | null;
  payment_status?: string | null;
  status?: string | null;
  cash_received?: number | string | null;
  change_amount?: number | string | null;
  trx_date?: string | null;
  trx_time?: string | null;
  stock_flag?: boolean | null;
  idempotency_key?: string | null;
  verified_at?: string | null;
  verified_by?: string | null;
  created_at?: string | null;
};

function mapTxItems(rawItems: unknown): TxItem[] {
  const items = Array.isArray(rawItems) ? rawItems : [];
  return items.map((raw) => {
    const it = raw as Partial<TxItem>;
    return {
      product_id: Number(it.product_id ?? 0),
      name: String(it.name ?? ''),
      price: Number(it.price ?? 0),
      qty: Number(it.qty ?? 0),
      image: String(it.image ?? ''),
      category: String(it.category ?? 'Lainnya'),
      discount_type: it.discount_type === 'nominal' || it.discount_type === 'percent' ? it.discount_type : undefined,
      discount_percent: Number(it.discount_percent ?? 0),
      discount_nominal: it.discount_nominal == null ? undefined : Number(it.discount_nominal),
      discount: Number(it.discount ?? 0),
      total: Number(it.total ?? Number(it.price ?? 0) * Number(it.qty ?? 0) - Number(it.discount ?? 0)),
    };
  });
}

function mapTransaction(row: DbTransactionRow): Transaction {
  const items = mapTxItems(row.items);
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
    payment_status: row.payment_status === 'menunggu' ? 'menunggu' : 'lunas',
    status: String(row.status ?? 'Tersinkronisasi'),
    cash_received: Number(row.cash_received ?? 0),
    change_amount: Number(row.change_amount ?? 0),
    trx_date: String(row.trx_date ?? ''),
    trx_time: String(row.trx_time ?? ''),
    stock_flag: Boolean(row.stock_flag),
    idempotency_key: row.idempotency_key ?? undefined,
    verified_at: row.verified_at ?? null,
    verified_by: row.verified_by ?? null,
    created_at: row.created_at ?? undefined,
  };
}

function mapHeldOrder(row: DbTransactionRow): HeldOrder {
  return {
    id: Number(row.id),
    customer_name: String(row.customer_name ?? 'Pelanggan Umum'),
    table_label: row.table_label ?? undefined,
    items: mapTxItems(row.items),
    subtotal: Number(row.subtotal ?? 0),
    discount: Number(row.discount ?? 0),
    tax: Number(row.tax ?? 0),
    total: Number(row.total ?? 0),
    payment_method: String(row.payment_method ?? 'Tunai'),
    status: 'ditahan',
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
    receipt_header: row.receipt_header || '',
    receipt_logo_url: row.receipt_logo_url || '',
    receipt_show_logo: row.receipt_show_logo !== false,
    receipt_show_address: row.receipt_show_address !== false,
    receipt_show_phone: row.receipt_show_phone !== false,
    receipt_show_cashier: row.receipt_show_cashier !== false,
    receipt_show_customer: row.receipt_show_customer !== false,
    receipt_show_footer: row.receipt_show_footer !== false,
    receipt_show_powered_by: row.receipt_show_powered_by !== false,
    cashier_name: row.cashier_name || 'Kasir',
    accent: row.accent || '#2563EB',
  };
}

function buildDailySales(transactions: Transaction[]): DailySale[] {
  const byDate = new Map<string, { revenue: number; count: number }>();
  for (const t of transactions) {
    if (t.payment_status === 'menunggu') continue;
    const prev = byDate.get(t.trx_date) || { revenue: 0, count: 0 };
    byDate.set(t.trx_date, { revenue: prev.revenue + t.total, count: prev.count + 1 });
  }
  const out: DailySale[] = [];
  const weekdayFmt = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short' });
  for (let i = 13; i >= 0; i--) {
    const iso = isoDateOffset(i);
    const stat = byDate.get(iso) || { revenue: 0, count: 0 };
    out.push({
      id: 13 - i,
      date: iso,
      day_label: weekdayFmt.format(new Date(`${iso}T12:00:00+07:00`)),
      revenue: stat.revenue,
      trx_count: stat.count,
    });
  }
  return out;
}

type PosValue = {
  session: Session | null;
  profile: Profile | null;
  access: AccessContext | null;
  flags: Record<string, boolean>;
  announcements: AppAnnouncement[];
  authLoading: boolean;
  profileLoading: boolean;
  authError: UserError | null;
  clearAuthError: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  products: Product[];
  categories: Category[];
  transactions: Transaction[];
  customers: Customer[];
  heldOrders: HeldOrder[];
  settings: Settings;
  dailySales: DailySale[];
  loading: boolean;
  error: UserError | null;
  refresh: (silent?: boolean) => Promise<void>;
  createCategory: (name: string) => Promise<Category>;
  connection: Connection;
  queueCount: number;
  syncing: boolean;
  triggerSync: () => void;
  flushOutbox: () => void;
  cart: CartItem[];
  addToCart: (p: Product) => boolean;
  setQty: (id: number, qty: number) => void;
  removeFromCart: (id: number) => void;
  replaceCart: (items: CartItem[]) => void;
  clearCart: () => void;
  cashReceived: number;
  setCashReceived: (n: number) => void;
  toasts: ToastItem[];
  showToast: (t: Omit<ToastItem, 'id'>) => void;
  showError: (what: string, error: unknown, onNext?: () => void) => void;
  dismissToast: (id: number) => void;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  createSale: (idempotencyKey: string, payload: SalePayload) => Promise<Transaction>;
  verifyQrisPayment: (transactionId: number, idempotencyKey: string) => Promise<Transaction>;
  holdOrder: (idempotencyKey: string, payload: HeldOrderPayload) => Promise<HeldOrder>;
  deleteHeldOrder: (orderId: number) => Promise<void>;
  lastTransaction: Transaction | null;
  setLastTransaction: Dispatch<SetStateAction<Transaction | null>>;
};

const PosContext = createContext<PosValue | null>(null);

export function PosProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [access, setAccess] = useState<AccessContext | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<UserError | null>(null);
  const profileReq = useRef(0);
  const signingOutRef = useRef(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [heldOrders, setHeldOrders] = useState<HeldOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UserError | null>(null);
  const [connection, setConnection] = useState<Connection>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online',
  );
  const [queueCount, setQueueCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cashReceived, setCashReceived] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastTransaction, setLastTransaction] = useState<Transaction | null>(null);
  const toastId = useRef(0);

  const clearSessionCache = useCallback(async () => {
    await Promise.all([
      deleteSetting('session:session').catch(() => undefined),
      deleteSetting('session:profile').catch(() => undefined),
      deleteSetting('session:access').catch(() => undefined),
    ]);
  }, []);

  const clearStoredSession = useCallback(async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Sesi lokal tetap dibersihkan di bawah walau permintaan ke server gagal.
    }
    await clearSessionCache();
  }, [clearSessionCache]);

  const resetAuthState = useCallback(() => {
    profileReq.current += 1;
    setSession(null);
    setProfile(null);
    setAccess(null);
    setProfileLoading(false);
  }, []);

  const loadProfile = useCallback(async () => {
    const req = ++profileReq.current;
    const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
    if (offlineNow) {
      const [cachedProfile, cachedAccess] = await Promise.all([
        getSetting<Profile>('session:profile'),
        getSetting<AccessContext>('session:access'),
      ]);
      if (req !== profileReq.current) return;
      if (cachedProfile) setProfile(cachedProfile);
      if (cachedAccess) setAccess(cachedAccess);
      setProfileLoading(false);
      setAuthError(null);
      return;
    }
    setProfileLoading(true);
    if (!isSupabaseConfigured) {
      if (req === profileReq.current) {
        setAuthError(configurationError('Gagal memuat profil'));
        setProfileLoading(false);
      }
      return;
    }
    let data: unknown = null;
    let accessError: unknown = null;
    try {
      const res = await supabase.rpc('app_access_context');
      data = res.data;
      accessError = res.error;
    } catch (err) {
      accessError = err;
    }
    if (req !== profileReq.current) return;
    setProfileLoading(false);
    if (accessError) {
      if (isNetworkError(accessError)) {
        const [cachedProfile, cachedAccess] = await Promise.all([
          getSetting<Profile>('session:profile'),
          getSetting<AccessContext>('session:access'),
        ]);
        if (req !== profileReq.current) return;
        if (cachedProfile) setProfile(cachedProfile);
        if (cachedAccess) setAccess(cachedAccess);
        setAuthError(null);
        return;
      }
      if (isSessionRejected(accessError)) {
        await clearStoredSession();
        if (req !== profileReq.current) return;
        resetAuthState();
        setAuthError({
          code: 'LOGIN-03',
          what: 'Sesi berakhir',
          cause: 'Sesi login ditolak server atau sudah berakhir. Silakan masuk kembali.',
          nextLabel: 'Masuk kembali',
        });
        return;
      }
      setAuthError(toUserError(accessError, 'Gagal memuat profil'));
      setProfile(null);
      setAccess(null);
      return;
    }
    const ctx = (data || null) as AccessContext | null;
    setAccess(ctx);
    void setSetting('session:access', ctx).catch(() => undefined);
    void setSetting('session:last_online_at', Date.now()).catch(() => undefined);
    if (!ctx?.authenticated || !ctx.allowed || !ctx.profile) {
      setProfile(null);
      void deleteSetting('session:profile').catch(() => undefined);
      setAuthError(null);
      return;
    }
    const row = ctx.profile;
    const nextProfile: Profile = {
      user_id: String(row.user_id),
      tenant_id: String(row.tenant_id),
      role: row.role === 'owner' ? 'owner' : 'employee',
    };
    setProfile(nextProfile);
    void setSetting('session:profile', nextProfile).catch(() => undefined);
    setAuthError(null);
  }, [clearStoredSession, resetAuthState]);

  useEffect(() => {
    let active = true;
    (async () => {
      const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
      let restored: Session | null = null;
      let sessionError: unknown = null;
      try {
        const res = await supabase.auth.getSession();
        restored = res.data.session ?? null;
        sessionError = res.error ?? null;
      } catch (err) {
        // Jaringan gagal saat memeriksa sesi: jangan buang sesi yang tersimpan di perangkat.
        sessionError = err;
      }
      if (!active) return;

      const networkFailure = isNetworkError(sessionError);
      const rejected = isSessionRejected(sessionError);
      if (rejected) {
        restored = null;
        await clearStoredSession();
        if (!active) return;
        setAuthError({
          code: 'LOGIN-03',
          what: 'Sesi berakhir',
          cause: 'Sesi login ditolak server atau sudah berakhir. Silakan masuk kembali.',
          nextLabel: 'Masuk kembali',
        });
      } else if (!restored && (offlineNow || networkFailure)) {
        restored = await getSetting<Session>('session:session');
        if (!active) return;
      } else if (sessionError && !networkFailure) {
        setAuthError(toUserError(sessionError, 'Gagal memeriksa sesi'));
      }

      if (!restored) {
        setSession(null);
        setAuthLoading(false);
        return;
      }

      const effectivelyOffline = offlineNow || networkFailure;
      if (effectivelyOffline) {
        // Lebih dari 3 hari tidak online: minta login ulang tanpa menghapus outbox.
        const lastOnline = await getSetting<number>('session:last_online_at');
        if (shouldRequireReLogin({ isOffline: true, lastOnlineAt: lastOnline ?? null, now: Date.now() })) {
          await clearStoredSession();
          if (!active) return;
          resetAuthState();
          setAuthError({
            code: 'LOGIN-03',
            what: 'Perlu masuk kembali',
            cause: 'Perangkat lebih dari 3 hari tanpa internet. Antrean transaksi tetap aman di perangkat; sambungkan internet lalu masuk kembali.',
            nextLabel: 'Masuk kembali',
          });
          setAuthLoading(false);
          return;
        }
      }

      const [cachedProfile, cachedAccess] = await Promise.all([
        getSetting<Profile>('session:profile'),
        getSetting<AccessContext>('session:access'),
      ]);
      if (!active) return;
      if (cachedProfile) setProfile(cachedProfile);
      if (cachedAccess) setAccess(cachedAccess);
      if (!effectivelyOffline) {
        setProfileLoading(true);
        await setSetting('session:session', restored).catch(() => undefined);
        await setSetting('session:last_online_at', Date.now()).catch(() => undefined);
      } else {
        setProfileLoading(false);
      }
      if (!active) return;
      setSession(restored);
      setAuthLoading(false);
    })();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (nextSession) {
        setSession(nextSession);
        return;
      }
      if (event !== 'SIGNED_OUT') return;
      const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
      if (offlineNow) return;
      resetAuthState();
      void clearSessionCache();
      if (!signingOutRef.current) {
        setAuthError({
          code: 'LOGIN-03',
          what: 'Sesi berakhir',
          cause: 'Sesi login ditolak server atau sudah berakhir. Silakan masuk kembali.',
          nextLabel: 'Masuk kembali',
        });
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
      profileReq.current += 1;
    };
  }, [clearSessionCache, clearStoredSession, resetAuthState]);

  useEffect(() => {
    if (!session) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    void setSetting('session:session', session).catch(() => undefined);
    void setSetting('session:last_online_at', Date.now()).catch(() => undefined);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadProfile();
  }, [session, loadProfile]);

  useEffect(() => {
    if (!session) return;
    const checkAccess = async () => {
      let data: unknown = null;
      let error: unknown = null;
      try {
        const res = await supabase.rpc('app_access_context');
        data = res.data;
        error = res.error;
      } catch (err) {
        error = err;
      }
      if (error) {
        if (isSessionRejected(error)) {
          await clearStoredSession();
          resetAuthState();
          setAuthError({
            code: 'LOGIN-03',
            what: 'Sesi berakhir',
            cause: 'Sesi login ditolak server atau sudah berakhir. Silakan masuk kembali.',
            nextLabel: 'Masuk kembali',
          });
        }
        return;
      }
      if (!data) return;
      const ctx = data as AccessContext;
      setAccess(ctx);
      void setSetting('session:access', ctx).catch(() => undefined);
      void setSetting('session:last_online_at', Date.now()).catch(() => undefined);
      if (!ctx.authenticated || !ctx.allowed) {
        profileReq.current += 1;
        setProfile(null);
        void deleteSetting('session:profile').catch(() => undefined);
      } else if (!profile) {
        void loadProfile();
      }
    };
    const interval = window.setInterval(() => void checkAccess(), 60000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkAccess();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [session, profile, loadProfile, clearStoredSession, resetAuthState]);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    const loadCount = async () => {
      try {
        const rows = await listOutbox(profile.user_id);
        if (active) setQueueCount(rows.length);
      } catch {
        // abaikan
      }
    };
    void loadCount();
    const interval = window.setInterval(() => void loadCount(), 5000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [profile]);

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
    if (!isSupabaseConfigured) {
      setAuthError(configurationError('Login gagal'));
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const attempts = readLoginAttempts();
    const savedAttempt = attempts[normalizedEmail];
    const now = Date.now();
    if (savedAttempt?.lockedUntil && savedAttempt.lockedUntil > now) {
      const minutes = Math.max(1, Math.ceil((savedAttempt.lockedUntil - now) / 60000));
      setAuthError({
        code: 'LOGIN-02',
        what: 'Login terkunci sementara',
        cause: `Terlalu banyak percobaan password salah. Coba lagi dalam ${minutes} menit.`,
        nextLabel: 'Tunggu lalu coba lagi',
      });
      return;
    }
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (signInError) throw signInError;
      if (attempts[normalizedEmail]) {
        delete attempts[normalizedEmail];
        writeLoginAttempts(attempts);
      }
      setProfileLoading(true);
      setSession(data.session);
    } catch (err) {
      const info = toUserError(err, 'Login gagal');
      if (info.code === 'LOGIN-01') {
        const base = savedAttempt && savedAttempt.lockedUntil > 0 && savedAttempt.lockedUntil <= now
          ? { count: 0, lockedUntil: 0 }
          : (savedAttempt || { count: 0, lockedUntil: 0 });
        const count = base.count + 1;
        if (count >= MAX_LOGIN_ATTEMPTS) {
          const lockedUntil = now + LOGIN_LOCK_MS;
          attempts[normalizedEmail] = { count, lockedUntil };
          writeLoginAttempts(attempts);
          setAuthError({
            code: 'LOGIN-02',
            what: 'Login terkunci sementara',
            cause: 'Terlalu banyak percobaan password salah. Coba lagi dalam 5 menit.',
            nextLabel: 'Tunggu 5 menit lalu coba lagi',
          });
          return;
        }
        attempts[normalizedEmail] = { count, lockedUntil: 0 };
        writeLoginAttempts(attempts);
        setAuthError({
          ...info,
          cause: `Email atau password salah. Sisa percobaan sebelum terkunci: ${MAX_LOGIN_ATTEMPTS - count}.`,
        });
        return;
      }
      setAuthError(info);
    }
  }, []);

  const performSignOut = useCallback(async () => {
    signingOutRef.current = true;
    try {
      await clearStoredSession();
    } finally {
      signingOutRef.current = false;
    }
    resetAuthState();
    setConfirmSignOutOpen(false);
    setProducts([]);
    setCategories([]);
    setTransactions([]);
    setHeldOrders([]);
    setCustomers([]);
    setSettings(DEFAULT_SETTINGS);
    setLastTransaction(null);
    setCart([]);
    setCashReceived(0);
    setQueueCount(0);
    setAuthError(null);
  }, [clearStoredSession, resetAuthState]);

  const signOut = useCallback(async () => {
    if (queueCount > 0) {
      setConfirmSignOutOpen(true);
      return;
    }
    await performSignOut();
  }, [queueCount, performSignOut]);

  const refresh = useCallback(async (silent = false) => {
    if (!profile) return;
    if (!silent) setLoading(true);
    const applyCachedCatalog = async (): Promise<boolean> => {
      const cached = await loadCatalog<Product>().catch(() => null);
      if (!Array.isArray(cached)) return false;
      setProducts(cached);
      const names = [...new Set(cached.map((p) => p.category).filter(Boolean))];
      setCategories(names.map((name, i) => ({ id: i + 1, name, color: '', icon: '' })));
      const cachedSettings = await getSetting<Settings>('catalog:settings').catch(() => null);
      if (cachedSettings) setSettings(cachedSettings);
      setError(null);
      return true;
    };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const loaded = await applyCachedCatalog();
      if (!loaded) {
        setError({
          code: 'SYNC-01',
          what: 'Data produk belum tersedia offline',
          cause: 'Perangkat belum pernah menyimpan katalog produk. Sambungkan internet sekali agar katalog bisa dipakai offline.',
          nextLabel: 'Coba lagi',
        });
      }
      if (!silent) setLoading(false);
      return;
    }
    try {
      const [catRes, prodRes, txRes, custRes, setRes, heldRes] = await Promise.all([
        supabase.from('categories').select('id,name,color,icon').order('name'),
        supabase.from('products').select('id,name,sku,price,discount_type,discount_percent,discount_nominal,stock,image,unit,category_id').is('archived_at', null).order('name'),
        supabase.from('transactions').select('*').order('created_at', { ascending: false }),
        supabase.from('customers').select('id,name,phone,email,points,total_spent,tier,joined_at').order('name'),
        supabase.from('settings').select('*').limit(1).maybeSingle(),
        supabase.from('held_orders').select('*').eq('status', 'ditahan').order('created_at', { ascending: false }),
      ]);
      const firstError = catRes.error || prodRes.error || txRes.error || custRes.error || setRes.error || heldRes.error;
      if (firstError) throw firstError;

      const categories = ((catRes.data ?? []) as DbCategoryRow[]).map((c) => ({
        id: Number(c.id),
        name: String(c.name ?? 'Lainnya'),
        color: String(c.color ?? '#2563EB'),
        icon: String(c.icon ?? 'package'),
      }));
      setCategories(categories);
      const categoryNames = new Map(categories.map((c) => [c.id, c.name]));

      const mappedProducts: Product[] = ((prodRes.data ?? []) as DbProductRow[]).map((p) => {
        const categoryId = p.category_id == null ? null : Number(p.category_id);
        return {
          id: Number(p.id),
          name: String(p.name ?? ''),
          sku: String(p.sku ?? ''),
          category: (categoryId == null ? undefined : categoryNames.get(categoryId)) ?? 'Lainnya',
          category_id: categoryId,
          price: Number(p.price ?? 0),
          discount_type: p.discount_type === 'nominal' ? 'nominal' : 'percent',
          discount_percent: Number(p.discount_percent ?? 0),
          discount_nominal: Number(p.discount_nominal ?? 0),
          stock: Number(p.stock ?? 0),
          image: String(p.image ?? ''),
          unit: String(p.unit ?? 'pcs'),
          created_at: p.created_at ?? undefined,
        };
      });
      setProducts(mappedProducts);
      void saveCatalog(mappedProducts);

      setTransactions(((txRes.data ?? []) as DbTransactionRow[]).map(mapTransaction));
      setHeldOrders(((heldRes.data ?? []) as DbTransactionRow[]).map(mapHeldOrder));
      setCustomers(((custRes.data ?? []) as DbCustomerRow[]).map((c) => ({
        id: Number(c.id),
        name: String(c.name ?? ''),
        phone: String(c.phone ?? ''),
        email: String(c.email ?? ''),
        points: Number(c.points ?? 0),
        total_spent: Number(c.total_spent ?? 0),
        tier: String(c.tier ?? 'Reguler'),
        joined_at: c.joined_at ?? undefined,
      })));
      const mappedSettings = mapSettings(setRes.data as DbSettingsRow | null);
      setSettings(mappedSettings);
      void setSetting('catalog:settings', mappedSettings).catch(() => undefined);
      void setSetting('session:last_online_at', Date.now()).catch(() => undefined);
      setError(null);
    } catch (err) {
      const loaded = await applyCachedCatalog();
      if (!loaded) {
        setError(toUserError(err, 'Gagal memuat data'));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [profile, refresh]);

  const triggerSync = useCallback(() => {
    if (!profile) return;
    setSyncing(true);
    void syncOutboxOnce(profile.user_id, async () => {
      await refresh(true);
    }).finally(() => {
      setSyncing(false);
    });
  }, [profile, refresh]);

  const flushOutbox = useCallback(() => {
    triggerSync();
  }, [triggerSync]);

  useEffect(() => {
    if (!profile) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void triggerSync();
  }, [profile, triggerSync]);

  useEffect(() => {
    const onOnline = () => {
      setConnection('online');
      triggerSync();
      if (session) void loadProfile();
    };
    const onOffline = () => setConnection('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [triggerSync, session, loadProfile]);

  const createCategory = useCallback(async (name: string) => {
    if (!profile) throw new Error('TENANT_TIDAK_DITEMUKAN');
    const trimmed = name.trim();
    const { data, error: insertError } = await supabase
      .from('categories')
      .insert({ tenant_id: profile.tenant_id, name: trimmed })
      .select('id,name,color,icon')
      .single();
    if (insertError) throw insertError;
    const row = data as DbCategoryRow;
    const created: Category = {
      id: Number(row.id),
      name: String(row.name ?? trimmed),
      color: String(row.color ?? '#2563EB'),
      icon: String(row.icon ?? 'package'),
    };
    setCategories((prev) => [...prev.filter((c) => c.id !== created.id), created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  }, [profile]);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', settings.accent || '#2563EB');
  }, [settings.accent]);

  const addToCart = useCallback((p: Product): boolean => {
    if (p.stock <= 0) {
      showError('Stok habis', new AppError({
        code: 'SYS-00',
        what: 'Stok habis',
        cause: `${p.name} sedang tidak tersedia.`,
        nextLabel: 'Pilih produk lain',
      }));
      return false;
    }
    const existing = cart.find((i) => i.product.id === p.id);
    if (existing && existing.qty >= p.stock) {
      showToast({ type: 'warning', title: 'Batas stok tercapai', message: `Stok ${p.name} hanya ${p.stock} ${p.unit}.` });
      return false;
    }
    setCart((prev) => {
      const found = prev.find((i) => i.product.id === p.id);
      if (found) return prev.map((i) => (i.product.id === p.id ? { ...i, qty: i.qty + 1 } : i));
      return [...prev, { product: p, qty: 1 }];
    });
    return true;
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

  const replaceCart = useCallback((items: CartItem[]) => {
    setCart(items);
    setCashReceived(0);
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setCashReceived(0);
  }, []);

  const saveSettings = useCallback(async (patch: Partial<Settings>) => {
    if (!profile) throw new Error('TENANT_TIDAK_DITEMUKAN');
    const rest: Partial<Settings> = { ...patch };
    delete rest.id;
    delete rest.tax_rate;
    const { data, error: updateError } = await supabase
      .from('settings')
      .update({ ...rest, updated_at: new Date().toISOString() })
      .eq('tenant_id', profile.tenant_id)
      .select('*')
      .single();
    if (updateError) throw updateError;
    setSettings(mapSettings(data as DbSettingsRow));
    showToast({ type: 'success', title: 'Pengaturan tersimpan', message: 'Perubahan langsung diterapkan ke aplikasi.' });
  }, [profile, showToast]);

  const createSale = useCallback(async (idempotencyKey: string, payload: SalePayload) => {
    if (!profile) throw new Error('TENANT_TIDAK_DITEMUKAN');

    // 1. Bekukan payload (harga/diskon, PPN, waktu, invoice), lalu tulis ke outbox dulu (wajib menurut spec offline)
    const device = await getOrCreateDevice();
    const frozenPayload: SalePayload = {
      ...payload,
      items: payload.items.map((item) => {
        const product = products.find((p) => p.id === item.product_id);
        return {
          product_id: item.product_id,
          qty: item.qty,
          price: item.price ?? product?.price,
          discount_type: item.discount_type ?? product?.discount_type,
          discount_percent: item.discount_percent ?? product?.discount_percent,
          discount_nominal: item.discount_nominal ?? product?.discount_nominal,
        };
      }),
      tax_rate: payload.tax_rate ?? settings.tax_rate,
      occurred_at: payload.occurred_at ?? new Date().toISOString(),
      invoice_no: payload.invoice_no || (await nextInvoiceNo(device.deviceCode)),
      device_id: payload.device_id ?? device.deviceId,
    };
    const outboxId = await saveSaleToOutbox({
      user_id: profile.user_id,
      tenant_id: profile.tenant_id,
      device_id: device.deviceId,
      idempotency_key: idempotencyKey,
      payload: frozenPayload,
    });

    // 2. Jika offline, simpan lokal dan kembalikan dummy transaction
    if (!navigator.onLine) {
      showToast({
        type: 'info',
        title: 'Transaksi tersimpan di perangkat',
        message: 'Data akan dikirim ke server saat koneksi pulih.',
      });
      // Dummy transaction dengan status offline
      const dummyTransaction: Transaction = {
        id: 0,
        invoice: frozenPayload.invoice_no || `TRX-LOCAL-${Date.now()}`,
        customer_name: frozenPayload.customer_name,
        items: frozenPayload.items.map((item) => ({
          product_id: item.product_id,
          name: '',
          price: item.price || 0,
          qty: item.qty,
          image: '',
          category: '',
          discount_type: item.discount_type,
          discount_percent: item.discount_percent || 0,
          discount_nominal: item.discount_nominal || 0,
          discount: 0,
          total: 0,
        })),
        subtotal: 0,
        discount: 0,
        tax: 0,
        total: 0,
        payment_method: frozenPayload.payment_method,
        payment_status: frozenPayload.payment_method === 'QRIS' ? 'menunggu' : 'lunas',
        status: 'Tersimpan di perangkat',
        cash_received: frozenPayload.cash_received,
        change_amount: 0,
        trx_date: new Date().toISOString().slice(0, 10),
        trx_time: new Date().toLocaleTimeString('id-ID'),
        stock_flag: false,
        idempotency_key: idempotencyKey,
        verified_at: null,
        verified_by: null,
        created_at: new Date().toISOString(),
      };
      return dummyTransaction;
    }

    // 3. Online: kirim ke server via sync endpoint
    const syncUrl = '/api/v2/sync';
    try {
      const response = await fetch(syncUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await supabase.auth.getSession().then(({ data }) => data.session?.access_token || '')}`,
        },
        body: JSON.stringify({
          operation: 'sale.create',
          idempotency_key: idempotencyKey,
          payload: frozenPayload,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || `HTTP ${response.status}`);
      }

      const result = await response.json();
      if (!result.ok || !result.sale) {
        throw new Error('Respons server tidak valid');
      }

      // Sukses: hapus outbox, refresh, return hasil
      await deleteOutbox(outboxId);
      await refresh(true);

      const created = mapTransaction(result.sale as DbTransactionRow);
      return created;
    } catch (err) {
      // Gagal kirim: biarkan baris outbox untuk sync worker, lalu throw error
      const apiError = toUserError(err, 'Transaksi gagal disimpan');
      throw new AppError(apiError);
    }
  }, [profile, products, settings, refresh, showToast]);

  const verifyQrisPayment = useCallback(async (transactionId: number, idempotencyKey: string) => {
    if (!profile) throw new Error('TENANT_TIDAK_DITEMUKAN');
    if (!isSupabaseConfigured) {
      throw new AppError(configurationError('Verifikasi QRIS gagal'));
    }
    const { data, error: rpcError } = await supabase.rpc('verify_qris_payment', {
      idempotency_key: idempotencyKey,
      transaction_id: transactionId,
    });
    if (rpcError) throw new AppError(toUserError(rpcError, 'Verifikasi QRIS gagal'));
    const verified = mapTransaction(data as DbTransactionRow);
    await refresh(true);
    return verified;
  }, [profile, refresh]);

  const holdOrder = useCallback(async (idempotencyKey: string, payload: HeldOrderPayload) => {
    if (!profile) throw new Error('TENANT_TIDAK_DITEMUKAN');
    if (!isSupabaseConfigured) {
      throw new AppError(configurationError('Pesanan gagal disimpan'));
    }
    const { data, error: rpcError } = await supabase.rpc('save_held_order', {
      idempotency_key: idempotencyKey,
      payload,
    });
    if (rpcError) throw new AppError(toUserError(rpcError, 'Pesanan gagal disimpan'));
    const held = mapHeldOrder(data as DbTransactionRow);
    await refresh(true);
    return held;
  }, [profile, refresh]);

  const deleteHeldOrder = useCallback(async (orderId: number) => {
    if (!profile) throw new Error('TENANT_TIDAK_DITEMUKAN');
    if (!isSupabaseConfigured) {
      throw new AppError(configurationError('Pesanan gagal dihapus'));
    }
    const { error: rpcError } = await supabase.rpc('delete_held_order', {
      order_id: orderId,
    });
    if (rpcError) throw new AppError(toUserError(rpcError, 'Pesanan gagal dihapus'));
    await refresh(true);
  }, [profile, refresh]);

  const dailySales = useMemo(() => buildDailySales(transactions), [transactions]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const value: PosValue = {
    session, profile, access, flags: access?.flags || {}, announcements: access?.announcements || [],
    authLoading, profileLoading, authError, clearAuthError, signIn, signOut,
    products, categories, transactions, customers, heldOrders, settings, dailySales,
    loading, error, refresh, createCategory,
    connection,
    queueCount,
    syncing,
    triggerSync,
    flushOutbox,
    cart, addToCart, setQty, removeFromCart, replaceCart, clearCart,
    cashReceived, setCashReceived,
    toasts, showToast, showError, dismissToast, saveSettings,
    createSale, verifyQrisPayment, holdOrder, deleteHeldOrder,
    lastTransaction, setLastTransaction,
  };

  return (
    <PosContext.Provider value={value}>
      {children}
      <Modal
        open={confirmSignOutOpen}
        onClose={() => setConfirmSignOutOpen(false)}
        title="Ada transaksi belum terkirim"
        subtitle={`${queueCount} transaksi belum tersinkronisasi ke server.`}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmSignOutOpen(false)} className="btn-ghost px-4">Tingkatkan</button>
            <button type="button" onClick={() => void performSignOut()} className="btn-primary px-4">Keluar</button>
          </div>
        }
      >
        <p className="text-sm text-slate-600">
          Ada {queueCount} transaksi yang tersimpan di perangkat dan belum dikirim ke server.
          Keluar akan memutus sesi; transaksi tetap tersimpan dan dapat dikirim dari perangkat ini.
        </p>
      </Modal>
    </PosContext.Provider>
  );
}

export function usePos() {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos harus dipakai di dalam PosProvider');
  return ctx;
}
