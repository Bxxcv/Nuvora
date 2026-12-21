import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, TrendingUp, ReceiptText, ShoppingBag, Wallet, CalendarDays } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { downloadCSV } from '../lib/api';
import { angka, rupiah } from '../lib/format';
import SalesBarChart from '../components/SalesBarChart';
import DonutChart from '../components/DonutChart';
import AnimatedCounter from '../components/AnimatedCounter';

const PERIODS = [{ key: 7, label: '7 Hari' }, { key: 14, label: '14 Hari' }, { key: 1, label: 'Hari Ini' }];

export default function Laporan() {
  const { dailySales, transactions, showToast } = usePos();
  const [period, setPeriod] = useState(7);
  const data = useMemo(() => dailySales.slice(-period), [dailySales, period]);
  const revenue = data.reduce((s, d) => s + d.revenue, 0);
  const trxCount = data.reduce((s, d) => s + d.trx_count, 0);
  const avg = trxCount ? revenue / trxCount : 0;

  const itemMap = new Map<string, { name: string; qty: number; revenue: number; image: string }>();
  transactions.forEach((t) => (t.items || []).forEach((it) => {
    const prev = itemMap.get(it.name) || { name: it.name, qty: 0, revenue: 0, image: it.image };
    itemMap.set(it.name, { ...prev, qty: prev.qty + it.qty, revenue: prev.revenue + it.qty * it.price, image: prev.image || it.image });
  }));
  const topItems = [...itemMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6);

  const methods = [
    { label: 'Tunai', value: transactions.filter((t) => t.payment_method === 'Tunai').length, color: '#2563EB' },
    { label: 'QRIS', value: transactions.filter((t) => t.payment_method === 'QRIS').length, color: '#10B981' },
    { label: 'Transfer', value: transactions.filter((t) => t.payment_method === 'Transfer').length, color: '#F59E0B' },
  ];
  const methodTotal = methods.reduce((s, m) => s + m.value, 0);

  const exportCSV = () => {
    downloadCSV('nuvora-laporan.csv', [
      ['Tanggal', 'Hari', 'Pendapatan', 'Jumlah Transaksi'],
      ...data.map((d) => [d.date, d.day_label, d.revenue, d.trx_count]),
    ]);
    showToast({ type: 'success', title: 'Laporan diekspor', message: `${data.length} baris data berhasil diunduh.` });
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#101C34]">Laporan Penjualan</h2><p className="mt-0.5 text-[11.5px] text-slate-400">Analisis performa dan komposisi penjualan outlet</p></div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-[11px] border border-[#E9EDF4] bg-white p-1">
            {PERIODS.map((p) => <button key={p.key} onClick={() => setPeriod(p.key)} className={`rounded-[8px] px-3 py-1.5 text-[11.5px] font-semibold transition ${period === p.key ? 'bg-[var(--accent)] text-white' : 'text-slate-500 hover:bg-slate-50'}`}>{p.label}</button>)}
          </div>
          <button onClick={exportCSV} className="btn-primary flex items-center gap-2 px-3.5 py-2.5 text-[11.5px]"><Download size={14} /> Ekspor</button>
        </div>
      </motion.div>

      <div className="mt-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Total Pendapatan', value: revenue, format: rupiah, icon: Wallet, tint: 'bg-blue-50 text-[var(--accent)]', sub: `${period === 1 ? 'hari ini' : `${period} hari terakhir`}` },
          { label: 'Jumlah Transaksi', value: trxCount, format: (n: number) => angka(n), icon: ReceiptText, tint: 'bg-violet-50 text-violet-600', sub: 'transaksi selesai' },
          { label: 'Rata-rata / Transaksi', value: avg, format: rupiah, icon: TrendingUp, tint: 'bg-emerald-50 text-emerald-600', sub: 'nilai per struk' },
          { label: 'Produk Terjual', value: topItems.reduce((s, i) => s + i.qty, 0), format: (n: number) => `${angka(n)} unit`, icon: ShoppingBag, tint: 'bg-amber-50 text-amber-600', sub: 'dari 6 produk teratas' },
        ].map((c, i) => { const Icon = c.icon; return (
          <motion.div key={c.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} className="card p-5">
            <div className={`flex h-10 w-10 items-center justify-center rounded-[12px] ${c.tint}`}><Icon size={19} /></div>
            <div className="mt-4 text-[11.5px] font-medium text-slate-500">{c.label}</div>
            <div className="num mt-1 text-[20px] font-extrabold tracking-[-0.035em] text-[#101C34]"><AnimatedCounter value={c.value} format={c.format} /></div>
            <div className="mt-1 text-[10.5px] text-slate-400">{c.sub}</div>
          </motion.div>
        ); })}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="card p-5">
          <div className="flex items-start justify-between"><div><h3 className="text-[14px] font-bold text-[#101C34]">Grafik Pendapatan</h3><p className="mt-0.5 text-[11px] text-slate-400">Tren penjualan per hari</p></div><span className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10.5px] font-semibold text-slate-500"><CalendarDays size={13} /> {period === 1 ? 'Hari Ini' : `${period} Hari`}</span></div>
          <div className="mt-5"><SalesBarChart data={data} height={230} /></div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32 }} className="card p-5">
          <h3 className="text-[14px] font-bold text-[#101C34]">Metode Pembayaran</h3><p className="mt-0.5 text-[11px] text-slate-400">Distribusi dari seluruh transaksi</p>
          <div className="mt-6"><DonutChart slices={methods} total={methodTotal} /></div>
          <div className="mt-5 space-y-1.5 border-t border-[#F1F4F8] pt-4 text-[11px]">
            {methods.map((m) => <div key={m.label} className="flex justify-between"><span className="text-slate-500">{m.label}</span><span className="num font-bold text-[#101C34]">{m.value} transaksi</span></div>)}
          </div>
        </motion.div>
      </div>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="card mt-5 overflow-hidden">
        <div className="border-b border-[#EEF1F6] px-5 py-4"><h3 className="text-[14px] font-bold text-[#101C34]">Produk dengan Penjualan Tertinggi</h3><p className="mt-0.5 text-[11px] text-slate-400">Diurutkan berdasarkan total pendapatan</p></div>
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[700px] text-left">
            <thead className="bg-[#FBFCFE] text-[10px] font-bold uppercase tracking-wide text-slate-400"><tr><th className="px-5 py-3">#</th><th className="px-3 py-3">Produk</th><th className="px-3 py-3">Jumlah Terjual</th><th className="px-3 py-3">Kontribusi</th><th className="px-5 py-3 text-right">Total Pendapatan</th></tr></thead>
            <tbody className="divide-y divide-[#F1F4F8]">
              {topItems.map((it, i) => {
                const max = Math.max(1, ...topItems.map((x) => x.revenue));
                return (
                  <tr key={it.name} className="transition hover:bg-[#FBFCFE]">
                    <td className="px-5 py-2.5 text-[11px] font-bold text-slate-300">{String(i + 1).padStart(2, '0')}</td>
                    <td className="px-3 py-2.5"><div className="flex items-center gap-3"><img src={it.image} alt="" className="h-9 w-9 rounded-[9px] object-cover" /><span className="text-[12px] font-bold text-[#101C34]">{it.name}</span></div></td>
                    <td className="num px-3 py-2.5 text-[11.5px] font-semibold text-slate-600">{it.qty} unit</td>
                    <td className="px-3 py-2.5"><div className="h-1.5 w-[150px] overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(it.revenue / max) * 100}%` }} /></div></td>
                    <td className="num px-5 py-2.5 text-right text-[12px] font-bold text-[#101C34]">{rupiah(it.revenue)}</td>
                  </tr>
                );
              })}
              {!topItems.length && <tr><td colSpan={5} className="py-12 text-center text-[12px] text-slate-400">Belum ada data penjualan.</td></tr>}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
