import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Banknote,
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  Minus,
  PackageOpen,
  Percent,
  Plus,
  Printer,
  QrCode,
  Save,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { AppError } from '../lib/api';
import { angka, diskonLabel, hitungItem, hitungTotal, makeIdempotencyKey, parseRibuan, rupiah } from '../lib/format';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import ReceiptModal from '../components/ReceiptModal';
import Modal from '../components/Modal';
import type { CartItem, HeldOrder, PaymentMethod } from '../lib/types';

function formatHeldTime(iso?: string) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function Kasir() {
  const {
    products, categories, cart, addToCart, setQty, removeFromCart, replaceCart, clearCart,
    cashReceived, setCashReceived, flags,
    showToast, showError, createSale, verifyQrisPayment, heldOrders, holdOrder, deleteHeldOrder,
    lastTransaction, setLastTransaction,
  } = usePos();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [saving, setSaving] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [verifying, setVerifying] = useState(false);
  const [confirmVerifyOpen, setConfirmVerifyOpen] = useState(false);
  const [confirmPayOpen, setConfirmPayOpen] = useState(false);
  const [holding, setHolding] = useState(false);
  const [heldOpen, setHeldOpen] = useState(false);
  const [busyHeldId, setBusyHeldId] = useState<number | null>(null);
  const [pendingResumeId, setPendingResumeId] = useState<number | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [customerName, setCustomerName] = useState('Pelanggan Umum');
  const [cartOpen, setCartOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const checkoutKeyRef = useRef<string | null>(null);
  const holdKeyRef = useRef<string | null>(null);
  const verifyKeyRef = useRef<string | null>(null);
  const qrisEnabled = flags.qris_manual !== false;

  useEffect(() => {
    checkoutKeyRef.current = null;
    holdKeyRef.current = null;
  }, [cart, paymentMethod, customerName, cashReceived]);

  useEffect(() => {
    verifyKeyRef.current = null;
  }, [lastTransaction?.id, lastTransaction?.payment_status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!qrisEnabled) setPaymentMethod('Tunai');
  }, [qrisEnabled]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) =>
      (category === 'Semua' || p.category === category) &&
      (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
    );
  }, [products, category, search]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Semua: products.length };
    for (const p of products) counts[p.category] = (counts[p.category] || 0) + 1;
    return counts;
  }, [products]);

  const totals = hitungTotal(cart);
  const isCash = paymentMethod === 'Tunai';
  const change = cashReceived > 0 ? Math.max(0, cashReceived - totals.total) : 0;
  const cashShort = cashReceived > 0 && cashReceived < totals.total;
  const lastPending = lastTransaction?.payment_status === 'menunggu';
  const maxReached = (stock: number, qty: number) => qty >= stock;
  const MAX_CASH = 99_999_999_999_999;

  const validateCheckout = () => {
    if (!cart.length) {
      showError('Keranjang kosong', new AppError({ code: 'SYS-00', what: 'Keranjang kosong', cause: 'Tambahkan minimal satu produk terlebih dahulu.', nextLabel: 'Pilih produk' }));
      return false;
    }
    if (isCash && cashReceived <= 0 && totals.total > 0) {
      showError('Uang tunai belum diisi', new AppError({ code: 'SYS-00', what: 'Uang tunai belum diisi', cause: `Isi jumlah uang diterima minimal ${rupiah(totals.total)}.`, nextLabel: 'Isi uang diterima' }));
      return false;
    }
    if (isCash && cashReceived < totals.total) {
      showError('Uang tunai kurang', new AppError({ code: 'SYS-00', what: 'Uang tunai kurang', cause: `Uang diterima kurang ${rupiah(totals.total - cashReceived)} dari total belanja.`, nextLabel: 'Ubah jumlah uang' }));
      return false;
    }
    return true;
  };

  const handleReviewPayment = () => {
    if (validateCheckout()) setConfirmPayOpen(true);
  };

  const handleSave = async () => {
    if (saving) return;
    if (!validateCheckout()) return;
    setSaving(true);
    try {
      const key = checkoutKeyRef.current ?? makeIdempotencyKey();
      checkoutKeyRef.current = key;
      const created = await createSale(key, {
        customer_name: customerName.trim() || 'Pelanggan Umum',
        items: cart.map((i) => ({ product_id: i.product.id, qty: i.qty })),
        payment_method: paymentMethod,
        cash_received: isCash ? cashReceived : 0,
      });
      checkoutKeyRef.current = null;
      setLastTransaction(created);
      setConfirmPayOpen(false);
      clearCart();
      setCustomerName('Pelanggan Umum');
      setCartOpen(false);
      if (created.payment_status === 'menunggu') {
        showToast({
          type: 'info',
          title: 'Menunggu verifikasi QRIS',
          message: `${created.invoice} · ${rupiah(created.total)}. Verifikasi setelah dana QRIS diterima; stok belum dikurangi.`,
        });
      } else {
        showToast({
          type: 'success',
          title: 'Pembayaran berhasil',
          message: `${created.invoice} · ${rupiah(created.total)}`,
        });
      }
    } catch (e) {
      showError('Pembayaran gagal', e);
    } finally {
      setSaving(false);
    }
  };

  const handleHoldOrder = async () => {
    if (holding) return;
    if (!cart.length) {
      showError('Keranjang kosong', new AppError({ code: 'SYS-00', what: 'Keranjang kosong', cause: 'Tambahkan minimal satu produk sebelum menyimpan pesanan.', nextLabel: 'Pilih produk' }));
      return;
    }
    setHolding(true);
    try {
      const key = holdKeyRef.current ?? makeIdempotencyKey();
      holdKeyRef.current = key;
      const held = await holdOrder(key, {
        customer_name: customerName.trim() || 'Pelanggan Umum',
        items: cart.map((i) => ({ product_id: i.product.id, qty: i.qty })),
        payment_method: paymentMethod,
      });
      holdKeyRef.current = null;
      clearCart();
      setCustomerName('Pelanggan Umum');
      setCartOpen(false);
      showToast({
        type: 'success',
        title: 'Pesanan ditahan',
        message: `${held.customer_name} · ${rupiah(held.total)} tersimpan di daftar pesanan ditahan.`,
      });
    } catch (e) {
      showError('Pesanan gagal disimpan', e);
    } finally {
      setHolding(false);
    }
  };

  const handleDeleteHeldOrder = async (order: HeldOrder) => {
    if (busyHeldId !== null) return;
    setBusyHeldId(order.id);
    try {
      await deleteHeldOrder(order.id);
      if (pendingResumeId === order.id) setPendingResumeId(null);
      showToast({ type: 'info', title: 'Pesanan ditahan dihapus', message: `Pesanan ${order.customer_name} dihapus dari daftar.` });
    } catch (e) {
      showError('Pesanan gagal dihapus', e);
    } finally {
      setBusyHeldId(null);
    }
  };

  const resumeHeldOrder = async (order: HeldOrder) => {
    if (busyHeldId !== null) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    const missing: string[] = [];
    const items: CartItem[] = [];
    for (const item of order.items) {
      const product = byId.get(item.product_id);
      if (!product) missing.push(item.name || 'Produk');
      else items.push({ product, qty: item.qty });
    }
    if (!items.length || missing.length) {
      showError('Pesanan tidak bisa dibuka', new AppError({
        code: 'SYS-00',
        what: 'Pesanan tidak bisa dibuka',
        cause: missing.length
          ? `Produk ${missing.join(', ')} sudah tidak tersedia di katalog.`
          : 'Pesanan tidak memiliki produk yang bisa dibuka.',
        nextLabel: 'Perbarui katalog',
      }));
      return;
    }
    setBusyHeldId(order.id);
    try {
      await deleteHeldOrder(order.id);
      replaceCart(items);
      setCustomerName(order.customer_name || 'Pelanggan Umum');
      setPaymentMethod(order.payment_method === 'QRIS' && qrisEnabled ? 'QRIS' : 'Tunai');
      setPendingResumeId(null);
      setHeldOpen(false);
      setCartOpen(true);
      showToast({ type: 'success', title: 'Pesanan dibuka', message: `Pesanan ${order.customer_name} dimasukkan ke keranjang.` });
    } catch (e) {
      showError('Pesanan gagal dibuka', e);
    } finally {
      setBusyHeldId(null);
    }
  };

  const requestResumeHeldOrder = (order: HeldOrder) => {
    if (cart.length > 0) {
      setPendingResumeId(order.id);
      return;
    }
    void resumeHeldOrder(order);
  };

  const handleVerifyLast = async () => {
    if (!lastTransaction || lastTransaction.payment_status !== 'menunggu' || verifying) return;
    setVerifying(true);
    try {
      const key = verifyKeyRef.current ?? makeIdempotencyKey();
      verifyKeyRef.current = key;
      const verified = await verifyQrisPayment(lastTransaction.id, key);
      verifyKeyRef.current = null;
      setLastTransaction(verified);
      setConfirmVerifyOpen(false);
      showToast({
        type: 'success',
        title: 'Pembayaran QRIS terverifikasi',
        message: `${verified.invoice} · ${rupiah(verified.total)}. Stok produk sudah dikurangi.`,
      });
    } catch (e) {
      showError('Verifikasi QRIS gagal', e);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="relative grid h-full min-h-0 grid-cols-1 overflow-hidden xl:grid-cols-[minmax(0,1fr)_374px] 2xl:grid-cols-[minmax(0,1fr)_396px]">
      <div className="scroll-thin flex min-h-0 min-w-0 flex-col overflow-y-auto bg-[#F4F6FA] px-3 pb-[calc(88px+env(safe-area-inset-bottom))] pt-4 sm:px-4 sm:pt-5 xl:px-5 xl:pb-5 2xl:px-6">
        <div className="animate-fade-up flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 sm:min-w-[240px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filtered.length === 1 && filtered[0].stock > 0) addToCart(filtered[0]);
              }}
              placeholder="Cari produk, kategori, atau SKU... (Tekan /)"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
            {search && (
              <button type="button" aria-label="Hapus pencarian" onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 shadow-xs sm:flex">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            <span>{filtered.length} Produk Tersedia</span>
          </div>
        </div>

        <div className="scroll-thin mt-3.5 flex shrink-0 items-center gap-2 overflow-x-auto pb-1">
          {['Semua', ...categories.map((c) => c.name)].map((c) => {
            const isSelected = category === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  isSelected
                    ? 'border-[#0B132B] bg-[#0B132B] text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'
                }`}
              >
                <span>{c}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {categoryCounts[c] || 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 flex-1 pb-4">
          {filtered.length ? (
            <div className="grid grid-cols-2 gap-2.5 min-[420px]:gap-3 md:grid-cols-3 2xl:grid-cols-4">
              {filtered.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} inCart={cart.find((c) => c.product.id === p.id)?.qty || 0} onAdd={addToCart} />
              ))}
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <PackageOpen className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-800">Produk tidak ditemukan</p>
              <p className="mt-1 text-xs text-slate-500">Coba ubah kata kunci pencarian atau pilih kategori lain.</p>
              <button type="button" onClick={() => { setSearch(''); setCategory('Semua'); }} className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700">
                Reset Filter
              </button>
            </div>
          )}
        </div>
      </div>

      <aside className={`mobile-cart-panel fixed inset-x-0 bottom-0 z-40 flex h-[min(90dvh,780px)] max-h-[90dvh] min-h-0 flex-col overflow-hidden rounded-t-2xl border-t border-slate-200 bg-white shadow-[0_-18px_55px_rgba(11,19,43,0.22)] transition-transform duration-300 ease-out xl:static xl:z-auto xl:h-full xl:max-h-none xl:rounded-none xl:border-l xl:border-t-0 xl:shadow-none ${cartOpen ? 'visible translate-y-0' : 'invisible translate-y-full xl:visible xl:translate-y-0'}`}>
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B132B] text-white"><ShoppingBag className="h-4 w-4" /></div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Keranjang Belanja</h2>
              <p className="text-[11px] text-slate-500">{totals.itemCount} barang dipilih</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => { setPendingResumeId(null); setHeldOpen(true); }} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-amber-50 hover:text-amber-800" aria-label="Daftar pesanan ditahan">
              <Clock className="h-3.5 w-3.5" />
              <span className="hidden min-[430px]:inline">Ditahan</span>
              {heldOrders.length > 0 && <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-bold text-amber-800">{heldOrders.length}</span>}
            </button>
            {cart.length > 0 && (
              <button type="button" onClick={clearCart} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-50">
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden min-[390px]:inline">Kosongkan</span>
              </button>
            )}
            <button type="button" aria-label="Tutup keranjang" onClick={() => setCartOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 xl:hidden">
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div className="border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoComplete="name"
                autoCapitalize="words"
                enterKeyHint="done"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                maxLength={80}
                placeholder="Nama pelanggan (opsional)"
                aria-label="Nama pelanggan"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-8 pr-3 text-xs font-semibold text-slate-700 outline-none transition placeholder:font-normal focus:border-blue-500 focus:bg-white"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleHoldOrder()}
              disabled={holding || !cart.length}
              title="Simpan pesanan tanpa membayar"
              aria-label="Simpan pesanan ditahan"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 transition hover:border-amber-300 hover:text-amber-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {holding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span className="hidden min-[390px]:inline">{holding ? 'Menyimpan…' : 'Simpan'}</span>
            </button>
          </div>
        </div>

        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <AnimatePresence initial={false}>
            {cart.map((item) => (
              <motion.div
                key={item.product.id}
                layout
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20, height: 0 }}
                transition={{ duration: 0.2 }}
                className="mb-2.5 flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 transition hover:border-slate-200"
              >
                <ProductImage src={item.product.image} alt={item.product.name} category={item.product.category} className="h-11 w-11 rounded-lg" iconClassName="text-[18px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-900">{item.product.name}</p>
                  {(() => {
                    const line = hitungItem(item.product, item.qty);
                    const hasDiscount = line.discount > 0;
                    const label = diskonLabel(item.product);
                    return (
                      <>
                        <p className="font-mono-num flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                          {hasDiscount ? (
                            <>
                              <span className="font-semibold text-rose-600">{rupiah(line.unitNet)}</span>
                              <span className="line-through">{rupiah(item.product.price)}</span>
                              {label && <span className="rounded bg-rose-50 px-1 py-0.5 text-[9.5px] font-bold text-rose-600">{label}</span>}
                            </>
                          ) : (
                            <span>{rupiah(item.product.price)}</span>
                          )}
                          <span>/ {item.product.unit}</span>
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
                            <button type="button" aria-label="Kurangi jumlah" onClick={() => setQty(item.product.id, item.qty - 1)} className="flex h-6 w-6 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100"><Minus className="h-3 w-3" /></button>
                            <span className="font-mono-num min-w-[26px] text-center text-xs font-bold text-slate-900">{item.qty}</span>
                            <button type="button" aria-label="Tambah jumlah" disabled={maxReached(item.product.stock, item.qty)} onClick={() => setQty(item.product.id, item.qty + 1)} className="flex h-6 w-6 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"><Plus className="h-3 w-3" /></button>
                          </div>
                          <div className="text-right">
                            <span className="font-mono-num block text-xs font-extrabold text-slate-900">{rupiah(line.total)}</span>
                            {line.discount > 0 && <span className="font-mono-num block text-[10px] font-semibold text-rose-500">Hemat {rupiah(line.discount)}</span>}
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
                <button type="button" onClick={() => removeFromCart(item.product.id)} className="self-start rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600" title="Hapus item" aria-label={`Hapus ${item.product.name}`}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>

          {lastTransaction && (
            lastPending ? (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5">
                <div className="flex items-center gap-2 text-[11.5px] font-bold text-amber-800"><Clock className="h-4 w-4" /> Menunggu verifikasi QRIS</div>
                <div className="mt-1 text-[10.5px] text-amber-800/80">{lastTransaction.invoice} · {rupiah(lastTransaction.total)}</div>
                <p className="mt-1 text-[10.5px] leading-relaxed text-amber-800/80">Stok belum dikurangi. Tekan verifikasi setelah dana QRIS diterima.</p>
                <div className="mt-2.5 flex gap-2">
                  <button type="button" onClick={() => setConfirmVerifyOpen(true)} disabled={verifying} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-600 py-2 text-[11px] font-bold text-white transition hover:bg-amber-700 disabled:opacity-60">
                    {verifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />} {verifying ? 'Memverifikasi…' : 'Verifikasi QRIS'}
                  </button>
                  <button type="button" onClick={() => setReceiptOpen(true)} className="flex items-center justify-center gap-1 rounded-lg bg-white px-2.5 py-2 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100" title="Lihat struk sementara">
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5">
                <div className="flex items-center gap-2 text-[11.5px] font-bold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Transaksi terakhir berhasil</div>
                <div className="mt-1 text-[10.5px] text-emerald-700/80">{lastTransaction.invoice} · {rupiah(lastTransaction.total)}</div>
                <button type="button" onClick={() => setReceiptOpen(true)} className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white py-2 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100">
                  <Printer className="h-3.5 w-3.5" /> Lihat & Cetak Struk <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )
          )}

          {!cart.length && (
            <div className="flex h-full min-h-[170px] flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><ShoppingBag className="h-7 w-7" /></div>
              <p className="mt-3 text-xs font-bold text-slate-800">Keranjang masih kosong</p>
              <p className="mt-1 max-w-[220px] text-[11px] leading-relaxed text-slate-500">Klik kartu produk di sebelah kiri untuk menambahkan pesanan ke keranjang.</p>
            </div>
          )}
        </div>

        <div className="scroll-thin max-h-[58dvh] shrink-0 overflow-y-auto border-t border-slate-200/80 bg-slate-50/70 px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3.5 xl:max-h-none xl:pb-4">
          <div className="space-y-1.5 text-[11.5px]">
            <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="font-mono-num font-semibold text-slate-800">{rupiah(totals.subtotal)}</span></div>
            {totals.discountAmount > 0 && (
              <div className="flex items-center justify-between gap-2 text-slate-500">
                <span className="flex items-center gap-1"><Percent className="h-3 w-3" /> Diskon Produk</span>
                <span className="font-mono-num font-semibold text-rose-500">-{rupiah(totals.discountAmount)}</span>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-end justify-between gap-2 border-t border-dashed border-slate-300 pt-3">
            <div>
              <div className="text-[11px] font-semibold text-slate-500">Total Pembayaran</div>
            </div>
            <div className="font-mono-num truncate text-[22px] font-extrabold tracking-tight text-slate-950">{rupiah(totals.total)}</div>
          </div>

          <div className={`mt-3 grid gap-2 ${qrisEnabled ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <button
              type="button"
              onClick={() => setPaymentMethod('Tunai')}
              aria-pressed={paymentMethod === 'Tunai'}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[11.5px] font-bold transition ${
                paymentMethod === 'Tunai' ? 'border-blue-500 bg-blue-50 text-blue-800 ring-2 ring-blue-500/10' : 'border-slate-200 bg-white text-slate-500 hover:border-blue-300'
              }`}
            >
              <Banknote className="h-4 w-4" /> Tunai
            </button>
            {qrisEnabled && (
              <button
                type="button"
                onClick={() => setPaymentMethod('QRIS')}
                aria-pressed={paymentMethod === 'QRIS'}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[11.5px] font-bold transition ${
                  paymentMethod === 'QRIS' ? 'border-blue-500 bg-blue-50 text-blue-800 ring-2 ring-blue-500/10' : 'border-slate-200 bg-white text-slate-500 hover:border-blue-300'
                }`}
              >
                <QrCode className="h-4 w-4" /> QRIS
              </button>
            )}
          </div>

          {isCash ? (
            <>
              <div className="mt-3 flex items-center gap-2">
                <span className="shrink-0 text-[10.5px] font-semibold text-slate-500">Uang di laci / diterima</span>
                <div className="relative ml-auto">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Rp</span>
                  <input type="text" inputMode="numeric" enterKeyHint="done" aria-label="Uang tunai diterima" value={cashReceived ? angka(cashReceived) : ''} onChange={(e) => setCashReceived(Math.min(parseRibuan(e.target.value), MAX_CASH))} placeholder="0" className="no-spinner input input-prefix-sm font-mono-num h-9 w-[138px] text-right text-xs font-bold" />
                </div>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setCashReceived(totals.total)} className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:text-blue-700">Uang pas</button>
                {[20000, 50000, 100000].filter((v) => v >= totals.total || totals.total === 0).slice(0, 3).map((v) => (
                  <button key={v} type="button" onClick={() => setCashReceived(v)} className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:text-blue-700">{rupiah(v)}</button>
                ))}
              </div>
              {cashReceived > 0 && (
                <div aria-live="polite" className={`mt-2 flex justify-between rounded-xl px-3 py-1.5 text-[11px] font-bold ${cashShort ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'}`}>
                  <span>{cashShort ? 'Uang kurang' : 'Kembalian'}</span>
                  <span className="font-mono-num">{rupiah(cashShort ? totals.total - cashReceived : change)}</span>
                </div>
              )}
            </>
          ) : (
            <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5 text-[11px] text-blue-800">
              <div className="flex items-center gap-1.5 font-bold"><QrCode className="h-4 w-4" /> QRIS Manual</div>
              <p className="mt-1 leading-relaxed text-blue-700/80">Tunjukkan QRIS toko lalu tekan Bayar. Transaksi menunggu verifikasi; stok dan laporan baru berkurang setelah Anda memverifikasi dana masuk.</p>
            </div>
          )}

          <div className="mt-3.5 flex gap-2">
            <button type="button" onClick={handleReviewPayment} disabled={saving} className="btn-primary flex flex-[1.6] items-center justify-center gap-2 py-2.5 text-xs disabled:opacity-60">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />} {saving ? 'Memproses…' : 'Bayar'}
            </button>
            <button type="button" onClick={() => { if (lastTransaction) setReceiptOpen(true); else showToast({ type: 'info', title: 'Belum ada struk', message: 'Simpan transaksi terlebih dahulu untuk mencetak struk.' }); }} className="btn-ghost flex items-center justify-center gap-1.5 px-3 text-[11.5px]">
              <Printer className="h-4 w-4" /> <span className="hidden min-[390px]:inline">Cetak Struk</span>
            </button>
          </div>
        </div>
      </aside>

      {cartOpen && (
        <button type="button" aria-label="Tutup keranjang" onClick={() => setCartOpen(false)} className="fixed inset-0 z-30 bg-[#0B132B]/40 backdrop-blur-[1px] xl:hidden" />
      )}
      <button
        type="button"
        onClick={() => setCartOpen(true)}
        aria-expanded={cartOpen}
        className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-20 flex min-h-[58px] items-center justify-between rounded-2xl bg-[#0B132B] px-4 text-white shadow-[0_12px_30px_rgba(11,19,43,0.28)] transition hover:bg-[#132248] xl:hidden"
      >
        <span className="flex min-w-0 items-center gap-3 text-left">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10"><ShoppingBag className="h-4 w-4" /></span>
          <span className="min-w-0">
            <span className="block text-xs font-bold">Lihat Keranjang</span>
            <span className="block truncate text-[10px] text-white/60">{totals.itemCount} item · {cart.length} produk</span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className="font-mono-num text-[13px] font-extrabold">{rupiah(totals.total)}</span>
          <ChevronRight className="h-4 w-4" />
        </span>
      </button>
      <Modal
        open={heldOpen}
        onClose={() => {
          if (busyHeldId !== null) return;
          setHeldOpen(false);
          setPendingResumeId(null);
        }}
        title="Pesanan Ditahan"
        subtitle="Pesanan belum dibayar yang tersimpan di database"
        width={480}
      >
        {heldOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><Clock className="h-6 w-6" /></div>
            <p className="mt-3 text-xs font-bold text-slate-800">Belum ada pesanan ditahan</p>
            <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-slate-500">Isi keranjang lalu tekan Simpan agar pesanan bisa dibuka lagi nanti.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {heldOrders.map((order) => {
              const itemCount = order.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
              const time = formatHeldTime(order.created_at);
              const busy = busyHeldId === order.id;
              return (
                <div key={order.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-xs font-bold text-slate-900">{order.customer_name}</p>
                        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-bold text-amber-800">Ditahan</span>
                      </div>
                      <p className="mt-0.5 text-[10.5px] text-slate-500">#{order.id} · {itemCount} barang · {order.payment_method}{time ? ` · ${time}` : ''}</p>
                    </div>
                    <span className="font-mono-num shrink-0 text-xs font-extrabold text-slate-900">{rupiah(order.total)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1 text-[10.5px] text-slate-600">
                    {order.items.map((item, idx) => (
                      <span key={`${order.id}-${item.product_id}-${idx}`} className="rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200">{item.name} × {item.qty}</span>
                    ))}
                  </div>
                  {pendingResumeId === order.id ? (
                    <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[10.5px] leading-relaxed text-amber-800">
                      Keranjang saat ini berisi {totals.itemCount} barang. Membuka pesanan ini akan mengganti isi keranjang.
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => void resumeHeldOrder(order)} disabled={busyHeldId !== null} className="btn-primary flex-1 px-3 py-2 text-[11px] disabled:opacity-60">{busy ? 'Membuka…' : 'Ganti & Buka'}</button>
                        <button type="button" onClick={() => setPendingResumeId(null)} disabled={busyHeldId !== null} className="btn-ghost px-3 py-2 text-[11px] disabled:opacity-60">Batal</button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" onClick={() => requestResumeHeldOrder(order)} disabled={busyHeldId !== null} className="btn-primary flex-1 px-3 py-2 text-[11px] disabled:opacity-60">{busy ? 'Membuka…' : 'Buka Pesanan'}</button>
                      <button type="button" onClick={() => void handleDeleteHeldOrder(order)} disabled={busyHeldId !== null} aria-label={`Hapus pesanan ditahan ${order.customer_name}`} className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-2.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60">
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Modal>
      <Modal
        open={confirmPayOpen}
        onClose={() => { if (!saving) setConfirmPayOpen(false); }}
        title="Konfirmasi Pembayaran"
        subtitle="Periksa pesanan sebelum menyimpan transaksi"
        width={440}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmPayOpen(false)} disabled={saving} className="btn-ghost px-4 disabled:opacity-60">Kembali</button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className="btn-primary flex items-center gap-2 px-4 text-xs disabled:opacity-60">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {saving ? 'Memproses…' : 'Konfirmasi & Bayar'}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
            {cart.map((item) => {
              const line = hitungItem(item.product, item.qty);
              return (
                <div key={item.product.id} className="flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-800">{item.product.name}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500">
                      <span>{item.qty} ×</span>
                      {line.discount > 0 ? (
                        <>
                          <span className="line-through">{rupiah(item.product.price)}</span>
                          <span className="font-semibold text-rose-600">{rupiah(line.unitNet)}</span>
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-600">{diskonLabel(item.product)}</span>
                        </>
                      ) : (
                        <span>{rupiah(item.product.price)}</span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 font-mono-num font-semibold text-slate-800">{rupiah(line.total)}</div>
                </div>
              );
            })}
          </div>
          <div className="space-y-1.5 border-t border-dashed border-slate-200 pt-3 text-xs">
            <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="font-mono-num font-semibold text-slate-700">{rupiah(totals.subtotal)}</span></div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-slate-500"><span>Diskon Produk</span><span className="font-mono-num font-semibold text-rose-600">-{rupiah(totals.discountAmount)}</span></div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900"><span>Total</span><span className="font-mono-num">{rupiah(totals.total)}</span></div>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs">
            <div className="flex justify-between"><span className="text-slate-500">Metode</span><span className="font-semibold text-slate-800">{paymentMethod}</span></div>
            {isCash ? (
              <>
                <div className="mt-1.5 flex justify-between"><span className="text-slate-500">Uang diterima</span><span className="font-mono-num font-semibold text-slate-800">{rupiah(cashReceived)}</span></div>
                <div className="mt-1.5 flex justify-between"><span className="text-slate-500">Kembalian</span><span className="font-mono-num font-bold text-emerald-700">{rupiah(change)}</span></div>
              </>
            ) : (
              <p className="mt-1.5 leading-relaxed text-slate-500">QRIS diverifikasi manual kasir. Stok belum dikurangi sampai dana QRIS diterima dan diverifikasi.</p>
            )}
          </div>
        </div>
      </Modal>
      <Modal
        open={confirmVerifyOpen}
        onClose={() => { if (!verifying) setConfirmVerifyOpen(false); }}
        title="Verifikasi Pembayaran QRIS?"
        subtitle={lastTransaction?.invoice}
        width={420}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmVerifyOpen(false)} disabled={verifying} className="btn-ghost px-4 disabled:opacity-60">Batal</button>
            <button type="button" onClick={() => void handleVerifyLast()} disabled={verifying} className="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-amber-700 disabled:opacity-60">
              {verifying ? 'Memverifikasi…' : 'Ya, Dana Sudah Diterima'}
            </button>
          </div>
        }
      >
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><ShieldCheck className="h-5 w-5" /></span>
          <p className="text-xs leading-relaxed text-slate-600">
            Pastikan dana QRIS sebesar <b className="text-slate-900">{lastTransaction ? rupiah(lastTransaction.total) : '-'}</b> sudah masuk. Setelah diverifikasi, pembayaran dianggap lunas dan stok produk dikurangi. Tindakan ini tidak dapat dibatalkan dari kasir.
          </p>
        </div>
      </Modal>
      <ReceiptModal open={receiptOpen} onClose={() => setReceiptOpen(false)} transaction={lastTransaction} />
    </div>
  );
}
