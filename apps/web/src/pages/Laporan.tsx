import { useMemo, useState } from 'react';
import { BarChart3, Download, Landmark, Percent, QrCode, TrendingUp, Wallet } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import ProductImage from '../components/ProductImage';
import { downloadCSV } from '../lib/api';
import { angka, rupiah, todayISO } from '../lib/format';
import AnimatedCounter from '../components/AnimatedCounter';

type PeriodKey = 'hari_ini' | '7_hari' | 'bulan_ini';

const PERIODS: { id: PeriodKey; label: string }[] = [
  { id: 'hari_ini', label: 'Hari Ini' },
  { id: '7_hari', label: '7 Hari' },
  { id: 'bulan_ini', label: 'Bulan Ini' },
];

function isoOffset(daysAgo: number) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const METHOD_META: Record<string, { color: string; iconBg: string; Icon: typeof Wallet }> = {
  Tunai: { color: 'bg-[#0B132B]', iconBg: 'bg-slate-100 text-slate-800', Icon: Wallet },
  QRIS: { color: 'bg-blue-600', iconBg: 'bg-blue-50 text-blue-600', Icon: QrCode },
  Transfer: { color: 'bg-sky-500', iconBg: 'bg-sky-50 text-sky-600', Icon: Landmark },
};

const BAR_COLORS = ['bg-blue-600', 'bg-[#0B132B]', 'bg-sky-500', 'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500'];

export default function Laporan() {
  const { transactions, settings, showToast } = usePos();
  const [period, setPeriod] = useState<PeriodKey>('hari_ini');

  const filtered = useMemo(() => {
    const today = todayISO();
    if (period === 'hari_ini') return transactions.filter((t) => t.trx_date === today);
    if (period === '7_hari') {
      const start = isoOffset(6);
      return transactions.filter((t) => t.trx_date >= start && t.trx_date <= today);
    }
    const month = today.slice(0, 7);
    return transactions.filter((t) => t.trx_date.startsWith(month));
  }, [transactions, period]);

  const stats = useMemo(() => {
    const grossSales = filtered.reduce((s, t) => s + t.subtotal, 0);
    const totalDiscount = filtered.reduce((s, t) => s + t.discount, 0);
    const totalTax = filtered.reduce((s, t) => s + t.tax, 0);
    const netRevenue = filtered.reduce((s, t) => s + t.total, 0);

    const byPayment = new Map<string, { amount: number; count: number }>();
    const byCategory = new Map<string, { amount: number; qty: number }>();
    const itemMap = new Map<string, { name: string; qty: number; revenue: number; image: string }>();

    for (const trx of filtered) {
      const pay = byPayment.get(trx.payment_method) || { amount: 0, count: 0 };
      byPayment.set(trx.payment_method, { amount: pay.amount + trx.total, count: pay.count + 1 });
      for (const item of trx.items) {
        const cat = byCategory.get(item.category) || { amount: 0, qty: 0 };
        byCategory.set(item.category, { amount: cat.amount + item.qty * item.price, qty: cat.qty + item.qty });
        const prev = itemMap.get(item.name) || { name: item.name, qty: 0, revenue: 0, image: item.image };
        itemMap.set(item.name, { ...prev, qty: prev.qty + item.qty, revenue: prev.revenue + item.qty * item.price, image: prev.image || item.image });
      }
    }

    const categories = [...byCategory.entries()]
      .map(([category, stat]) => ({ category, ...stat }))
      .sort((a, b) => b.amount - a.amount);
    const totalCategoryAmount = Math.max(1, categories.reduce((s, c) => s + c.amount, 0));
    const topItems = [...itemMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6);

    return { grossSales, totalDiscount, totalTax, netRevenue, byPayment, categories, totalCategoryAmount, topItems };
  }, [filtered]);

  const exportCSV = () => {
    downloadCSV(`nuvora-laporan-${period}.csv`, [
      ['No Struk', 'Tanggal', 'Jam', 'Pelanggan', 'Metode Bayar', 'Subtotal', 'Diskon', 'Pajak', 'Total'],
      ...filtered.map((t) => [t.invoice, t.trx_date, t.trx_time, t.customer_name, t.payment_method, t.subtotal, t.discount, t.tax, t.total]),
    ]);
    showToast({ type: 'success', title: 'Laporan diekspor', message: `${filtered.length} transaksi berhasil diunduh.` });
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6">
      <div className="space-y-5">
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Laporan & Analitik Penjualan</h2>
            <p className="mt-0.5 text-xs text-slate-500">Rekapitulasi omzet, metode pembayaran, serta kontribusi setiap kategori produk UMKM.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {PERIODS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPeriod(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${period === tab.id ? 'bg-[#0B132B] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={exportCSV} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700">
              <Download className="h-4 w-4" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '60ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Total Pendapatan (Termasuk PPN)</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><TrendingUp className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 truncate text-xl font-extrabold text-slate-950 sm:text-2xl"><AnimatedCounter value={stats.netRevenue} format={rupiah} /></p>
          </div>
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '120ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Penjualan Kotor (Subtotal)</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><BarChart3 className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 truncate text-xl font-extrabold text-slate-950 sm:text-2xl"><AnimatedCounter value={stats.grossSales} format={rupiah} /></p>
          </div>
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '180ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Total Diskon Diberikan</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Percent className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 truncate text-xl font-extrabold text-emerald-700 sm:text-2xl"><AnimatedCounter value={stats.totalDiscount} format={rupiah} /></p>
          </div>
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '240ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Pajak Terhimpun (PPN {settings.tax_rate}%)</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><Wallet className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 truncate text-xl font-extrabold text-slate-950 sm:text-2xl"><AnimatedCounter value={stats.totalTax} format={rupiah} /></p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5" style={{ animationDelay: '300ms' }}>
            <h3 className="text-base font-extrabold text-slate-900">Komposisi Metode Pembayaran</h3>
            <p className="text-xs text-slate-500">Distribusi nilai transaksi berdasarkan metode bayar</p>

            <div className="mt-5 space-y-4">
              {[...stats.byPayment.entries()].map(([method, info]) => {
                const meta = METHOD_META[method] || METHOD_META.Tunai;
                const Icon = meta.Icon;
                const pct = stats.netRevenue > 0 ? Math.round((info.amount / stats.netRevenue) * 100) : 0;
                return (
                  <div key={method} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}><Icon className="h-4 w-4" /></div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900">{method}</p>
                          <p className="text-[11px] text-slate-500">{info.count} transaksi ({pct}%)</p>
                        </div>
                      </div>
                      <span className="font-mono-num shrink-0 text-sm font-extrabold text-slate-900">{rupiah(info.amount)}</span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div className={`h-full rounded-full ${meta.color} transition-all duration-500`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
              {!stats.byPayment.size && <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">Belum ada transaksi pada periode ini.</div>}
            </div>
          </div>

          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7" style={{ animationDelay: '360ms' }}>
            <h3 className="text-base font-extrabold text-slate-900">Performa per Kategori Produk</h3>
            <p className="text-xs text-slate-500">Perbandingan kontribusi penjualan setiap kategori produk</p>

            <div className="mt-5 space-y-4">
              {stats.categories.map((cat, idx) => {
                const pct = Math.round((cat.amount / stats.totalCategoryAmount) * 100);
                return (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-bold text-slate-900">{cat.category}</span>
                        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{angka(cat.qty)} item terjual</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono-num font-bold text-slate-900">{rupiah(cat.amount)}</span>
                        <span className="font-mono-num w-10 text-right text-[11px] font-bold text-blue-700">{pct}%</span>
                      </div>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]} transition-all duration-500`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
              {!stats.categories.length && <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">Belum ada penjualan produk pada periode ini.</div>}
            </div>
          </div>
        </div>

        <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '420ms' }}>
          <div className="mb-4">
            <h3 className="text-base font-extrabold text-slate-900">Produk dengan Penjualan Tertinggi</h3>
            <p className="text-xs text-slate-500">Diurutkan berdasarkan total pendapatan pada periode terpilih</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">#</th>
                  <th className="pb-3 pr-4">Produk</th>
                  <th className="pb-3 pr-4">Jumlah Terjual</th>
                  <th className="pb-3 pr-4">Kontribusi</th>
                  <th className="pb-3 text-right">Total Pendapatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.topItems.map((it, i) => {
                  const max = Math.max(1, ...stats.topItems.map((x) => x.revenue));
                  return (
                    <tr key={it.name} className="transition hover:bg-slate-50/80">
                      <td className="py-2.5 pr-4 font-mono-num text-[11px] font-bold text-slate-300">{String(i + 1).padStart(2, '0')}</td>
                      <td className="py-2.5 pr-4">
                        <div className="flex items-center gap-3">
                          <ProductImage src={it.image} alt={it.name} className="h-9 w-9 rounded-lg" iconClassName="text-[15px]" />
                          <span className="truncate font-bold text-slate-900">{it.name}</span>
                        </div>
                      </td>
                      <td className="num py-2.5 pr-4 font-semibold text-slate-600">{angka(it.qty)} unit</td>
                      <td className="py-2.5 pr-4">
                        <div className="h-1.5 w-[140px] overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-blue-600" style={{ width: `${(it.revenue / max) * 100}%` }} />
                        </div>
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-bold text-slate-900">{rupiah(it.revenue)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!stats.topItems.length && <div className="py-10 text-center text-xs text-slate-400">Belum ada data penjualan pada periode ini.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
