import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, SlidersHorizontal, ShoppingCart, Trash2, Plus, Minus, Banknote, QrCode, CreditCard, Save, Printer, X, CheckCircle2, Loader2, Percent, ChevronRight, PackageOpen } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { api } from '../lib/api';
import { hitungTotal, rupiah, timeNow, todayISO } from '../lib/format';
import type { PaymentMethod, Product, Transaction } from '../lib/types';
import ProductCard from '../components/ProductCard';
import ReceiptModal from '../components/ReceiptModal';

const METHODS: { key: PaymentMethod; icon: typeof Banknote; desc: string }[] = [
  { key: 'Tunai', icon: Banknote, desc: 'Uang tunai' },
  { key: 'QRIS', icon: QrCode, desc: 'Scan QR' },
  { key: 'Transfer', icon: CreditCard, desc: 'Rekening' },
];

export default function Kasir() {
  const {
    products, categories, settings, connection, cart, addToCart, setQty, removeFromCart, clearCart,
    discountPct, setDiscountPct, paymentMethod, setPaymentMethod, cashReceived, setCashReceived,
    showToast, refresh, lastTransaction, setLastTransaction,
  } = usePos();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [saving, setSaving] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [customerName, setCustomerName] = useState('Pelanggan Umum');
  const [cartOpen, setCartOpen] = useState(false);

  const filtered = useMemo(() => products.filter((p) =>
    (category === 'Semua' || p.category === category) &&
    p.name.toLowerCase().includes(search.toLowerCase())
  ), [products, category, search]);

  const totals = hitungTotal(cart, discountPct, settings.tax_rate);
  const change = paymentMethod === 'Tunai' && cashReceived > 0 ? Math.max(0, cashReceived - totals.total) : 0;
  const cashShort = paymentMethod === 'Tunai' && cashReceived > 0 && cashReceived < totals.total;

  const handleSave = async () => {
    if (!cart.length) { showToast({ type: 'error', title: 'Keranjang kosong', message: 'Tambahkan minimal satu produk terlebih dahulu.' }); return; }
    if (cashShort) { showToast({ type: 'error', title: 'Uang tunai kurang', message: `Kurang ${rupiah(totals.total - cashReceived)}.` }); return; }
    setSaving(true);
    try {
      const status = connection === 'offline' ? 'Tersimpan Lokal' : 'Menunggu Sinkronisasi';
      const created = await api<Transaction>('transactions', {
        method: 'POST',
        body: JSON.stringify({
          customer_name: customerName.trim() || 'Pelanggan Umum',
          items: cart.map((i) => ({ product_id: i.product.id, name: i.product.name, price: i.product.price, qty: i.qty, image: i.product.image, category: i.product.category })),
          subtotal: totals.subtotal, discount: totals.discountAmount, tax: totals.tax, total: totals.total,
          payment_method: paymentMethod, status,
          cash_received: paymentMethod === 'Tunai' ? cashReceived : 0,
          change_amount: change,
          trx_date: todayISO(), trx_time: timeNow(),
        }),
      });
      await Promise.all(cart.map((i) => api('products', { method: 'PUT', body: JSON.stringify({ id: i.product.id, stock: Math.max(0, i.product.stock - i.qty) }) })));
      await refresh();
      setLastTransaction(created);
      clearCart();
      showToast({
        type: 'success',
        title: connection === 'offline' ? 'Transaksi tersimpan lokal' : 'Transaksi berhasil disimpan',
        message: `${created.invoice} · ${rupiah(created.total)}${connection === 'offline' ? ' · akan disinkronkan saat online' : ''}`,
      });
      if (connection === 'online') {
        window.setTimeout(async () => {
          try {
            await api('transactions', { method: 'PUT', body: JSON.stringify({ id: created.id, status: 'Tersinkronisasi' }) });
            await refresh();
            setLastTransaction((prev) => (prev && prev.id === created.id ? { ...prev, status: 'Tersinkronisasi' } : prev));
          } catch { /* status remains pending */ }
        }, 2400);
      }
    } catch (e) {
      showToast({ type: 'error', title: 'Gagal menyimpan transaksi', message: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative grid h-full min-h-0 grid-cols-1 overflow-hidden xl:grid-cols-[minmax(0,1fr)_356px]">
      {/* Catalog */}
      <div className="scroll-thin flex min-h-0 flex-col overflow-y-auto bg-[#F7F9FC] px-3 pb-[calc(88px+env(safe-area-inset-bottom))] pt-4 sm:px-4 sm:pt-5 xl:px-5 xl:pb-5 2xl:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#101C34]">Katalog Produk</h2>
            <p className="mt-0.5 text-[11.5px] text-slate-400">{filtered.length} produk tersedia · klik produk untuk menambah ke keranjang</p>
          </div>
          <div className="relative w-full max-w-full sm:w-[260px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama produk…" className="input h-9 pl-9 pr-8 text-[12px]" />
            {search && <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"><X size={13} /></button>}
          </div>
        </div>

        <div className="scroll-thin mt-4 flex shrink-0 items-center gap-2 overflow-x-auto pb-1">
          <SlidersHorizontal size={14} className="shrink-0 text-slate-400" />
          {['Semua', ...categories.map((c) => c.name)].map((c) => (
            <button key={c} onClick={() => setCategory(c)} className={`shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition-all ${category === c ? 'border-[var(--accent)] bg-[var(--accent)] text-white shadow-[0_4px_12px_rgba(37,99,235,0.22)]' : 'border-[#E4E9F1] bg-white text-slate-500 hover:border-slate-300'}`}>
              {c}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 pb-4 sm:grid-cols-3 sm:gap-3 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((p, i) => <ProductCard key={p.id} product={p} index={i} inCart={cart.find((c) => c.product.id === p.id)?.qty || 0} onAdd={addToCart} />)}
        </div>
        {!filtered.length && (
          <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <PackageOpen size={38} className="text-slate-300" />
            <div className="mt-3 text-[13px] font-semibold text-slate-600">Produk tidak ditemukan</div>
            <div className="mt-1 text-[11.5px] text-slate-400">Coba kata kunci atau kategori lain.</div>
            <button onClick={() => { setSearch(''); setCategory('Semua'); }} className="mt-3 text-[11.5px] font-semibold text-[var(--accent)]">Reset filter</button>
          </div>
        )}
      </div>

      {/* Cart */}
      <div className={`fixed inset-x-0 bottom-0 z-40 flex h-[min(88dvh,760px)] max-h-[88dvh] min-h-0 flex-col overflow-hidden rounded-t-[22px] border-t border-[#E9EDF4] bg-white shadow-[0_-18px_55px_rgba(12,27,54,0.18)] transition-transform duration-300 ease-out xl:static xl:z-auto xl:h-full xl:max-h-none xl:rounded-none xl:border-l xl:border-t-0 xl:shadow-none xl:translate-y-0 mobile-cart-panel ${cartOpen ? 'visible translate-y-0' : 'invisible translate-y-full xl:visible'}` }>
        <div className="flex shrink-0 items-center justify-between border-b border-[#EEF1F6] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#EAF1FF] text-[var(--accent)]"><ShoppingCart size={17} /></span>
            <div>
              <h2 className="text-[14px] font-bold text-[#101C34]">Keranjang</h2>
              <p className="text-[10.5px] text-slate-400">{totals.itemCount} item · {cart.length} produk</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
          {cart.length > 0 && <button onClick={clearCart} className="flex min-h-9 items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:bg-red-50 hover:text-red-600"><Trash2 size={13} /> Kosongkan</button>}
          <button type="button" aria-label="Tutup keranjang" onClick={() => setCartOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-[10px] text-slate-400 hover:bg-slate-100 xl:hidden"><X size={18} /></button>
          </div>
        </div>

        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4">
          <AnimatePresence initial={false}>
            {cart.map((item) => (
              <motion.div key={item.product.id} layout initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24, height: 0 }} transition={{ duration: 0.22 }} className="mb-2.5 flex gap-2.5 rounded-[13px] border border-[#F0F3F8] p-2.5">
                <img src={item.product.image} alt="" className="h-[52px] w-[52px] shrink-0 rounded-[10px] object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-1">
                    <div className="line-clamp-2 text-[11.5px] font-bold leading-tight text-[#101C34]">{item.product.name}</div>
                    <button onClick={() => removeFromCart(item.product.id)} className="shrink-0 text-slate-300 transition hover:text-red-500"><X size={14} /></button>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="num text-[11.5px] font-bold text-[var(--accent)]">{rupiah(item.product.price * item.qty)}</span>
                    <div className="flex items-center gap-1 rounded-[8px] border border-[#E9EDF4] p-0.5">
                      <button onClick={() => setQty(item.product.id, item.qty - 1)} className="flex h-5 w-5 items-center justify-center rounded-[6px] text-slate-500 transition hover:bg-slate-100"><Minus size={11} /></button>
                      <span className="num w-5 text-center text-[11px] font-bold text-[#101C34]">{item.qty}</span>
                      <button onClick={() => setQty(item.product.id, item.qty + 1)} className="flex h-5 w-5 items-center justify-center rounded-[6px] text-slate-500 transition hover:bg-slate-100"><Plus size={11} /></button>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {lastTransaction && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-3 rounded-[13px] border border-emerald-100 bg-emerald-50/60 p-3.5">
              <div className="flex items-center gap-2 text-[11.5px] font-bold text-emerald-700"><CheckCircle2 size={15} /> Transaksi terakhir berhasil</div>
              <div className="mt-1 text-[10.5px] text-emerald-700/80">{lastTransaction.invoice} · {rupiah(lastTransaction.total)}</div>
              <button onClick={() => setReceiptOpen(true)} className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-[9px] bg-white py-2 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100">
                <Printer size={13} /> Lihat & Cetak Struk <ChevronRight size={13} />
              </button>
            </motion.div>
          )}

          {!cart.length && (
            <div className="flex min-h-[190px] flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-[20px] bg-[#F3F6FB]"><ShoppingCart size={28} className="text-slate-300" /></div>
              <div className="mt-3 text-[12.5px] font-bold text-slate-600">Keranjang masih kosong</div>
              <p className="mt-1 max-w-[200px] text-[11px] leading-relaxed text-slate-400">Pilih produk dari katalog di sebelah kiri untuk memulai transaksi.</p>
            </div>
          )}
        </div>

        <div className="scroll-thin max-h-[58dvh] shrink-0 overflow-y-auto border-t border-[#EEF1F6] bg-[#FBFCFE] px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3.5 sm:px-5 xl:max-h-none xl:overflow-visible xl:pb-4">
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Nama pelanggan (opsional)" className="input mb-3 h-8 text-[11.5px]" />

          <div className="space-y-1.5 text-[11.5px]">
            <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="num font-semibold text-[#101C34]">{rupiah(totals.subtotal)}</span></div>
            <div className="flex items-center justify-between text-slate-500">
              <span className="flex items-center gap-1"><Percent size={12} /> Diskon</span>
              <div className="flex items-center gap-1.5">
                {[0, 5, 10].map((d) => (
                  <button key={d} onClick={() => setDiscountPct(d)} className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition ${discountPct === d ? 'bg-[var(--accent)] text-white' : 'bg-white text-slate-400 ring-1 ring-[#E9EDF4] hover:text-slate-600'}`}>{d}%</button>
                ))}
                <input type="number" min={0} max={100} value={discountPct} onChange={(e) => setDiscountPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} className="no-spinner w-9 rounded-md border border-[#E9EDF4] bg-white px-1 py-0.5 text-center text-[10.5px] font-bold text-[#101C34] outline-none focus:border-[var(--accent)]" />
                <span className="num w-[62px] text-right font-semibold text-red-500">-{rupiah(totals.discountAmount)}</span>
              </div>
            </div>
            <div className="flex justify-between text-slate-500"><span>PPN {settings.tax_rate}%</span><span className="num font-semibold text-[#101C34]">{rupiah(totals.tax)}</span></div>
          </div>

          <div className="mt-3 flex items-end justify-between border-t border-dashed border-[#DDE4EF] pt-3">
            <div><div className="text-[11px] font-semibold text-slate-500">Total Pembayaran</div><div className="text-[10px] text-slate-400">Termasuk pajak</div></div>
            <div className="num text-[22px] font-extrabold tracking-[-0.04em] text-[#101C34]">{rupiah(totals.total)}</div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {METHODS.map((m) => {
              const Icon = m.icon;
              const active = paymentMethod === m.key;
              return (
                <button key={m.key} onClick={() => { setPaymentMethod(m.key); setCashReceived(0); }} className={`flex flex-col items-center gap-1 rounded-[11px] border py-2 transition ${active ? 'border-[var(--accent)] bg-[#EAF1FF] text-[var(--accent)]' : 'border-[#E9EDF4] bg-white text-slate-500 hover:border-slate-300'}`}>
                  <Icon size={16} />
                  <span className="text-[10.5px] font-bold">{m.key}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence>
            {paymentMethod === 'Tunai' && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[10.5px] font-semibold text-slate-500">Uang Diterima</span>
                  <input type="number" min={0} value={cashReceived || ''} onChange={(e) => setCashReceived(Number(e.target.value) || 0)} placeholder="0" className="no-spinner input num ml-auto h-8 w-[130px] text-right text-[12px] font-bold" />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button onClick={() => setCashReceived(totals.total)} className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-slate-500 ring-1 ring-[#E9EDF4] hover:text-[var(--accent)]">Uang pas</button>
                  {[20000, 50000, 100000].filter((v) => v >= totals.total || totals.total === 0).slice(0, 3).map((v) => (
                    <button key={v} onClick={() => setCashReceived(v)} className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-slate-500 ring-1 ring-[#E9EDF4] hover:text-[var(--accent)]">{rupiah(v)}</button>
                  ))}
                </div>
                {cashReceived > 0 && (
                  <div className={`mt-2 flex justify-between rounded-[9px] px-2.5 py-1.5 text-[11px] font-bold ${cashShort ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
                    <span>{cashShort ? 'Uang kurang' : 'Kembalian'}</span><span className="num">{rupiah(cashShort ? totals.total - cashReceived : change)}</span>
                  </div>
                )}
              </motion.div>
            )}
            {paymentMethod !== 'Tunai' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 flex items-center gap-2 rounded-[9px] bg-slate-50 px-2.5 py-2 text-[10.5px] text-slate-500">
                <QrCode size={14} className="text-[var(--accent)]" /> {paymentMethod === 'QRIS' ? 'Tampilkan kode QRIS kepada pelanggan (simulasi).' : 'Konfirmasi transfer pelanggan sebelum menyimpan (simulasi).'}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-3.5 flex gap-2">
            <button onClick={handleSave} disabled={saving} className="btn-primary flex flex-[1.6] items-center justify-center gap-2 py-2.5 text-[12px] disabled:opacity-60">
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {saving ? 'Menyimpan…' : 'Simpan Transaksi'}
            </button>
            <button onClick={() => { if (lastTransaction) setReceiptOpen(true); else showToast({ type: 'info', title: 'Belum ada struk', message: 'Simpan transaksi terlebih dahulu untuk mencetak struk.' }); }} className="btn-ghost flex items-center justify-center gap-1.5 px-3 text-[11.5px]">
              <Printer size={15} /> Cetak Struk
            </button>
          </div>
        </div>
      </div>

      <>
        {cartOpen && <button type="button" aria-label="Tutup keranjang" onClick={() => setCartOpen(false)} className="fixed inset-0 z-30 bg-[#0C1B36]/35 backdrop-blur-[1px] xl:hidden" />}
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-20 flex min-h-[58px] items-center justify-between rounded-[16px] bg-[#0C1B36] px-4 text-white shadow-[0_12px_30px_rgba(12,27,54,0.25)] transition hover:bg-[#132A52] xl:hidden"
        >
          <span className="flex items-center gap-3 text-left">
            <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-white/10"><ShoppingCart size={17} /></span>
            <span><span className="block text-[12px] font-bold">Lihat Keranjang</span><span className="block text-[10px] text-white/60">{totals.itemCount} item · {cart.length} produk</span></span>
          </span>
          <span className="flex items-center gap-2"><span className="num text-[13px] font-extrabold">{rupiah(totals.total)}</span><ChevronRight size={17} /></span>
        </button>
      </>
      <ReceiptModal open={receiptOpen} onClose={() => setReceiptOpen(false)} transaction={lastTransaction} />
    </div>
  );
}
