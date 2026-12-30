import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Download, Lock } from 'lucide-react';
import supabase from '../lib/supabase';
import { apiFetch, ApiRequestError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, isProPlan } from '../lib/format';
import { summarizeTransactions } from '../lib/reportMetrics';
import ErrorBanner from '../components/ErrorBanner';
import UpgradeModal from '../components/UpgradeModal';
import type { AppError, FinanceOverview, FinanceSummary } from '../types/merchant';

interface TrxItem {
  name: string;
  qty: number;
  price?: number | null;
  discount?: number | null;
  total?: number | null;
  cogs?: number | null;
}

interface Trx {
  id: string | number;
  invoice: string;
  trx_date: string;
  trx_time: string | null;
  customer_name: string | null;
  payment_method: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  status: string | null;
  payment_status: string;
  items: TrxItem[] | null;
  created_at: string | null;
}

type Period = 'today' | 'yesterday' | '7' | '14';

const PERIOD_LABEL: Record<Period, string> = {
  today: 'Hari Ini',
  yesterday: 'Kemarin',
  '7': '7 Hari',
  '14': '14 Hari',
};

function wibDate(offsetDays = 0): string {
  return new Date(Date.now() + 7 * 3600 * 1000 - offsetDays * 86400000).toISOString().slice(0, 10);
}

function periodRange(period: Period): { from: string; to: string } {
  const today = wibDate(0);
  if (period === 'today') return { from: today, to: today };
  if (period === 'yesterday') {
    const yesterday = wibDate(1);
    return { from: yesterday, to: yesterday };
  }
  return { from: wibDate(period === '7' ? 6 : 13), to: today };
}

function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export default function LaporanPage() {
  const { tenant } = useAuth();
  const [transactions, setTransactions] = useState<Trx[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [period, setPeriod] = useState<Period>('today');
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [finance, setFinance] = useState<FinanceSummary | null>(null);
  const [financeLoading, setFinanceLoading] = useState(true);
  const [financeError, setFinanceError] = useState<AppError | null>(null);

  const isPro = isProPlan(tenant?.plan_name);

  const loadFinance = useCallback(async () => {
    if (!isPro) {
      setFinance(null);
      setFinanceError(null);
      setFinanceLoading(false);
      return;
    }
    setFinanceLoading(true);
    const { from, to } = periodRange(period);
    try {
      const res = await apiFetch<FinanceOverview>(
        `/api/v2/panel/finance?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      );
      setFinance(res.summary);
      setFinanceError(null);
    } catch (err) {
      setFinance(null);
      if (err instanceof ApiRequestError) {
        setFinanceError(err.appError);
      } else {
        setFinanceError({
          code: 'SYNC-01',
          title: 'Gagal Memuat Laba Sederhana',
          message: 'Koneksi ke server Nuvora terputus saat mengambil ringkasan keuangan.',
          action: 'Periksa jaringan lalu klik Coba Lagi.',
        });
      }
    } finally {
      setFinanceLoading(false);
    }
  }, [period, isPro]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadFinance(), 0);
    return () => window.clearTimeout(timer);
  }, [loadFinance]);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase
      .from('transactions')
      .select('id,invoice,trx_date,trx_time,customer_name,payment_method,subtotal,discount,tax,total,status,payment_status,items,created_at')
      .order('created_at', { ascending: false })
      .limit(2000);
    if (loadError) {
      setError({
        code: 'SYNC-03',
        title: 'Gagal Memuat Laporan',
        message: 'Data transaksi tidak bisa dibaca dari server.',
        action: 'Klik Coba Lagi untuk memuat ulang.',
      });
    } else {
      setError(null);
      setTransactions((data || []) as Trx[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const dateFiltered = useMemo(() => {
    const { from, to } = periodRange(period);
    return transactions.filter((t) => (t.trx_date || '') >= from && (t.trx_date || '') <= to);
  }, [transactions, period]);

  const summary = useMemo(() => {
    const { from, to } = periodRange(period);
    const report = summarizeTransactions(transactions, from, to);
    const items = report.transactions.reduce((sum, t) => sum + (t.items || []).reduce((s, it) => s + (it.qty || 0), 0), 0);
    const discount = report.transactions.reduce((sum, t) => sum + (t.discount || 0), 0);
    return {
      ...report,
      avg: report.count ? Math.round(report.revenue / report.count) : 0,
      items,
      discount,
      pending: dateFiltered.filter((t) => t.payment_status === 'menunggu' && t.status !== 'Void').length,
    };
  }, [transactions, dateFiltered, period]);

  const byMethod = useMemo(() => {
    const map = new Map<string, number>();
    summary.transactions.forEach((t) => map.set(t.payment_method || '-', (map.get(t.payment_method || '-') || 0) + (t.total || 0)));
    const total = [...map.values()].reduce((a, b) => a + b, 0) || 1;
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name, value, pct: Math.round((value / total) * 100) }));
  }, [summary.transactions]);

  const topProducts = useMemo(() => {
    const map = new Map<string, number>();
    summary.transactions.forEach((t) => (t.items || []).forEach((it) => map.set(it.name, (map.get(it.name) || 0) + (it.qty || 0))));
    const rows = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const max = rows[0]?.[1] || 1;
    return rows.map(([name, qty]) => ({ name, qty, pct: Math.round((qty / max) * 100) }));
  }, [summary.transactions]);

  const exportCsv = () => {
    if (!isPro) {
      setUpgradeOpen(true);
      return;
    }
    const header = ['Invoice', 'Tanggal', 'Jam', 'Pelanggan', 'Metode', 'Subtotal', 'Diskon', 'Pajak', 'Total', 'Status'];
    const rows = dateFiltered.map((t) => [
      t.invoice, t.trx_date, t.trx_time || '', t.customer_name || '', t.payment_method,
      t.subtotal, t.discount, t.tax, t.total,
      t.status === 'Void' ? 'Void' : t.payment_status === 'menunggu' ? 'Menunggu verifikasi' : 'Lunas',
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const { from, to } = periodRange(period);
    link.href = url;
    link.download = `laporan-nuvora-${period}-${from}_${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const cards = [
    { label: 'Pendapatan', value: formatIDR(summary.revenue), tone: 'text-[#0B1536]' },
    { label: 'Transaksi Lunas', value: String(summary.count), tone: 'text-[#0B1536]' },
    { label: 'Rata-rata', value: formatIDR(summary.avg), tone: 'text-[#0B1536]' },
    { label: 'Item Terjual', value: String(summary.items), tone: 'text-[#0B1536]' },
    ...(isPro
      ? [{
          label: 'Untung Produk',
          value: formatIDR(summary.profit),
          tone: 'text-emerald-700',
          note: summary.missingCostCount > 0
            ? `Belum lengkap: ${summary.missingCostCount} item modal belum diisi`
            : 'Dari item terjual dengan modal terisi',
        }]
      : []),
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1536]">Laporan</h1>
          <p className="mt-1 text-sm text-[#526082]">{isPro ? 'Ringkasan penjualan, metode pembayaran, dan produk terlaris.' : 'Ringkasan penjualan harian Paket Gratis.'}</p>
        </div>
        <button type="button" onClick={exportCsv} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-[#013EFB] hover:text-[#013EFB] cursor-pointer">
          {isPro ? <Download className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
          Ekspor CSV {!isPro && <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">PRO</span>}
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {isPro ? (
          (Object.keys(PERIOD_LABEL) as Period[]).map((key) => (
            <button key={key} type="button" onClick={() => setPeriod(key)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${period === key ? 'bg-[#013EFB] text-white' : 'bg-white text-[#526082] ring-1 ring-slate-200 hover:text-[#0B1536]'}`}>
              {PERIOD_LABEL[key]}
            </button>
          ))
        ) : (
          <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">Hari Ini • Paket Gratis</span>
        )}
        {summary.pending > 0 && (
          <span className="ml-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">{summary.pending} QRIS menunggu verifikasi</span>
        )}
      </div>

      <div className={`mt-4 grid grid-cols-2 gap-3 ${isPro ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526082]">{card.label}</div>
            <div className={`mt-1 font-display text-xl font-extrabold ${card.tone}`}>{loading ? '…' : card.value}</div>
            {'note' in card && card.note && (
              <p className={`mt-1 text-[10px] font-semibold ${summary.missingCostCount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{card.note}</p>
            )}
          </div>
        ))}
      </div>

      {!isPro ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><Lock className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-bold text-[#0B1536]">Laba Sederhana <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">Pro</span></h2>
                <p className="mt-0.5 text-xs text-[#526082]">Hitung laba dari penjualan lunas dikurangi pengeluaran dan pembelian stok. Tersedia di Paket Pro.</p>
              </div>
            </div>
            <button type="button" onClick={() => setUpgradeOpen(true)} className="rounded-xl bg-[#013EFB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0032CC] cursor-pointer">
              Lihat Paket Pro
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0B1536]">Laba Setelah Pengeluaran</h2>
              <p className="mt-1 text-xs text-[#526082]">
                Penjualan lunas non-Void − pengeluaran pada periode ini. Pembelian stok tidak dihitung sebagai pengeluaran.
              </p>
            </div>
            <Link
              to="/keuangan"
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#526082] transition hover:border-[#013EFB] hover:text-[#013EFB]"
            >
              Kelola Keuangan
            </Link>
          </div>

          {financeError ? (
            <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">{financeError.title}</span>
                <span className="rounded-full bg-rose-200 px-2 py-0.5 font-mono text-[10px] font-bold uppercase">{financeError.code}</span>
              </div>
              <p className="mt-1 leading-relaxed">{financeError.message}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="leading-relaxed text-rose-700">{financeError.action}</span>
                <button
                  type="button"
                  onClick={() => void loadFinance()}
                  className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                >
                  Coba Lagi
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#F8FAFF] px-3.5 py-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526082]">Penjualan</div>
                <div className="mt-1 font-mono text-base font-bold text-[#0B1536]">
                  {loading ? '…' : formatIDR(summary.revenue)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAFF] px-3.5 py-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526082]">Pengeluaran</div>
                <div className="mt-1 font-mono text-base font-bold text-rose-600">
                  {financeLoading || !finance ? '…' : formatIDR(finance.expenses)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAFF] px-3.5 py-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526082]">Laba Sederhana</div>
                <div
                  className={`mt-1 font-mono text-base font-bold ${
                    summary.revenue - (finance?.expenses || 0) < 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {financeLoading || !finance
                    ? '…'
                    : summary.revenue - finance.expenses < 0
                    ? `Rugi ${formatIDR(Math.abs(summary.revenue - finance.expenses))}`
                    : formatIDR(summary.revenue - finance.expenses)}
                </div>
              </div>
            </div>
          )}
        </div>

      )}

      {isPro ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
            <h2 className="text-sm font-bold text-[#0B1536]">Metode Pembayaran</h2>
            {loading ? (
              <p className="mt-3 text-xs text-slate-400">Memuat…</p>
            ) : byMethod.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">Belum ada transaksi lunas pada periode ini.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {byMethod.map((m) => (
                  <div key={m.name}>
                    <div className="flex justify-between text-xs font-semibold text-slate-600">
                      <span>{m.name}</span>
                      <span className="font-mono">{formatIDR(m.value)} · {m.pct}%</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className="h-1.5 rounded-full bg-[#013EFB]" style={{ width: `${m.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
            <h2 className="text-sm font-bold text-[#0B1536]">Produk Terlaris</h2>
            {loading ? (
              <p className="mt-3 text-xs text-slate-400">Memuat…</p>
            ) : topProducts.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">Belum ada produk terjual pada periode ini.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {topProducts.map((p) => (
                  <div key={p.name}>
                    <div className="flex justify-between text-xs font-semibold text-slate-600">
                      <span className="truncate pr-2">{p.name}</span>
                      <span>{p.qty} item</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${p.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      ) : (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><Lock className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-bold text-[#0B1536]">Analitik lengkap & ekspor tersedia di Paket Pro <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">Pro</span></h2>
                <p className="mt-0.5 text-xs text-[#526082]">Buka laporan per periode, metode pembayaran, produk terlaris, dan unduh CSV dengan Paket Pro.</p>
              </div>
            </div>
            <button type="button" onClick={() => setUpgradeOpen(true)} className="rounded-xl bg-[#013EFB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0032CC] cursor-pointer">
              Lihat Paket Pro
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
        <h2 className="text-sm font-bold text-[#0B1536]">Transaksi Terbaru</h2>
        {loading ? (
          <p className="mt-3 text-xs text-slate-400">Memuat…</p>
        ) : dateFiltered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <BarChart3 className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">Belum ada transaksi pada periode ini</p>
            <p className="text-xs text-slate-400">Transaksi dari POS akan muncul di sini.</p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Invoice</th>
                  <th className="py-2 pr-3 font-semibold">Waktu</th>
                  <th className="py-2 pr-3 font-semibold">Pelanggan</th>
                  <th className="py-2 pr-3 font-semibold">Metode</th>
                  <th className="py-2 pr-3 text-right font-semibold">Total</th>
                  <th className="py-2 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {dateFiltered.slice(0, 10).map((t) => (
                  <tr key={t.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-[#0B1536]">{t.invoice}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.trx_date} {t.trx_time || ''}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.customer_name || 'Pelanggan Umum'}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.payment_method}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[13px]">{formatIDR(t.total)}</td>
                    <td className="py-2.5 text-right">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        t.status === 'Void'
                          ? 'bg-rose-50 text-rose-700'
                          : t.payment_status === 'menunggu'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}>
                        {t.status === 'Void' ? 'Void' : t.payment_status === 'menunggu' ? 'Menunggu' : 'Lunas'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <UpgradeModal open={upgradeOpen} currentPlan={tenant?.plan_name || 'Gratis'} onClose={() => setUpgradeOpen(false)} />
    </div>
  );
}
