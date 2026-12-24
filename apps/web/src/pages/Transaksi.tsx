import { useCallback, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Download, Eye, Loader2, Lock, Printer, ReceiptText, Search, ShieldCheck, ShoppingBag, Trash2, Wallet } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import ProductImage from '../components/ProductImage';
import { downloadCSV, supabase } from '../lib/api';
import { angka, diskonLabel, formatTanggal, isProPlan, isoDateOffset, itemNetTotal, makeIdempotencyKey, rupiah, todayISO } from '../lib/format';
import type { Transaction } from '../lib/types';
import Modal from '../components/Modal';
import ReceiptModal from '../components/ReceiptModal';
import StatusBadge from '../components/StatusBadge';

export default function Transaksi() {
  const { transactions, settings, profile, refresh, showToast, showError, access, verifyQrisPayment } = usePos();
  const isPro = isProPlan(access?.tenant?.plan);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<'semua' | 'hari_ini' | 'kemarin' | 'bulan_ini' | 'custom'>('semua');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [receipt, setReceipt] = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [upsellOpen, setUpsellOpen] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState<Transaction | null>(null);
  const [verifying, setVerifying] = useState(false);
  const verifyKeyRef = useRef<string | null>(null);

  const today = todayISO();
  const customRangeInvalid = period === 'custom' && (!startDate || !endDate || startDate > endDate);
  const periodInRange = useCallback((t: Transaction) => {
    if (period === 'semua') return true;
    if (period === 'hari_ini') return t.trx_date === today;
    if (period === 'kemarin') return t.trx_date === isoDateOffset(1);
    if (period === 'bulan_ini') {
      const now = new Date(`${today}T12:00:00+07:00`);
      const firstOfMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;
      return t.trx_date >= firstOfMonth && t.trx_date <= today;
    }
    if (period === 'custom') {
      if (!startDate || !endDate || startDate > endDate) return false;
      return t.trx_date >= startDate && t.trx_date <= endDate;
    }
    return true;
  }, [period, today, startDate, endDate]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (!periodInRange(t)) return false;
      return !q || t.invoice.toLowerCase().includes(q) || t.customer_name.toLowerCase().includes(q) || t.items.some((i) => i.name.toLowerCase().includes(q));
    });
  }, [transactions, search, periodInRange]);

  const counts = useMemo(() => {
    const paid = transactions.filter((t) => t.payment_status !== 'menunggu');
    return {
      total: paid.length,
      items: paid.reduce((s, t) => s + t.items.reduce((sum, it) => sum + it.qty, 0), 0),
      revenue: paid.reduce((s, t) => s + t.total, 0),
      today: paid.filter((t) => t.trx_date === today).length,
    };
  }, [transactions, today]);
  const pendingCount = useMemo(() => transactions.filter((t) => t.payment_status === 'menunggu').length, [transactions]);

  const openVerify = (trx: Transaction) => {
    if (verifyTarget?.id !== trx.id) verifyKeyRef.current = null;
    setVerifyTarget(trx);
  };

  const handleVerify = async () => {
    if (!verifyTarget || verifying) return;
    setVerifying(true);
    try {
      const key = verifyKeyRef.current ?? makeIdempotencyKey();
      verifyKeyRef.current = key;
      const verified = await verifyQrisPayment(verifyTarget.id, key);
      verifyKeyRef.current = null;
      setVerifyTarget(null);
      if (detail?.id === verified.id) setDetail(verified);
      showToast({
        type: 'success',
        title: 'Pembayaran QRIS terverifikasi',
        message: `${verified.invoice} · ${rupiah(verified.total)}. Stok produk sudah dikurangi.`,
      });
    } catch (e) { showError('Verifikasi QRIS gagal', e); }
    finally { setVerifying(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const { error: deleteError } = await supabase.from('transactions').delete().eq('id', deleteTarget.id);
      if (deleteError) throw deleteError;
      await refresh(true);
      setDetail(null);
      setDeleteTarget(null);
      showToast({ type: 'success', title: 'Transaksi dihapus', message: deleteTarget.payment_status === 'menunggu' ? `${deleteTarget.invoice} yang menunggu verifikasi berhasil dihapus.` : `${deleteTarget.invoice} berhasil dihapus dari riwayat. Stok tidak dikembalikan.` });
    } catch (e) { showError('Gagal menghapus transaksi', e); }
    finally { setDeleting(false); }
  };

  const exportCSV = () => {
    if (!isPro) { setUpsellOpen(true); return; }
    downloadCSV('nuvora-transaksi.csv', [
      ['No Struk', 'Tanggal', 'Jam', 'Pelanggan', 'Metode', 'Subtotal', 'Diskon', 'Total', 'Status', 'Status Pembayaran'],
      ...filtered.map((t) => [t.invoice, t.trx_date, t.trx_time, t.customer_name, t.payment_method, t.subtotal, t.discount, t.total, t.status, t.payment_status === 'lunas' ? 'Lunas' : 'Menunggu verifikasi']),
    ]);
    showToast({ type: 'success', title: 'CSV diekspor', message: `${filtered.length} transaksi berhasil diunduh.` });
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6">
      <div className="space-y-5">
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Riwayat Transaksi</h2>
            <p className="mt-0.5 text-xs text-slate-500">Semua transaksi kasir tersimpan di server usaha Anda.</p>
          </div>
          <button type="button" onClick={exportCSV} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition ${isPro ? 'bg-blue-600 shadow-blue-600/20 hover:bg-blue-700' : 'bg-slate-900 hover:bg-slate-800'}`}>
            {isPro ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4 text-amber-300" />}
            <span>Ekspor CSV</span>
            {!isPro && <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-amber-300">PRO</span>}
          </button>
        </div>

        {pendingCount > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11.5px] text-amber-800">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed"><b>{pendingCount} transaksi QRIS menunggu verifikasi.</b> Transaksi tersebut belum dihitung dalam total penjualan dan item terjual. Buka Detail atau tombol Verifikasi setelah dana masuk.</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '60ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Transaksi Lunas</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><ReceiptText className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 text-2xl font-extrabold text-slate-950">{angka(counts.total)}</p>
          </div>
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '120ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Item Terjual (Lunas)</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><ShoppingBag className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 text-2xl font-extrabold text-slate-950">{angka(counts.items)}</p>
          </div>
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '180ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Total Penjualan</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Wallet className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 truncate text-xl font-extrabold text-slate-950 sm:text-2xl">{rupiah(counts.revenue)}</p>
          </div>
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '240ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Lunas Hari Ini</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><CheckCircle2 className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 text-2xl font-extrabold text-slate-950">{angka(counts.today)}</p>
          </div>
        </div>

        <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '280ms' }}>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1 basis-full sm:basis-[240px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                aria-label="Cari transaksi"
                maxLength={100}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor struk, nama pelanggan, atau produk..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <select
                value={period}
                onChange={(e) => {
                  const next = e.target.value as typeof period;
                  setPeriod(next);
                  if (next === 'custom' && (!startDate || !endDate)) {
                    setStartDate(isoDateOffset(6));
                    setEndDate(today);
                  }
                }}
                aria-label="Filter periode transaksi"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 sm:w-auto"
              >
                <option value="semua">Semua</option>
                <option value="hari_ini">Hari Ini</option>
                <option value="kemarin">Kemarin</option>
                <option value="bulan_ini">Bulan Ini</option>
                <option value="custom">Rentang Tanggal</option>
              </select>
              {period === 'custom' && (
                <div className="grid w-full grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:flex sm:w-auto sm:items-center">
                  <label className="flex min-w-0 flex-col gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Dari
                    <input
                      type="date"
                      aria-label="Tanggal mulai transaksi"
                      value={startDate}
                      max={endDate || today}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (!value) return;
                        setStartDate(value);
                        if (endDate && value > endDate) setEndDate(value);
                      }}
                      className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Sampai
                    <input
                      type="date"
                      aria-label="Tanggal akhir transaksi"
                      value={endDate}
                      min={startDate || undefined}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (!value) return;
                        setEndDate(value);
                        if (startDate && value < startDate) setStartDate(value);
                      }}
                      className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                    />
                  </label>
                </div>
              )}
            </div>
            <span className="ml-auto shrink-0 text-[11px] text-slate-400">Menampilkan <b className="text-slate-800">{filtered.length}</b> transaksi</span>
          </div>

          {customRangeInvalid && (
            <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11.5px] font-medium text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Tanggal mulai melebihi tanggal akhir. Pilih ulang rentang tanggal agar transaksi tampil.
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">No. Struk</th>
                  <th className="pb-3 pr-4">Waktu</th>
                  <th className="pb-3 pr-4">Pelanggan</th>
                  <th className="pb-3 pr-4">Ringkasan Item</th>
                  <th className="pb-3 pr-4">Metode</th>
                  <th className="pb-3 pr-4 text-right">Total</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((trx) => {
                  const totalQty = trx.items.reduce((sum, i) => sum + i.qty, 0);
                  const previewItems = trx.items.map((i) => `${i.name} (${i.qty})`).slice(0, 2).join(', ');
                  const extraItems = trx.items.length > 2 ? ` +${trx.items.length - 2} lainnya` : '';
                  return (
                    <tr key={trx.id} className="transition hover:bg-slate-50/80">
                      <td className="font-mono-num py-3.5 pr-4 font-bold text-slate-900">{trx.invoice}</td>
                      <td className="py-3.5 pr-4"><div className="tabular-nums text-slate-600">{formatTanggal(trx.trx_date)}</div><div className="tabular-nums text-[10px] text-slate-400">{trx.trx_time} WIB</div></td>
                      <td className="py-3.5 pr-4 font-semibold text-slate-800">{trx.customer_name}</td>
                      <td className="max-w-[230px] py-3.5 pr-4">
                        <p className="truncate font-medium text-slate-700">{previewItems || '-'}{extraItems}</p>
                        <p className="text-[11px] text-slate-400">{totalQty} item • Kasir: {settings.cashier_name}</p>
                      </td>
                      <td className="py-3.5 pr-4"><span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">{trx.payment_method}</span></td>
                      <td className="font-mono-num py-3.5 pr-4 text-right font-extrabold text-slate-900">{rupiah(trx.total)}</td>
                      <td className="py-3.5 pr-4"><StatusBadge status={trx.status} /></td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {trx.payment_status === 'menunggu' && (
                            <button type="button" aria-label={`Verifikasi QRIS ${trx.invoice}`} onClick={() => openVerify(trx)} className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-amber-600">
                              <ShieldCheck className="h-3 w-3" /><span>Verifikasi</span>
                            </button>
                          )}
                          <button type="button" aria-label={`Lihat detail ${trx.invoice}`} onClick={() => setDetail(trx)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
                            <Eye className="h-3 w-3" /><span>Detail</span>
                          </button>
                          <button type="button" aria-label={`Cetak struk ${trx.invoice}`} onClick={() => setReceipt(trx)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
                            <Printer className="h-3 w-3" /><span>Struk</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!filtered.length && (
                  <tr><td colSpan={8} className="py-10 text-center text-xs text-slate-500">{transactions.length ? 'Tidak ada transaksi yang cocok dengan pencarian.' : 'Belum ada transaksi. Transaksi dari halaman Kasir akan muncul di sini.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title="Detail Transaksi"
        subtitle={detail?.invoice}
        width={560}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            {profile?.role === 'owner' ? (
              <button type="button" onClick={() => { if (detail) { setDeleteTarget(detail); setDetail(null); } }} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold text-rose-600 transition hover:bg-rose-50">
                <Trash2 className="h-3.5 w-3.5" /> Hapus
              </button>
            ) : <span />}
            <div className="flex flex-wrap gap-2">
              {detail?.payment_status === 'menunggu' && (
                <button type="button" onClick={() => { const target = detail; setDetail(null); openVerify(target); }} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-600">
                  <ShieldCheck className="h-3.5 w-3.5" /> Verifikasi QRIS
                </button>
              )}
              <button type="button" onClick={() => setDetail(null)} className="btn-ghost px-4">Tutup</button>
              <button type="button" onClick={() => { if (detail) { setReceipt(detail); setDetail(null); } }} className="btn-primary px-4">Lihat Struk</button>
            </div>
          </div>
        }
      >
        {detail && (
          <div>
            <div className="grid grid-cols-2 gap-3">
              {[['Pelanggan', detail.customer_name], ['Waktu', `${formatTanggal(detail.trx_date)} · ${detail.trx_time}`], ['Metode', detail.payment_method], ['Status', detail.status]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 p-3">
                  <div className="text-[10px] font-medium text-slate-400">{k}</div>
                  <div className="mt-1 text-xs font-bold text-slate-900">{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-xs font-bold text-slate-900">Rincian Item</div>
            <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {detail.items.map((it, i) => {
                const net = itemNetTotal(it);
                const saved = Math.max(0, it.qty * it.price - net);
                const unitNet = it.qty > 0 ? net / it.qty : it.price;
                const label = diskonLabel(it);
                return (
                  <div key={i} className="flex items-center gap-3 p-2.5">
                    <ProductImage src={it.image} alt={it.name} category={it.category} className="h-9 w-9 rounded-lg" iconClassName="text-[15px]" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[11.5px] font-semibold text-slate-900">{it.name}</span>
                        {saved > 0 && label && <span className="shrink-0 rounded bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-600">{label}</span>}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {it.qty} x {saved > 0 ? (
                          <>
                            <span className="line-through">{rupiah(it.price)}</span>{' '}
                            <span className="font-semibold text-rose-600">{rupiah(unitNet)}</span>
                          </>
                        ) : rupiah(it.price)}{saved > 0 ? ` · hemat ${rupiah(saved)}` : ''}
                      </div>
                    </div>
                    <span className="font-mono-num text-[11.5px] font-bold text-slate-900">{rupiah(net)}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-[11.5px]">
              <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="font-mono-num font-semibold text-slate-800">{rupiah(detail.subtotal)}</span></div>
              {detail.discount > 0 && <div className="flex justify-between text-slate-500"><span>Diskon Produk</span><span className="font-mono-num font-semibold text-rose-500">-{rupiah(detail.discount)}</span></div>}
              {detail.tax > 0 && <div className="flex justify-between text-slate-500"><span>Pajak</span><span className="font-mono-num font-semibold text-slate-800">{rupiah(detail.tax)}</span></div>}
              <div className="flex justify-between border-t border-dashed border-slate-300 pt-2 text-[13px] font-bold text-slate-900"><span>Total</span><span className="font-mono-num">{rupiah(detail.total)}</span></div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!deleteTarget}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        title="Hapus Transaksi?"
        subtitle={deleteTarget?.invoice}
        width={440}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleting} className="btn-ghost px-4 disabled:opacity-60">Batal</button>
            <button type="button" onClick={() => void handleDelete()} disabled={deleting} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-60">{deleting ? 'Menghapus…' : 'Hapus Permanen'}</button>
          </div>
        }
      >
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-red-50 text-red-600"><AlertTriangle size={19} /></span>
          <div className="text-[12.5px] leading-relaxed text-slate-600">
            <p>Transaksi <b className="text-[#101C34]">{deleteTarget?.invoice}</b> beserta rincian itemnya akan dihapus permanen dari riwayat.</p>
            <p className="mt-2 font-semibold text-rose-700">Stok produk tidak dikembalikan oleh penghapusan riwayat.</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!verifyTarget}
        onClose={() => { if (!verifying) setVerifyTarget(null); }}
        title="Verifikasi Pembayaran QRIS?"
        subtitle={verifyTarget?.invoice}
        width={440}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setVerifyTarget(null)} disabled={verifying} className="btn-ghost px-4 disabled:opacity-60">Batal</button>
            <button type="button" onClick={() => void handleVerify()} disabled={verifying} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-amber-700 disabled:opacity-60">
              {verifying && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {verifying ? 'Memverifikasi…' : 'Ya, Dana Sudah Diterima'}
            </button>
          </div>
        }
      >
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><ShieldCheck size={19} /></span>
          <p className="text-xs leading-relaxed text-slate-600">
            Pastikan dana QRIS sebesar <b className="text-slate-900">{verifyTarget ? rupiah(verifyTarget.total) : '-'}</b> untuk pelanggan <b className="text-slate-900">{verifyTarget?.customer_name}</b> sudah masuk. Setelah diverifikasi, pembayaran dianggap lunas dan stok produk dikurangi. Tindakan ini tidak dapat dibatalkan.
          </p>
        </div>
      </Modal>

      <Modal
        open={upsellOpen}
        onClose={() => setUpsellOpen(false)}
        title="Ekspor CSV tersedia di Paket Pro"
        width={440}
        footer={<button type="button" onClick={() => setUpsellOpen(false)} className="btn-primary px-4">Mengerti</button>}
      >
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200"><Lock size={19} /></span>
          <div className="text-xs leading-relaxed text-slate-600">
            <p>Akun Anda belum berlangganan (<b className="text-slate-900">Paket Gratis</b>). Ekspor riwayat transaksi ke CSV tersedia di Akun Premium (Paket Pro).</p>
            <p className="mt-2">Hubungi admin Nuvora untuk mengaktifkan Paket Pro di usaha Anda.</p>
          </div>
        </div>
      </Modal>

      <ReceiptModal open={!!receipt} onClose={() => setReceipt(null)} transaction={receipt} />
    </div>
  );
}
