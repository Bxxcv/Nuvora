import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Award, CloudCheck, Receipt, ShoppingBag, ShoppingCart } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import AnimatedCounter from '../components/AnimatedCounter';
import StatusBadge from '../components/StatusBadge';
import ReceiptModal from '../components/ReceiptModal';
import ProductImage from '../components/ProductImage';
import { angka, rupiah, todayISO, ucapanWaktu } from '../lib/format';
import type { Transaction } from '../lib/types';

export default function Dashboard() {
  const { products, transactions, settings, connection, addToCart, showToast } = usePos();
  const navigate = useNavigate();
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [receipt, setReceipt] = useState<Transaction | null>(null);

  const today = todayISO();
  const todayTrx = useMemo(() => transactions.filter((t) => t.trx_date === today), [transactions, today]);

  const metrics = useMemo(() => {
    const totalSales = todayTrx.reduce((sum, t) => sum + t.total, 0);
    const totalCount = todayTrx.length;
    const avgTicket = totalCount > 0 ? Math.round(totalSales / totalCount) : 0;
    const totalItemsSold = todayTrx.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.qty, 0), 0);
    return { totalSales, totalCount, avgTicket, totalItemsSold };
  }, [todayTrx]);

  const topProducts = useMemo(() => {
    const map = new Map<number, { qty: number; revenue: number }>();
    for (const trx of todayTrx) {
      for (const item of trx.items) {
        const prev = map.get(item.product_id) || { qty: 0, revenue: 0 };
        map.set(item.product_id, { qty: prev.qty + item.qty, revenue: prev.revenue + item.qty * item.price });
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

  const hourlyData = useMemo(() => {
    const hours = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
    const byHour = new Map<number, number>();
    for (const trx of todayTrx) {
      const hour = Number(trx.trx_time.slice(0, 2));
      if (!Number.isFinite(hour)) continue;
      const clamped = Math.min(Math.max(hour, hours[0]), hours[hours.length - 1]);
      byHour.set(clamped, (byHour.get(clamped) || 0) + trx.total);
    }
    const data = hours.map((hour) => ({ hour, label: `${String(hour).padStart(2, '0')}:00`, amount: byHour.get(hour) || 0 }));
    return { data, maxAmount: Math.max(1, ...data.map((d) => d.amount)) };
  }, [todayTrx]);

  const recent = transactions.slice(0, 5);

  const kpis = [
    {
      label: 'Penjualan Hari Ini',
      value: <AnimatedCounter value={metrics.totalSales} format={rupiah} />,
      note: metrics.totalCount > 0 ? `${angka(metrics.totalCount)} transaksi hari ini` : 'Belum ada transaksi hari ini',
      tone: 'text-emerald-600',
      icon: <Receipt className="h-3.5 w-3.5" />,
      delay: '60ms',
    },
    {
      label: 'Jumlah Transaksi',
      value: <AnimatedCounter value={metrics.totalCount} format={(n) => `${angka(n)} Struk`} />,
      note: `${angka(metrics.totalItemsSold)} item terjual hari ini`,
      tone: 'text-blue-600',
      icon: <ShoppingBag className="h-3.5 w-3.5" />,
      delay: '120ms',
    },
    {
      label: 'Rata-rata Transaksi',
      value: <AnimatedCounter value={metrics.avgTicket} format={rupiah} />,
      note: 'nilai keranjang rata-rata',
      tone: 'text-slate-400',
      icon: <ArrowRight className="h-3.5 w-3.5" />,
      delay: '180ms',
    },
    {
      label: 'Transaksi Tersimpan',
      value: <AnimatedCounter value={transactions.length} format={(n) => `${angka(n)} Data`} />,
      note: 'riwayat tersimpan di server',
      tone: 'text-emerald-600',
      icon: <CloudCheck className="h-3.5 w-3.5" />,
      delay: '240ms',
    },
  ];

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
          <div className="grid grid-cols-1 gap-px bg-slate-200 sm:grid-cols-2 lg:grid-cols-4">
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
                <h3 className="text-[15px] font-bold text-slate-900">Tren Penjualan Per Jam</h3>
                <p className="mt-0.5 text-xs text-slate-500">Distribusi omzet outlet hari ini (07:00 – 21:00 WIB)</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                {hoveredHour !== null ? (
                  <span>Pukul {String(hoveredHour).padStart(2, '0')}:00 — <strong className="text-blue-700">{rupiah(hourlyData.data.find((d) => d.hour === hoveredHour)?.amount || 0)}</strong></span>
                ) : (
                  <>
                    <span className="hidden sm:inline">Hari Ini</span>
                    <span className="sm:hidden">Omzet / jam</span>
                  </>
                )}
              </div>
            </div>

            <div className="relative mt-2 flex h-56 items-end gap-1 pt-8 sm:h-60 sm:gap-2">
              <div className="pointer-events-none absolute inset-x-0 bottom-7 top-8 flex flex-col justify-between">
                {[0, 1, 2, 3].map((line) => <div key={line} className="w-full border-b border-dashed border-slate-100" />)}
              </div>
              {hourlyData.data.map((d) => {
                const heightPct = Math.max((d.amount / hourlyData.maxAmount) * 100, d.amount > 0 ? 8 : 3);
                const isHovered = hoveredHour === d.hour;
                return (
                  <button
                    type="button"
                    key={d.hour}
                    onMouseEnter={() => setHoveredHour(d.hour)}
                    onMouseLeave={() => setHoveredHour(null)}
                    onFocus={() => setHoveredHour(d.hour)}
                    onBlur={() => setHoveredHour(null)}
                    aria-label={`Omzet pukul ${d.label}: ${rupiah(d.amount)}`}
                    className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                  >
                    {isHovered && (
                      <div className="absolute -top-1 z-10 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-bold text-white shadow-md sm:px-2.5 sm:text-[11px]">
                        {rupiah(d.amount)}
                      </div>
                    )}
                    <div className="flex h-[calc(100%-26px)] w-full items-end justify-center px-0.5 sm:px-1">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[34px] rounded-t-md transition-all duration-300 ${
                          d.amount === 0 ? 'bg-slate-100' : isHovered ? 'bg-blue-600' : 'bg-blue-200 group-hover:bg-blue-400'
                        }`}
                      />
                    </div>
                    <span className={`mt-2 font-mono-num text-[9px] font-semibold sm:text-[11px] ${isHovered ? 'text-blue-700' : 'text-slate-400'}`}>
                      {d.label.slice(0, 2)}
                    </span>
                  </button>
                );
              })}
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
                      addToCart(product);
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
