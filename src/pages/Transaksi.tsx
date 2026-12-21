import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, RefreshCw, Eye, Download, Trash2, ReceiptText, CloudOff, CheckCircle2, ChevronDown } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { api, downloadCSV } from '../lib/api';
import { formatTanggal, rupiah } from '../lib/format';
import type { Transaction } from '../lib/types';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import ReceiptModal from '../components/ReceiptModal';

const STATUSES = ['Semua', 'Tersinkronisasi', 'Menunggu Sinkronisasi', 'Tersimpan Lokal'];

export default function Transaksi() {
  const { transactions, connection, refresh, syncPending, showToast } = usePos();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('Semua');
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [receipt, setReceipt] = useState<Transaction | null>(null);
  const [syncing, setSyncing] = useState(false);

  const filtered = useMemo(() => transactions.filter((t) =>
    (status === 'Semua' || t.status === status) &&
    (t.invoice.toLowerCase().includes(search.toLowerCase()) || t.customer_name.toLowerCase().includes(search.toLowerCase()))
  ), [transactions, status, search]);

  const counts = {
    all: transactions.length,
    synced: transactions.filter((t) => t.status === 'Tersinkronisasi').length,
    pending: transactions.filter((t) => t.status !== 'Tersinkronisasi').length,
    revenue: transactions.reduce((s, t) => s + t.total, 0),
  };

  const handleSync = async () => {
    if (connection === 'offline') { showToast({ type: 'warning', title: 'Sedang offline', message: 'Aktifkan koneksi Online terlebih dahulu.' }); return; }
    setSyncing(true);
    await syncPending();
    setSyncing(false);
  };

  const handleDelete = async (t: Transaction) => {
    try {
      await api('transactions', { method: 'DELETE', body: JSON.stringify({ id: t.id }) });
      await refresh();
      setDetail(null);
      showToast({ type: 'success', title: 'Transaksi dihapus', message: `${t.invoice} berhasil dihapus dari riwayat.` });
    } catch (e) { showToast({ type: 'error', title: 'Gagal menghapus', message: e instanceof Error ? e.message : undefined }); }
  };

  const exportCSV = () => {
    downloadCSV('nuvora-transaksi.csv', [
      ['Invoice', 'Tanggal', 'Jam', 'Pelanggan', 'Metode', 'Subtotal', 'Diskon', 'PPN', 'Total', 'Status'],
      ...filtered.map((t) => [t.invoice, t.trx_date, t.trx_time, t.customer_name, t.payment_method, t.subtotal, t.discount, t.tax, t.total, t.status]),
    ]);
    showToast({ type: 'success', title: 'CSV diekspor', message: `${filtered.length} transaksi berhasil diunduh.` });
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Total Transaksi', value: counts.all, icon: ReceiptText, tint: 'bg-blue-50 text-[var(--accent)]', sub: 'seluruh riwayat' },
          { label: 'Tersinkronisasi', value: counts.synced, icon: CheckCircle2, tint: 'bg-emerald-50 text-emerald-600', sub: 'data aman di server' },
          { label: 'Belum Sinkron', value: counts.pending, icon: CloudOff, tint: 'bg-amber-50 text-amber-600', sub: 'menunggu koneksi' },
          { label: 'Total Penjualan', value: rupiah(counts.revenue), icon: Download, tint: 'bg-violet-50 text-violet-600', sub: 'akumulasi riwayat' },
        ].map((c, i) => {
          const Icon = c.icon;
          return (
            <motion.div key={c.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} className="card flex items-center gap-3.5 p-4">
              <div className={`flex h-11 w-11 items-center justify-center rounded-[12px] ${c.tint}`}><Icon size={20} /></div>
              <div><div className="text-[11px] font-medium text-slate-500">{c.label}</div><div className="num mt-0.5 text-[19px] font-extrabold tracking-[-0.03em] text-[#101C34]">{c.value}</div><div className="text-[10px] text-slate-400">{c.sub}</div></div>
            </motion.div>
          );
        })}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F6] px-5 py-4">
          <div>
            <h3 className="text-[14px] font-bold text-[#101C34]">Riwayat Transaksi</h3>
            <p className="mt-0.5 text-[11px] text-slate-400">Kelola dan pantau status sinkronisasi setiap transaksi</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleSync} disabled={syncing} className="btn-ghost flex items-center gap-1.5 px-3 py-2 text-[11.5px] disabled:opacity-60"><RefreshCw size={14} className={syncing ? 'animate-spin' : ''} /> Sinkronkan</button>
            <button onClick={exportCSV} className="btn-ghost flex items-center gap-1.5 px-3 py-2 text-[11.5px]"><Download size={14} /> Ekspor CSV</button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#EEF1F6] px-5 py-3">
          <div className="relative w-[250px] max-w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari invoice / pelanggan…" className="input h-9 pl-9 text-[12px]" />
          </div>
          <div className="relative">
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="input h-9 appearance-none pr-8 text-[12px]">
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <ChevronDown size={13} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
          <span className="ml-auto text-[11px] text-slate-400">Menampilkan <b className="text-[#101C34]">{filtered.length}</b> transaksi</span>
        </div>

        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-[#FBFCFE] text-[10px] font-bold uppercase tracking-wide text-slate-400">
              <tr><th className="px-5 py-3">Invoice</th><th className="px-3 py-3">Waktu</th><th className="px-3 py-3">Pelanggan</th><th className="px-3 py-3">Item</th><th className="px-3 py-3">Metode</th><th className="px-3 py-3">Total</th><th className="px-3 py-3">Status</th><th className="px-5 py-3 text-right">Aksi</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F1F4F8]">
              {filtered.map((t, i) => (
                <motion.tr key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.3) }} className="transition hover:bg-[#FBFCFE]">
                  <td className="px-5 py-3"><div className="text-[11.5px] font-bold text-[#101C34]">{t.invoice}</div><div className="text-[10px] text-slate-400">#{String(t.id).padStart(4, '0')}</div></td>
                  <td className="px-3 py-3"><div className="text-[11.5px] text-slate-600">{formatTanggal(t.trx_date)}</div><div className="text-[10px] text-slate-400">{t.trx_time} WIB</div></td>
                  <td className="px-3 py-3 text-[11.5px] font-medium text-slate-600">{t.customer_name}</td>
                  <td className="px-3 py-3 text-[11.5px] text-slate-600">{(t.items || []).reduce((s, it) => s + it.qty, 0)} item</td>
                  <td className="px-3 py-3"><span className="rounded-md bg-slate-100 px-2 py-1 text-[10.5px] font-semibold text-slate-600">{t.payment_method}</span></td>
                  <td className="num px-3 py-3 text-[11.5px] font-bold text-[#101C34]">{rupiah(t.total)}</td>
                  <td className="px-3 py-3"><StatusBadge status={t.status} /></td>
                  <td className="px-5 py-3 text-right">
                    <button onClick={() => setDetail(t)} className="inline-flex items-center gap-1 rounded-[8px] border border-[#E9EDF4] px-2.5 py-1.5 text-[10.5px] font-semibold text-slate-600 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><Eye size={12.5} /> Detail</button>
                  </td>
                </motion.tr>
              ))}
              {!filtered.length && <tr><td colSpan={8} className="py-14 text-center text-[12px] text-slate-400">Tidak ada transaksi yang cocok dengan filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </motion.div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title="Detail Transaksi" subtitle={detail?.invoice} width={560} footer={
        <div className="flex justify-between gap-2">
          <button onClick={() => detail && handleDelete(detail)} className="flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-[11.5px] font-semibold text-red-600 transition hover:bg-red-50"><Trash2 size={14} /> Hapus</button>
          <div className="flex gap-2">
            <button onClick={() => setDetail(null)} className="btn-ghost px-4">Tutup</button>
            <button onClick={() => { setReceipt(detail); setDetail(null); }} className="btn-primary px-4">Lihat Struk</button>
          </div>
        </div>
      }>
        {detail && (
          <div>
            <div className="grid grid-cols-2 gap-3">
              {[['Pelanggan', detail.customer_name], ['Waktu', `${formatTanggal(detail.trx_date)} · ${detail.trx_time}`], ['Metode', detail.payment_method], ['Status', detail.status]].map(([k, v]) => (
                <div key={k} className="rounded-[12px] bg-[#F7F9FC] p-3"><div className="text-[10px] font-medium text-slate-400">{k}</div><div className="mt-1 text-[12px] font-bold text-[#101C34]">{v}</div></div>
              ))}
            </div>
            <div className="mt-4 text-[12px] font-bold text-[#101C34]">Rincian Item</div>
            <div className="mt-2 divide-y divide-[#F1F4F8] rounded-[12px] border border-[#EEF1F6]">
              {(detail.items || []).map((it, i) => (
                <div key={i} className="flex items-center gap-3 p-2.5">
                  <img src={it.image} alt="" className="h-9 w-9 rounded-[9px] object-cover" />
                  <div className="min-w-0 flex-1"><div className="truncate text-[11.5px] font-semibold text-[#101C34]">{it.name}</div><div className="text-[10px] text-slate-400">{it.qty} x {rupiah(it.price)}</div></div>
                  <span className="num text-[11.5px] font-bold text-[#101C34]">{rupiah(it.qty * it.price)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-1.5 rounded-[12px] bg-[#F7F9FC] p-3.5 text-[11.5px]">
              <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="num font-semibold text-[#101C34]">{rupiah(detail.subtotal)}</span></div>
              <div className="flex justify-between text-slate-500"><span>Diskon</span><span className="num font-semibold text-red-500">-{rupiah(detail.discount)}</span></div>
              <div className="flex justify-between text-slate-500"><span>Pajak</span><span className="num font-semibold text-[#101C34]">{rupiah(detail.tax)}</span></div>
              <div className="flex justify-between border-t border-dashed border-[#DDE4EF] pt-2 text-[13px] font-bold text-[#101C34]"><span>Total</span><span className="num">{rupiah(detail.total)}</span></div>
            </div>
          </div>
        )}
      </Modal>

      <ReceiptModal open={!!receipt} onClose={() => setReceipt(null)} transaction={receipt} />
    </div>
  );
}
