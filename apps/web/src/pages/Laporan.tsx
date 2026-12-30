import { useMemo, useState } from 'react';
import { BarChart3, CalendarDays, Download, Lock, Percent, QrCode, TrendingUp, Wallet } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import ProductImage from '../components/ProductImage';
import { downloadCSV } from '../lib/api';
import { angka, isProPlan, isoDateOffset, itemNetTotal, rupiah, todayISO } from '../lib/format';
import { filterValidPaidTransactions, summarizeTransactions } from '../lib/reportMetrics';
import AnimatedCounter from '../components/AnimatedCounter';

const METHOD_META: Record<string, { color: string; iconBg: string; Icon: typeof Wallet }> = {
  Tunai: { color: 'bg-[#0B132B]', iconBg: 'bg-slate-100 text-slate-800', Icon: Wallet },
  QRIS: { color: 'bg-emerald-600', iconBg: 'bg-emerald-50 text-emerald-700', Icon: QrCode },
};

const BAR_COLORS = ['bg-blue-600', 'bg-[#0B132B]', 'bg-sky-500', 'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500'];

export default function Laporan() {
  const { transactions, showToast, access } = usePos();
  const isPro = isProPlan(access?.tenant?.plan);
  const [startDate, setStartDate] = useState(todayISO);
  const [endDate, setEndDate] = useState(todayISO);
  const today = todayISO();
  const yesterday = isoDateOffset(1);
  const weekStart = isoDateOffset(6);
  const dateRangeInvalid = !startDate || !endDate || startDate > endDate;

  const applyPreset = (preset: 'today' | 'yesterday' | '7') => {
    if (preset === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'yesterday') {
      setStartDate(yesterday);
      setEndDate(yesterday);
    } else {
      setStartDate(weekStart);
      setEndDate(today);
    }
  };

  const activePreset =
    startDate === today && endDate === today
      ? 'today'
      : startDate === yesterday && endDate === yesterday
      ? 'yesterday'
      : startDate === weekStart && endDate === today
      ? '7'
      : null;

  const reportSummary = useMemo(
    () => dateRangeInvalid
      ? { transactions: [], count: 0, revenue: 0, profit: 0, missingCostCount: 0 }
      : summarizeTransactions(transactions, startDate, endDate),
    [transactions, startDate, endDate, dateRangeInvalid],
  );
  const filtered = reportSummary.transactions;

  const pendingCount = useMemo(() => {
    if (dateRangeInvalid) return 0;
    return transactions.filter((t) => t.payment_status === 'menunggu' && t.status !== 'Void' && t.trx_date >= startDate && t.trx_date <= endDate).length;
  }, [transactions, startDate, endDate, dateRangeInvalid]);

  const stats = useMemo(() => {
    const grossSales = filtered.reduce((s, t) => s + t.subtotal, 0);
    const totalDiscount = filtered.reduce((s, t) => s + t.discount, 0);
    const netRevenue = filtered.reduce((s, t) => s + t.total, 0);

    const byPayment = new Map<string, { amount: number; count: number }>();
    const byCategory = new Map<string, { amount: number; qty: number }>();
    const itemMap = new Map<string, { name: string; qty: number; revenue: number; image: string; category: string }>();

    for (const trx of filtered) {
      const pay = byPayment.get(trx.payment_method) || { amount: 0, count: 0 };
      byPayment.set(trx.payment_method, { amount: pay.amount + trx.total, count: pay.count + 1 });
      for (const item of trx.items) {
        const cat = byCategory.get(item.category) || { amount: 0, qty: 0 };
        byCategory.set(item.category, { amount: cat.amount + itemNetTotal(item), qty: cat.qty + item.qty });
        const prev = itemMap.get(item.name) || { name: item.name, qty: 0, revenue: 0, image: item.image, category: item.category };
        itemMap.set(item.name, { ...prev, qty: prev.qty + item.qty, revenue: prev.revenue + itemNetTotal(item), image: prev.image || item.image, category: prev.category || item.category });
      }
    }

    const categories = [...byCategory.entries()]
      .map(([category, stat]) => ({ category, ...stat }))
      .sort((a, b) => b.amount - a.amount);
    const totalCategoryAmount = Math.max(1, categories.reduce((s, c) => s + c.amount, 0));
    const topItems = [...itemMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6);

    return {
      grossSales,
      totalDiscount,
      netRevenue,
      transactionCount: reportSummary.count,
      profit: reportSummary.profit,
      missingCostCount: reportSummary.missingCostCount,
      byPayment,
      categories,
      totalCategoryAmount,
      topItems,
    };
  }, [filtered, reportSummary]);

  const exportCSV = () => {
    downloadCSV(`nuvora-laporan-${startDate}_${endDate}.csv`, [
      ['No Struk', 'Tanggal', 'Jam', 'Pelanggan', 'Metode Bayar', 'Subtotal', 'Diskon', 'Total'],
      ...filtered.map((t) => [t.invoice, t.trx_date, t.trx_time, t.customer_name, t.payment_method, t.subtotal, t.discount, t.total]),
    ]);
    showToast({ type: 'success', title: 'Laporan diekspor', message: `${filtered.length} transaksi berhasil diunduh.` });
  };

  if (!isPro) {
    const todayPaid = filterValidPaidTransactions(transactions, today, today);
    const todayRevenue = todayPaid.reduce((sum, t) => sum + t.total, 0);
    const todayDiscount = todayPaid.reduce((sum, t) => sum + t.discount, 0);
    const todayItems = todayPaid.reduce((sum, t) => sum + t.items.reduce((s, it) => s + it.qty, 0), 0);
    const todayPending = transactions.filter((t) => t.payment_status === 'menunggu' && t.status !== 'Void' && t.trx_date === today).length;
    return (
      <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Laporan Hari Ini</h2>
              <p className="mt-0.5 text-xs text-slate-500">Ringkasan penjualan harian Paket Gratis. Laporan lengkap tersedia di Paket Pro.</p>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 ring-1 ring-amber-200">Paket Gratis</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
              <div className="text-xs font-semibold text-slate-500">Penjualan Hari Ini</div>
              <p className="num mt-2 text-2xl font-extrabold text-slate-950">{rupiah(todayRevenue)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
              <div className="text-xs font-semibold text-slate-500">Transaksi Lunas</div>
              <p className="num mt-2 text-2xl font-extrabold text-slate-950">{angka(todayPaid.length)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
              <div className="text-xs font-semibold text-slate-500">Barang Terjual</div>
              <p className="num mt-2 text-2xl font-extrabold text-slate-950">{angka(todayItems)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
              <div className="text-xs font-semibold text-slate-500">Total Diskon</div>
              <p className="num mt-2 text-2xl font-extrabold text-emerald-700">{rupiah(todayDiscount)}</p>
            </div>
          </div>

          {todayPending > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11.5px] font-medium text-amber-800">
              <QrCode className="h-4 w-4 shrink-0" /> {todayPending} transaksi QRIS hari ini menunggu verifikasi dan belum dihitung.
            </div>
          )}

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><Lock className="h-4 w-4" /></span>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900">Laporan lengkap & ekspor CSV tersedia di Paket Pro</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">Buka laporan per produk, kategori, metode pembayaran, dan unduh CSV dengan Paket Pro. Hubungi admin Nuvora untuk mengaktifkan Paket Pro.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6">
      <div className="space-y-5">
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Laporan & Analitik Penjualan</h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2"><p className="text-xs text-slate-500">Rekapitulasi omzet, metode pembayaran, serta kontribusi setiap kategori produk UMKM.</p><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200">Akun Premium • Paket Pro</span></div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                ['today', 'Hari Ini'],
                ['yesterday', 'Kemarin'],
                ['7', '7 Hari'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                    activePreset === key
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <CalendarDays className="h-4 w-4 shrink-0 text-slate-500" />
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                Dari
                <input
                  type="date"
                  aria-label="Tanggal mulai laporan"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (!value) return;
                    setStartDate(value);
                    if (endDate && value > endDate) setEndDate(value);
                  }}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                Sampai
                <input
                  type="date"
                  aria-label="Tanggal akhir laporan"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (!value) return;
                    setEndDate(value);
                    if (startDate && value < startDate) setStartDate(value);
                  }}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </label>
            </div>
            <button type="button" onClick={exportCSV} disabled={!filtered.length} title={!filtered.length ? 'Tidak ada transaksi pada rentang tanggal ini' : undefined} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
              <Download className="h-4 w-4" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        {pendingCount > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11.5px] font-medium text-amber-800">
            <QrCode className="h-4 w-4 shrink-0" /> {pendingCount} transaksi QRIS pada periode ini menunggu verifikasi dan belum dihitung di laporan.
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '30ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Jumlah Transaksi</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><QrCode className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 truncate text-xl font-extrabold text-slate-950 sm:text-2xl"><AnimatedCounter value={stats.transactionCount} format={angka} /></p>
          </div>
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '60ms' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Total Pendapatan</span>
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
              <span className="text-xs font-semibold text-slate-500">Untung Produk</span>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><TrendingUp className="h-4 w-4" /></div>
            </div>
            <p className="num mt-2 truncate text-xl font-extrabold text-emerald-700 sm:text-2xl"><AnimatedCounter value={stats.profit} format={rupiah} /></p>
            {stats.missingCostCount > 0 && (
              <p className="mt-1 text-[10.5px] font-semibold text-amber-700">Belum lengkap: {angka(stats.missingCostCount)} item modal belum diisi</p>
            )}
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
                          <ProductImage src={it.image} alt={it.name} category={it.category} className="h-9 w-9 rounded-lg" iconClassName="text-[15px]" />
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
