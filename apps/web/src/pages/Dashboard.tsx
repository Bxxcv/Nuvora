import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Award, CalendarDays, Receipt, ShoppingBag, ShoppingCart, TrendingUp } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import AnimatedCounter from '../components/AnimatedCounter';
import StatusBadge from '../components/StatusBadge';
import ReceiptModal from '../components/ReceiptModal';
import ProductImage from '../components/ProductImage';
import SalesBarChart from '../components/SalesBarChart';
import { LOW_STOCK_THRESHOLD, angka, isProPlan, itemNetTotal, rupiah, todayISO, ucapanWaktu } from '../lib/format';
import { filterValidPaidTransactions, summarizeTransactions } from '../lib/reportMetrics';
import type { Transaction } from '../lib/types';

export default function Dashboard() {
  const { products, transactions, dailySales, settings, connection, access, addToCart, showToast } = usePos();
  const navigate = useNavigate();
  const [receipt, setReceipt] = useState<Transaction | null>(null);

  const today = todayISO();
  const todayTrx = useMemo(() => filterValidPaidTransactions(transactions, today, today), [transactions, today]);
  const todaySummary = useMemo(() => summarizeTransactions(transactions, today, today), [transactions, today]);
  const pendingTodayCount = useMemo(
    () => transactions.filter((t) => t.trx_date === today && t.payment_status === 'menunggu' && t.status !== 'Void').length,
    [transactions, today],
  );
  const isPro = isProPlan(access?.tenant?.plan);

  const metrics = useMemo(() => {
    const totalSales = todaySummary.revenue;
    const totalCount = todaySummary.count;
    const avgTicket = totalCount > 0 ? Math.round(totalSales / totalCount) : 0;
    const totalItemsSold = todayTrx.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.qty, 0), 0);
    return { totalSales, totalCount, avgTicket, totalItemsSold, profit: todaySummary.profit, missingCostCount: todaySummary.missingCostCount };
  }, [todaySummary, todayTrx]);

  const topProducts = useMemo(() => {
    const map = new Map<number, { qty: number; revenue: number }>();
    for (const trx of todayTrx) {
      for (const item of trx.items) {
        const prev = map.get(item.product_id) || { qty: 0, revenue: 0 };
        map.set(item.product_id, { qty: prev.qty + item.qty, revenue: prev.revenue + itemNetTotal(item) });
      }
    }
    return [...map.entries()]
      .map(([productId, stat]) => {
        const product = products.find((p) => p.id === productId);
        return product ? { product, ...stat } : null;
      })
      .filter((v): v is { product: (typeof products)[number]; qty: number; revenue: number } => v !== null)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [todayTrx, products]);

  const maxSold = Math.max(1, ...topProducts.map((p) => p.qty));

  const period14 = useMemo(() => {
    const revenue = dailySales.reduce((sum, d) => sum + d.revenue, 0);
    const count = dailySales.reduce((sum, d) => sum + d.trx_count, 0);
    return { revenue, count };
  }, [dailySales]);

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= LOW_STOCK_THRESHOLD).sort((a, b) => a.stock - b.stock),
    [products],
  );

  const recent = transactions.slice(0, 5);

  const kpis = [
    {
      label: 'Penjualan Hari Ini',
      value: <AnimatedCounter value={metrics.totalSales} format={rupiah} />,
      note: metrics.totalCount > 0 ? `${angka(metrics.totalCount)} transaksi lunas hari ini${pendingTodayCount > 0 ? ` · ${angka(pendingTodayCount)} QRIS menunggu` : ''}` : pendingTodayCount > 0 ? `${angka(pendingTodayCount)} QRIS menunggu verifikasi` : 'Belum ada transaksi lunas hari ini',
      tone: 'text-emerald-600',
      icon: <Receipt className="h-3.5 w-3.5" />,
      delay: '60ms',
    },
    {
      label: 'Jumlah Transaksi Hari Ini',
      value: <AnimatedCounter value={metrics.totalCount} format={(n) => `${angka(n)} Struk`} />,
      note: `${angka(metrics.totalItemsSold)} item terjual hari ini`,
      tone: 'text-blue-600',
      icon: <ShoppingBag className="h-3.5 w-3.5" />,
      delay: '120ms',
    },
    {
      label: 'Rata-rata Transaksi Hari Ini',
      value: <AnimatedCounter value={metrics.avgTicket} format={rupiah} />,
      note: 'nilai keranjang rata-rata hari ini',
      tone: 'text-slate-400',
      icon: <ArrowRight className="h-3.5 w-3.5" />,
      delay: '180ms',
    },
    {
      label: 'Omzet 14 Hari Terakhir',
      value: <AnimatedCounter value={period14.revenue} format={rupiah} />,
      note: period14.count > 0 ? `${angka(period14.count)} transaksi · jendela bergerak 14 hari (WIB)` : 'Belum ada transaksi dalam 14 hari terakhir',
      tone: 'text-emerald-600',
      icon: <CalendarDays className="h-3.5 w-3.5" />,
      delay: '240ms',
    },
  ];
  if (isPro) {
    kpis.push({
      label: 'Untung Hari Ini',
      value: <AnimatedCounter value={metrics.profit} format={rupiah} />,
      note: metrics.missingCostCount > 0
        ? `Belum lengkap: ${angka(metrics.missingCostCount)} item modal belum diisi`
        : 'Dari item terjual dengan modal terisi',
      tone: 'text-emerald-600',
      icon: <TrendingUp className="h-3.5 w-3.5" />,
      delay: '300ms',
    });
  }

  return (
    <div className="scroll-thin h-full overflow-y-auto bg-[#F7F8FC] p-3 sm:p-5 lg:p-7">
      <div className="mx-auto max-w-[1280px] space-y-5">
        <div className="animate-fade-up flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-blue-600">Dashboard</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Ringkasan</h1>
            <p className="mt-1 text-xs text-slate-500">
              {ucapanWaktu()}, {settings.cashier_name} · {settings.outlet_name} · {connection === 'online' ? 'Terhubung ke server' : 'Offline'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={() => navigate('/transaksi')} className="btn-ghost inline-flex items-center gap-2 px-3.5 py-2.5 text-xs">
              <Receipt className="h-4 w-4" />
              <span>Lihat Transaksi</span>
            </button>
            <button type="button" onClick={() => navigate('/kasir')} className="btn-primary inline-flex items-center gap-2 px-3.5 py-2.5 text-xs">
              <ShoppingCart className="h-4 w-4" />
              <span>Buka Halaman Kasir</span>
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
          <div className={`grid grid-cols-1 gap-px bg-slate-200 sm:grid-cols-2 ${isPro ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
            {kpis.map((kpi) => (
              <div key={kpi.label} className="animate-fade-up bg-white p-5" style={{ animationDelay: kpi.delay }}>
                <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                <p className="num mt-2 truncate text-[26px] font-extrabold leading-tight tracking-tight text-slate-900">{kpi.value}</p>
                <div className={`mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold ${kpi.tone}`}>
                  {kpi.icon}
                  <span>{kpi.note}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="animate-fade-up rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-7" style={{ animationDelay: '300ms' }}>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-bold text-slate-900">Tren Penjualan 14 Hari</h3>
                <p className="mt-0.5 text-xs text-slate-500">Omzet harian, 14 hari terakhir (WIB)</p>
                <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span>Sedikit</span>
                  <span className="h-1.5 w-20 rounded-full" style={{ background: 'linear-gradient(90deg, #FEF3C7 0%, #FCD34D 55%, #013EFB 100%)' }} />
                  <span>Banyak</span>
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                Total <strong className="text-blue-700">{rupiah(period14.revenue)}</strong>
              </div>
            </div>
            <div className="pt-3">
              <SalesBarChart data={dailySales} height={190} />
            </div>
          </div>

          <div className="animate-fade-up rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-5" style={{ animationDelay: '360ms' }}>
            <div className="mb-4 flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <Award className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-slate-900">Produk Terlaris</h3>
                  <p className="mt-0.5 text-xs text-slate-500">Berdasarkan jumlah terjual hari ini</p>
                </div>
              </div>
              <button type="button" onClick={() => navigate('/produk')} className="shrink-0 text-[11px] font-semibold text-blue-600 transition hover:text-blue-800">
                Semua Produk
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {topProducts.map(({ product, qty, revenue }, idx) => (
                <div key={product.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-extrabold ${idx === 0 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                    {idx + 1}
                  </span>
                  <ProductImage src={product.image} alt={product.name} category={product.category} className="h-10 w-10 rounded-lg" iconClassName="text-[17px]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-slate-900">{product.name}</p>
                      <span className="num shrink-0 text-[11px] font-bold text-slate-700">{qty} {product.unit}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-blue-500 transition-all duration-500" style={{ width: `${Math.round((qty / maxSold) * 100)}%` }} />
                      </div>
                      <span className="num text-[10.5px] font-medium text-slate-400">{rupiah(revenue)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!addToCart(product)) return;
                      navigate('/kasir');
                      showToast({ type: 'success', title: 'Ditambahkan ke keranjang', message: `${product.name} masuk ke keranjang Kasir.` });
                    }}
                    disabled={product.stock <= 0}
                    title="Tambah ke keranjang kasir"
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    + Kasir
                  </button>
                </div>
              ))}
              {!topProducts.length && (
                <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                  Belum ada produk terjual hari ini.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="animate-fade-up rounded-xl border border-slate-200 bg-white p-4 sm:p-5" style={{ animationDelay: '390ms' }}>
          <div className="mb-4 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-[15px] font-bold text-slate-900">Barang Hampir Habis</h3>
                <p className="mt-0.5 text-xs text-slate-500">Stok {LOW_STOCK_THRESHOLD} atau kurang</p>
              </div>
            </div>
            <button type="button" onClick={() => navigate('/stok')} className="shrink-0 text-[11px] font-semibold text-blue-600 transition hover:text-blue-800">
              Kelola Stok
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {lowStockProducts.slice(0, 6).map((product) => (
              <div key={product.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <ProductImage src={product.image} alt={product.name} category={product.category} className="h-9 w-9 rounded-lg" iconClassName="text-[15px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-900">{product.name}</p>
                  <p className="truncate text-[10.5px] text-slate-400">{product.sku || product.category}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${product.stock <= 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>
                  {product.stock <= 0 ? 'Habis' : `${product.stock} ${product.unit}`}
                </span>
              </div>
            ))}
            {!lowStockProducts.length && (
              <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">Semua stok dalam kondisi aman.</div>
            )}
            {lowStockProducts.length > 6 && (
              <p className="pt-2.5 text-[10.5px] text-slate-400">+{lowStockProducts.length - 6} produk lain perlu restok.</p>
            )}
          </div>
        </div>

        <div className="animate-fade-up rounded-xl border border-slate-200 bg-white" style={{ animationDelay: '420ms' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-4 sm:px-5">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900">Transaksi Terbaru</h3>
              <p className="mt-0.5 text-xs text-slate-500">Pantau riwayat transaksi yang tersimpan di server</p>
            </div>
            <button type="button" onClick={() => navigate('/transaksi')} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50">
              <span>Lihat Semua</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto px-4 pb-2 sm:px-5">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4">No. Struk</th>
                  <th className="py-3 pr-4">Waktu</th>
                  <th className="py-3 pr-4">Pelanggan</th>
                  <th className="py-3 pr-4">Metode</th>
                  <th className="py-3 pr-4 text-right">Total</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((trx) => (
                  <tr key={trx.id} className="transition hover:bg-slate-50/70">
                    <td className="font-mono-num py-3 pr-4 font-bold text-slate-900">{trx.invoice}</td>
                    <td className="tabular-nums py-3 pr-4 text-slate-500">{trx.trx_date} · {trx.trx_time}</td>
                    <td className="py-3 pr-4 font-medium text-slate-700">{trx.customer_name}</td>
                    <td className="py-3 pr-4"><span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">{trx.payment_method}</span></td>
                    <td className="font-mono-num py-3 pr-4 text-right font-bold text-slate-900">{rupiah(trx.total)}</td>
                    <td className="py-3 pr-4"><StatusBadge status={trx.status} compact /></td>
                    <td className="py-3 text-right">
                      <button type="button" onClick={() => setReceipt(trx)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-700">
                        Lihat Struk
                      </button>
                    </td>
                  </tr>
                ))}
                {!recent.length && (
                  <tr><td colSpan={7} className="py-10 text-center text-slate-400">Belum ada transaksi.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <ReceiptModal open={!!receipt} onClose={() => setReceipt(null)} transaction={receipt} />
    </div>
  );
}
