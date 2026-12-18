import { useMemo, useState } from 'react';
import { CheckCircle2, Download, Eye, Printer, ReceiptText, Search, ShoppingBag, Trash2, Wallet } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import ProductImage from '../components/ProductImage';
import { downloadCSV, supabase } from '../lib/api';
import { angka, formatTanggal, rupiah, todayISO } from '../lib/format';
import type { Transaction } from '../lib/types';
import Modal from '../components/Modal';
import ReceiptModal from '../components/ReceiptModal';

export default function Transaksi() {
  const { transactions, settings, profile, refresh, showToast, showError } = usePos();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('Semua');
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [receipt, setReceipt] = useState<Transaction | null>(null);

  const today = todayISO();
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      const matchMethod = methodFilter === 'Semua' || t.payment_method === methodFilter;
      const matchQuery = !q || t.invoice.toLowerCase().includes(q) || t.customer_name.toLowerCase().includes(q) || t.items.some((i) => i.name.toLowerCase().includes(q));
      return matchMethod && matchQuery;
    });
  }, [transactions, search, methodFilter]);

  const counts = useMemo(() => ({
    total: transactions.length,
    items: transactions.reduce((s, t) => s + t.items.reduce((sum, it) => sum + it.qty, 0), 0),
    revenue: transactions.reduce((s, t) => s + t.total, 0),
    today: transactions.filter((t) => t.trx_date === today).length,
  }), [transactions, today]);

  const handleDelete = async (t: Transaction) => {
    try {
      const { error: deleteError } = await supabase.from('transactions').delete().eq('id', t.id);
      if (deleteError) throw deleteError;
      await refresh();
      setDetail(null);
      showToast({ type: 'success', title: 'Transaksi dihapus', message: `${t.invoice} berhasil dihapus dari riwayat.` });
    } catch (e) { showError('Gagal menghapus transaksi', e); }
  };

  const exportCSV = () => {
    downloadCSV('nuvora-transaksi.csv', [
      ['No Struk', 'Tanggal', 'Jam', 'Pelanggan', 'Metode', 'Subtotal', 'Diskon', 'PPN', 'Total', 'Status'],
      ...filtered.map((t) => [t.invoice, t.trx_date, t.trx_time, t.customer_name, t.payment_method, t.subtotal, t.discount, t.tax, t.total, t.status]),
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
          <button type="button" onClick={exportCSV} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700">
            <Download className="h-4 w-4" />
            <span>Ekspor CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '60ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Total Transaksi</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><ReceiptText className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 text-2xl font-extrabold text-slate-950">{angka(counts.total)}</p>
          </div>
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '120ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Item Terjual</span>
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
              <span className="text-xs font-semibold text-slate-500">Transaksi Hari Ini</span>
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
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor struk, nama pelanggan, atau produk..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
              />
            </div>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              aria-label="Filter metode pembayaran"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="Semua">Semua Pembayaran</option>
              <option value="Tunai">Tunai</option>
            </select>
            <span className="ml-auto shrink-0 text-[11px] text-slate-400">Menampilkan <b className="text-slate-800">{filtered.length}</b> transaksi</span>
          </div>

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
                      <td className="py-3.5 pr-4"><span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Tersimpan</span></td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" onClick={() => setDetail(trx)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
                            <Eye className="h-3 w-3" /><span>Detail</span>
                          </button>
                          <button type="button" onClick={() => setReceipt(trx)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
                            <Printer className="h-3 w-3" /><span>Struk</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!filtered.length && (
                  <tr><td colSpan={8} className="py-10 text-center text-xs text-slate-500">Tidak ada transaksi yang cocok dengan filter.</td></tr>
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
              <button type="button" onClick={() => detail && void handleDelete(detail)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold text-rose-600 transition hover:bg-rose-50">
                <Trash2 className="h-3.5 w-3.5" /> Hapus
              </button>
            ) : <span />}
            <div className="flex gap-2">
              <button type="button" onClick={() => setDetail(null)} className="btn-ghost px-4">Tutup</button>
              <button type="button" onClick={() => { if (detail) { setReceipt(detail); setDetail(null); } }} className="btn-primary px-4">Lihat Struk</button>
            </div>
          </div>
        }
      >
        {detail && (
          <div>
            <div className="grid grid-cols-2 gap-3">
              {[['Pelanggan', detail.customer_name], ['Waktu', `${formatTanggal(detail.trx_date)} · ${detail.trx_time}`], ['Metode', detail.payment_method], ['Status', 'Tersimpan di server']].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 p-3">
                  <div className="text-[10px] font-medium text-slate-400">{k}</div>
                  <div className="mt-1 text-xs font-bold text-slate-900">{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-xs font-bold text-slate-900">Rincian Item</div>
            <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {detail.items.map((it, i) => (
                <div key={i} className="flex items-center gap-3 p-2.5">
                  <ProductImage src={it.image} alt={it.name} category={it.category} className="h-9 w-9 rounded-lg" iconClassName="text-[15px]" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11.5px] font-semibold text-slate-900">{it.name}</div>
                    <div className="text-[10px] text-slate-400">{it.qty} x {rupiah(it.price)}</div>
                  </div>
                  <span className="font-mono-num text-[11.5px] font-bold text-slate-900">{rupiah(it.qty * it.price)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-[11.5px]">
              <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="font-mono-num font-semibold text-slate-800">{rupiah(detail.subtotal)}</span></div>
              <div className="flex justify-between text-slate-500"><span>Diskon</span><span className="font-mono-num font-semibold text-rose-500">-{rupiah(detail.discount)}</span></div>
              <div className="flex justify-between text-slate-500"><span>Pajak</span><span className="font-mono-num font-semibold text-slate-800">{rupiah(detail.tax)}</span></div>
              <div className="flex justify-between border-t border-dashed border-slate-300 pt-2 text-[13px] font-bold text-slate-900"><span>Total</span><span className="font-mono-num">{rupiah(detail.total)}</span></div>
            </div>
          </div>
        )}
      </Modal>

      <ReceiptModal open={!!receipt} onClose={() => setReceipt(null)} transaction={receipt} />
    </div>
  );
}
