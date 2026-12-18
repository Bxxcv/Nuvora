import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CloudCheck,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import AnimatedCounter from '../components/AnimatedCounter';
import StatusBadge from '../components/StatusBadge';
import ReceiptModal from '../components/ReceiptModal';
import { NuvoraMascotAvatar } from '../components/NuvoraLogo';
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

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6">
      <div className="space-y-5">
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-[#0B132B] via-[#101D42] to-[#173075] p-4 text-white shadow-sm sm:p-5">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="hidden shrink-0 rounded-2xl bg-white/10 p-1.5 backdrop-blur-sm sm:block">
              <NuvoraMascotAvatar size={52} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-blue-200 ring-1 ring-blue-400/30">Outlet Aktif</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${connection === 'online' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/25 text-amber-200'}`}>
                  {connection === 'online' ? 'Terhubung ke Server' : 'Tidak Ada Koneksi'}
                </span>
              </div>
              <h2 className="mt-1.5 truncate text-lg font-extrabold tracking-tight sm:text-xl">
                {ucapanWaktu()}, {settings.cashier_name}!
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
                {settings.outlet_name} • Pantau omzet harian dan kelola transaksi kasir dengan cepat.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/transaksi')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <Receipt className="h-4 w-4" />
              <span>Lihat Transaksi</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/kasir')}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-950/40 transition hover:bg-blue-400 active:scale-[0.98]"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Buka Halaman Kasir</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-md" style={{ animationDelay: '60ms' }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500">Penjualan Hari Ini</p>
                <p className="num mt-2 truncate text-2xl font-extrabold tracking-tight text-slate-950">
                  <AnimatedCounter value={metrics.totalSales} format={rupiah} />
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-500">
              {metrics.totalCount > 0 ? `${angka(metrics.totalCount)} transaksi hari ini` : 'Belum ada transaksi hari ini'}
            </div>
          </div>

          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-md" style={{ animationDelay: '120ms' }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500">Jumlah Transaksi</p>
                <p className="num mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                  <AnimatedCounter value={metrics.totalCount} format={(n) => `${angka(n)} Struk`} />
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Receipt className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <ShoppingBag className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-semibold text-slate-700"><AnimatedCounter value={metrics.totalItemsSold} format={angka} /> item</span>
              <span>terjual hari ini</span>
            </div>
          </div>

          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-md" style={{ animationDelay: '180ms' }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500">Rata-rata Transaksi</p>
                <p className="num mt-2 truncate text-2xl font-extrabold tracking-tight text-slate-950">
                  <AnimatedCounter value={metrics.avgTicket} format={rupiah} />
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-500">nilai keranjang rata-rata</div>
          </div>

          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-md" style={{ animationDelay: '240ms' }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500">Transaksi Tersimpan</p>
                <p className="num mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                  <AnimatedCounter value={transactions.length} format={(n) => `${angka(n)} Data`} />
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CloudCheck className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-500">seluruh riwayat tersimpan di server</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7" style={{ animationDelay: '300ms' }}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">Tren Penjualan Per Jam</h3>
                <p className="text-xs text-slate-500">Distribusi omzet outlet hari ini (07:00 – 21:00 WIB)</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {hoveredHour !== null ? (
                  <span>Pukul {String(hoveredHour).padStart(2, '0')}:00 — <strong className="text-blue-700">{rupiah(hourlyData.data.find((d) => d.hour === hoveredHour)?.amount || 0)}</strong></span>
                ) : (
                  <span className="hidden sm:inline">Arahkan kursor ke grafik untuk detail</span>
                )}
                {hoveredHour === null && <span className="sm:hidden">Omzet per jam</span>}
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
                      <div className="absolute -top-1 z-10 whitespace-nowrap rounded-lg bg-[#0B132B] px-2 py-1 text-[10px] font-bold text-white shadow-md sm:px-2.5 sm:text-[11px]">
                        {rupiah(d.amount)}
                      </div>
                    )}
                    <div className="flex h-[calc(100%-26px)] w-full items-end justify-center px-0.5 sm:px-1">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[36px] rounded-t-lg transition-all duration-300 sm:rounded-t-xl ${
                          d.amount === 0 ? 'bg-slate-100' : isHovered ? 'bg-blue-600 shadow-md shadow-blue-600/25' : 'bg-gradient-to-t from-blue-600 to-blue-400 group-hover:from-blue-700 group-hover:to-blue-500'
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

          <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5" style={{ animationDelay: '360ms' }}>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Award className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Produk Terlaris</h3>
                  <p className="text-xs text-slate-500">Berdasarkan jumlah terjual hari ini</p>
                </div>
              </div>
              <button type="button" onClick={() => navigate('/produk')} className="shrink-0 text-xs font-semibold text-blue-600 transition hover:text-blue-800">
                Semua Produk
              </button>
            </div>

            <div className="space-y-3">
              {topProducts.map(({ product, qty, revenue }, idx) => (
                <div key={product.id} className="group flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5 transition hover:border-blue-200 hover:bg-blue-50/30 sm:gap-3">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${idx === 0 ? 'bg-blue-600 text-white' : idx === 1 ? 'bg-[#0B132B] text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {idx + 1}
                  </span>
                  <img src={product.image} alt={product.name} className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-slate-200 sm:h-11 sm:w-11" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-slate-900">{product.name}</p>
                      <span className="num shrink-0 text-xs font-bold text-blue-700">{qty} {product.unit}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                        <div className="h-full rounded-full bg-blue-600 transition-all duration-500" style={{ width: `${Math.round((qty / maxSold) * 100)}%` }} />
                      </div>
                      <span className="num text-[11px] font-medium text-slate-500">{rupiah(revenue)}</span>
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
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-blue-500 hover:bg-blue-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    + Kasir
                  </button>
                </div>
              ))}
              {!topProducts.length && (
                <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                  Belum ada produk terjual hari ini.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '420ms' }}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">Transaksi Terbaru</h3>
              <p className="text-xs text-slate-500">Pantau riwayat transaksi yang tersimpan di server</p>
            </div>
            <button type="button" onClick={() => navigate('/transaksi')} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
              <span>Lihat Semua</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">No. Struk</th>
                  <th className="pb-3 pr-4">Waktu</th>
                  <th className="pb-3 pr-4">Pelanggan</th>
                  <th className="pb-3 pr-4">Metode</th>
                  <th className="pb-3 pr-4 text-right">Total</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((trx) => (
                  <tr key={trx.id} className="transition hover:bg-slate-50/80">
                    <td className="font-mono-num py-3 pr-4 font-bold text-slate-900">{trx.invoice}</td>
                    <td className="tabular-nums py-3 pr-4 text-slate-500">{trx.trx_date} · {trx.trx_time}</td>
                    <td className="py-3 pr-4 font-medium text-slate-700">{trx.customer_name}</td>
                    <td className="py-3 pr-4"><span className="rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{trx.payment_method}</span></td>
                    <td className="font-mono-num py-3 pr-4 text-right font-bold text-slate-900">{rupiah(trx.total)}</td>
                    <td className="py-3 pr-4"><StatusBadge status={trx.status} compact /></td>
                    <td className="py-3 text-right">
                      <button type="button" onClick={() => setReceipt(trx)} className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-600 hover:text-white">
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
