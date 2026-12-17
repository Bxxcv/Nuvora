import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Boxes, Package, ReceiptText, ShoppingBag, TrendingUp, Wallet, AlertTriangle, ScanLine } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import AnimatedCounter from '../components/AnimatedCounter';
import SalesBarChart from '../components/SalesBarChart';
import StatusBadge from '../components/StatusBadge';
import Logo from '../components/Logo';
import { angka, formatTanggal, rupiah, rupiahPadat, todayISO, ucapanWaktu } from '../lib/format';

const fade = (i: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * 0.07, duration: 0.4, ease: [0.22, 1, 0.36, 1] as const } });

export default function Dashboard() {
  const { products, transactions, dailySales, settings, connection } = usePos();
  const today = todayISO();
  const todayTrx = transactions.filter((t) => t.trx_date === today);
  const base = todayTrx;
  const revenue = base.reduce((s, t) => s + t.total, 0);
  const count = base.length;
  const avg = count ? revenue / count : 0;

  const itemMap = new Map<string, { name: string; qty: number; revenue: number; image: string }>();
  transactions.forEach((t) => (t.items || []).forEach((it) => {
    const prev = itemMap.get(it.name) || { name: it.name, qty: 0, revenue: 0, image: it.image };
    itemMap.set(it.name, { ...prev, qty: prev.qty + it.qty, revenue: prev.revenue + it.qty * it.price, image: prev.image || it.image });
  }));
  const topItems = [...itemMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);
  const maxQty = Math.max(1, ...topItems.map((i) => i.qty));
  const lowStock = products.filter((p) => p.stock <= 10).sort((a, b) => a.stock - b.stock).slice(0, 4);
  const recent = transactions.slice(0, 5);
  const chartData = dailySales.slice(-7);

  const kpis = [
    { label: 'Penjualan Hari Ini', value: revenue, format: rupiah, icon: Wallet, tint: 'bg-blue-50 text-[var(--accent)]', delta: count ? `${angka(count)} transaksi` : 'Belum ada', note: count ? 'dari transaksi hari ini' : 'belum ada transaksi hari ini' },
    { label: 'Jumlah Transaksi', value: count, format: (n: number) => angka(n), icon: ReceiptText, tint: 'bg-violet-50 text-violet-600', delta: 'Hari ini', note: 'transaksi selesai' },
    { label: 'Rata-rata Transaksi', value: avg, format: rupiah, icon: TrendingUp, tint: 'bg-emerald-50 text-emerald-600', delta: 'Hari ini', note: 'per struk' },
    { label: 'Produk Terlaris', value: topItems[0]?.qty || 0, format: (n: number) => `${angka(n)} terjual`, icon: ShoppingBag, tint: 'bg-amber-50 text-amber-600', delta: topItems[0]?.name || '-', note: 'paling diminati' },
  ];

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
      <motion.div {...fade(0)} className="relative flex items-center justify-between gap-2 overflow-hidden rounded-[20px] bg-gradient-to-r from-[#0C1B36] via-[#132A52] to-[#1B3C77] px-4 py-5 text-white sm:px-6 sm:py-6 xl:px-7">
        <div className="pointer-events-none absolute -right-6 -top-16 h-56 w-56 rounded-full bg-[var(--accent)] opacity-20 blur-2xl" />
        <Logo size={120} className="pointer-events-none absolute -right-2 -bottom-8 opacity-[0.09] rotate-[-12deg]" />
        <div className="relative min-w-0">
          <div className="truncate text-[11px] font-medium uppercase tracking-[0.16em] text-[#8FB6FF]">{settings.outlet_name}</div>
          <h2 className="mt-1.5 text-[18px] font-extrabold sm:text-[23px] tracking-[-0.03em]">{ucapanWaktu()}, {settings.cashier_name.split(' ')[0]} 👋</h2>
          <p className="mt-1 max-w-[320px] text-[11.5px] text-white/60 sm:text-[12.5px]">Berikut ringkasan aktivitas kasir Anda hari ini.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3">
            <Link to="/kasir" className="inline-flex items-center gap-2 rounded-[11px] bg-[var(--accent)] px-4 py-2.5 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(37,99,235,0.35)] transition hover:brightness-110">
              <ScanLine size={15} /> Buka Kasir <ArrowRight size={14} />
            </Link>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[10px] font-semibold sm:text-[11px] ${connection === 'online' ? 'bg-emerald-400/15 text-emerald-300' : 'bg-amber-400/15 text-amber-300'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${connection === 'online' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {connection === 'online' ? 'Semua sistem berjalan normal' : 'Tidak ada koneksi internet'}
            </span>
          </div>
        </div>
        <div className="relative hidden text-right lg:block">
          <div className="text-[11px] text-white/50">Total omzet 14 hari terakhir</div>
          <div className="mt-1 text-[27px] font-extrabold tracking-[-0.03em]">{rupiahPadat(dailySales.reduce((s, d) => s + d.revenue, 0))}</div>
          <div className="mt-1 flex items-center justify-end gap-1 text-[11px] font-semibold text-emerald-300"><ArrowUpRight size={13} /> Berdasarkan transaksi tersimpan</div>
        </div>
      </motion.div>

      <div className="mt-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {kpis.map((k, i) => {
          const Icon = k.icon;
          return (
            <motion.div key={k.label} {...fade(i + 1)} className="card p-5">
              <div className="flex items-start justify-between">
                <div className={`flex h-10 w-10 items-center justify-center rounded-[12px] ${k.tint}`}><Icon size={19} strokeWidth={2} /></div>
                <span className="flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-600"><ArrowUpRight size={11} /> {k.delta}</span>
              </div>
              <div className="mt-4 text-[11.5px] font-medium text-slate-500">{k.label}</div>
              <div className="num mt-1 text-[22px] font-extrabold tracking-[-0.035em] text-[#101C34]">
                <AnimatedCounter value={k.value} format={k.format} />
              </div>
              <div className="mt-1 text-[10.5px] text-slate-400">{k.note}</div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.65fr_1fr]">
        <motion.div {...fade(5)} className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-[14px] font-bold text-[#101C34]">Penjualan 7 Hari Terakhir</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">Pendapatan harian outlet</p>
            </div>
            <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10.5px] font-semibold text-slate-500">7 Hari</span>
          </div>
          <div className="mt-5"><SalesBarChart data={chartData} /></div>
        </motion.div>

        <motion.div {...fade(6)} className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-[14px] font-bold text-[#101C34]">Produk Terlaris</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">Berdasarkan jumlah terjual</p>
            </div>
            <Package size={17} className="text-slate-300" />
          </div>
          <div className="mt-4 space-y-3.5">
            {topItems.map((it, i) => (
              <div key={it.name} className="flex items-center gap-3">
                <span className="w-4 text-[11px] font-bold text-slate-300">{i + 1}</span>
                <img src={it.image} alt="" className="h-9 w-9 shrink-0 rounded-[9px] object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11.5px] font-semibold text-[#101C34]">{it.name}</span>
                    <span className="shrink-0 text-[11px] font-bold text-[var(--accent)]">{it.qty} x</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${(it.qty / maxQty) * 100}%` }} transition={{ delay: 0.2 + i * 0.08, duration: 0.7 }} className="h-full rounded-full bg-[var(--accent)]" />
                  </div>
                </div>
              </div>
            ))}
            {!topItems.length && <div className="py-8 text-center text-[12px] text-slate-400">Belum ada data penjualan.</div>}
          </div>
        </motion.div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.65fr_1fr]">
        <motion.div {...fade(7)} className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#EEF1F6] px-5 py-4">
            <div>
              <h3 className="text-[14px] font-bold text-[#101C34]">Transaksi Terakhir</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">Aktivitas kasir terkini</p>
            </div>
            <Link to="/transaksi" className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--accent)] hover:underline">Lihat semua <ArrowRight size={13} /></Link>
          </div>
          <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[500px] text-left">
            <thead className="bg-[#FBFCFE] text-[10px] font-bold uppercase tracking-wide text-slate-400">
              <tr><th className="px-5 py-2.5">Invoice</th><th className="px-3 py-2.5">Pelanggan</th><th className="px-3 py-2.5">Total</th><th className="px-3 py-2.5">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F1F4F8]">
              {recent.map((t) => (
                <tr key={t.id} className="transition hover:bg-[#FBFCFE]">
                  <td className="px-5 py-3"><div className="text-[11.5px] font-bold text-[#101C34]">{t.invoice}</div><div className="text-[10px] text-slate-400">{formatTanggal(t.trx_date)} · {t.trx_time}</div></td>
                  <td className="px-3 py-3 text-[11.5px] text-slate-600">{t.customer_name}</td>
                  <td className="num px-3 py-3 text-[11.5px] font-bold text-[#101C34]">{rupiah(t.total)}</td>
                  <td className="px-3 py-3"><StatusBadge status={t.status} /></td>
                </tr>
              ))}
              {!recent.length && <tr><td colSpan={4} className="py-10 text-center text-[12px] text-slate-400">Belum ada transaksi.</td></tr>}
            </tbody>
          </table>
          </div>
        </motion.div>

        <motion.div {...fade(8)} className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-[14px] font-bold text-[#101C34]">Stok Menipis</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">Segera lakukan restock</p>
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-amber-50 text-amber-600"><AlertTriangle size={16} /></span>
          </div>
          <div className="mt-4 space-y-3">
            {lowStock.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-[12px] border border-[#F1F4F8] p-2.5">
                <img src={p.image} alt="" className="h-9 w-9 shrink-0 rounded-[9px] object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11.5px] font-semibold text-[#101C34]">{p.name}</div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${p.stock <= 3 ? 'bg-red-400' : 'bg-amber-400'}`} style={{ width: `${Math.min(100, (p.stock / 30) * 100)}%` }} /></div>
                </div>
                <span className={`shrink-0 rounded-md px-2 py-1 text-[10.5px] font-bold ${p.stock <= 3 ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>{p.stock} {p.unit}</span>
              </div>
            ))}
            {!lowStock.length && <div className="py-8 text-center text-[12px] text-slate-400">Semua stok dalam kondisi aman.</div>}
          </div>
          <Link to="/stok" className="mt-4 flex items-center justify-center gap-1.5 rounded-[11px] border border-[#E9EDF4] py-2.5 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50">
            <Boxes size={14} /> Kelola Stok <ArrowRight size={13} />
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
