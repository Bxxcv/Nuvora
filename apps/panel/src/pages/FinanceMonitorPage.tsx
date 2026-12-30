import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, ApiRequestError } from '../lib/api';
import supabase from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, isProPlan } from '../lib/format';
import ErrorBanner from '../components/ErrorBanner';
import UpgradeModal from '../components/UpgradeModal';
import type { AppError, FinanceOverview } from '../types/merchant';

type Period = 'today' | 'month' | 'year' | 'all' | 'custom';
type FinanceItem = {
  id: number;
  type: 'expense' | 'purchase';
  date: string;
  title: string;
  detail: string;
  amount: number;
  source: string;
  created_at: string;
  created_by: string | null;
  recorded_by: string;
};

const PAGE_SIZE = 20;

function jakartaDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function periodBounds(period: Period, selectedYear: number, from: string, to: string) {
  const today = jakartaDate();
  if (period === 'today') return { from: today, to: today };
  if (period === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  if (period === 'year') return { from: `${selectedYear}-01-01`, to: selectedYear === Number(today.slice(0, 4)) ? today : `${selectedYear}-12-31` };
  if (period === 'custom') return { from, to };
  return { from: '2000-01-01', to: today };
}

function periodLabel(period: Period) {
  return ({ today: 'Hari ini', month: 'Bulan ini', year: 'Tahun', all: 'Semua', custom: 'Rentang tanggal' })[period];
}

export default function FinanceMonitorPage() {
  const { tenant } = useAuth();
  const isPro = isProPlan(tenant?.plan_name);
  const currentYear = Number(jakartaDate().slice(0, 4));
  const [period, setPeriod] = useState<Period>('month');
  const [year, setYear] = useState(currentYear);
  const [customFrom, setCustomFrom] = useState(`${currentYear}-01-01`);
  const [customTo, setCustomTo] = useState(jakartaDate());
  const [page, setPage] = useState(0);
  const [finance, setFinance] = useState<FinanceOverview | null>(null);
  const [items, setItems] = useState<FinanceItem[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const range = useMemo(() => periodBounds(period, year, customFrom, customTo), [period, year, customFrom, customTo]);
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));

  const load = useCallback(async () => {
    if (!isPro) {
      setLoading(false);
      return;
    }
    if (range.from > range.to) {
      setError({
        code: 'VAL-01',
        title: 'Rentang Tanggal Tidak Valid',
        message: 'Tanggal awal lebih besar daripada tanggal akhir.',
        action: 'Perbaiki rentang tanggal lalu coba lagi.',
      });
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const summaryPromise = apiFetch<FinanceOverview>(
        `/api/v2/panel/finance?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`
      );
      const expensePromise = supabase.from('expenses')
        .select('id,expense_date,category,description,paid_to,amount,note,money_source,created_at,created_by', { count: 'exact' })
        .gte('expense_date', range.from)
        .lte('expense_date', range.to)
        .order('created_at', { ascending: false })
        .range(0, (page + 1) * PAGE_SIZE - 1);
      const purchasePromise = supabase.from('purchases')
        .select('id,purchase_date,product_name,qty,unit_cost,total,supplier,note,money_source,created_at,created_by', { count: 'exact' })
        .gte('purchase_date', range.from)
        .lte('purchase_date', range.to)
        .order('created_at', { ascending: false })
        .range(0, (page + 1) * PAGE_SIZE - 1);
      const [summary, expenseResult, purchaseResult] = await Promise.all([summaryPromise, expensePromise, purchasePromise]);
      if (expenseResult.error) throw expenseResult.error;
      if (purchaseResult.error) throw purchaseResult.error;

      const expenses = expenseResult.data ?? [];
      const purchases = purchaseResult.data ?? [];
      const actorIds = [...new Set([...expenses, ...purchases].map((row) => row.created_by).filter((id): id is string => Boolean(id)))];
      const actorResult = actorIds.length
        ? await supabase.from('profiles').select('user_id,full_name,email').in('user_id', actorIds)
        : { data: [], error: null };
      if (actorResult.error) throw actorResult.error;
      const actorNames = new Map((actorResult.data ?? []).map((actor) => [
        actor.user_id,
        actor.full_name || actor.email || 'Pemilik',
      ]));
      const expenseItems: FinanceItem[] = expenses.map((item) => ({
        id: item.id,
        type: 'expense',
        date: item.expense_date,
        title: item.description,
        detail: `${item.category} · ${item.paid_to || 'Tanpa penerima'}${item.note ? ` · ${item.note}` : ''}`,
        amount: Number(item.amount),
        source: item.money_source === 'laci' ? 'Uang di laci' : 'Uang pemilik',
        created_at: item.created_at,
        created_by: item.created_by,
        recorded_by: actorNames.get(item.created_by || '') || 'Pemilik',
      }));
      const purchaseItems: FinanceItem[] = purchases.map((item) => ({
        id: item.id,
        type: 'purchase',
        date: item.purchase_date,
        title: item.product_name,
        detail: `${item.qty} × ${formatIDR(Number(item.unit_cost))}${item.supplier ? ` · ${item.supplier}` : ''}${item.note ? ` · ${item.note}` : ''}`,
        amount: Number(item.total),
        source: item.money_source === 'laci' ? 'Uang di laci' : 'Uang pemilik',
        created_at: item.created_at,
        created_by: item.created_by,
        recorded_by: actorNames.get(item.created_by || '') || 'Pemilik',
      }));
      setFinance(summary);
      setCount((expenseResult.count ?? 0) + (purchaseResult.count ?? 0));
      const mergedItems = [...expenseItems, ...purchaseItems].sort((a, b) => b.created_at.localeCompare(a.created_at));
      setItems(mergedItems.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE));
    } catch (err) {
      setFinance(null);
      setItems([]);
      setError(err instanceof ApiRequestError ? err.appError : {
        code: 'SYNC-03',
        title: 'Gagal Memuat Pemantauan Keuangan',
        message: 'Riwayat dan ringkasan tidak bisa dibaca dari server.',
        action: 'Periksa koneksi lalu klik Coba Lagi.',
      });
    } finally {
      setLoading(false);
    }
  }, [isPro, page, range.from, range.to]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const setPeriodFilter = (value: Period) => {
    setPage(0);
    setPeriod(value);
  };

  if (!isPro) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center px-4 py-8">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <h1 className="text-xl font-extrabold text-slate-900">Keuangan tersedia di Paket Pro</h1>
          <p className="mt-2 text-sm text-slate-500">Pemantauan pengeluaran dan pembelian tersedia untuk outlet Paket Pro.</p>
          <button type="button" onClick={() => setUpgradeOpen(true)} className="mt-4 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white">Lihat Paket Pro</button>
          <UpgradeModal open={upgradeOpen} currentPlan={tenant?.plan_name || 'Gratis'} onClose={() => setUpgradeOpen(false)} />
        </div>
      </div>
    );
  }

  const summary = finance?.summary;
  const summaryCards = [
    { label: 'Pengeluaran', value: summary ? formatIDR(summary.expenses) : '—', tone: 'text-rose-600' },
    { label: 'Pembelian stok', value: summary ? formatIDR(summary.purchases) : '—', tone: 'text-blue-700' },
    { label: 'Penjualan lunas', value: summary ? formatIDR(summary.sales) : '—', tone: 'text-slate-900' },
    { label: 'Laba sederhana', value: summary ? formatIDR(summary.profit) : '—', tone: 'text-emerald-700' },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#0B1536]">Pemantauan Keuangan</h1>
        <p className="mt-1 text-sm text-[#526082]">Ringkasan dan riwayat pengeluaran serta pembelian. Pencatatan dilakukan dari aplikasi POS.</p>
      </div>

      {error && <div className="mt-4"><ErrorBanner error={error} onRetry={() => void load()} onDismiss={() => setError(null)} /></div>}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {(['today', 'month', 'year', 'all', 'custom'] as const).map((value) => (
          <button key={value} type="button" onClick={() => setPeriodFilter(value)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${period === value ? 'bg-[#013EFB] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
            {periodLabel(value)}
          </button>
        ))}
        {period === 'year' && (
          <select aria-label="Pilih tahun" value={year} onChange={(event) => { setYear(Number(event.target.value)); setPage(0); }} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
            {Array.from({ length: Math.max(1, currentYear - 2019 + 1) }, (_, index) => currentYear - index).map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        )}
        {period === 'custom' && (
          <div className="flex flex-wrap gap-2">
            <label className="text-xs text-slate-500">Dari <input type="date" value={customFrom} onChange={(event) => { setCustomFrom(event.target.value); setPage(0); }} className="ml-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5" /></label>
            <label className="text-xs text-slate-500">Sampai <input type="date" value={customTo} onChange={(event) => { setCustomTo(event.target.value); setPage(0); }} className="ml-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5" /></label>
          </div>
        )}
      </div>
      <p className="mt-2 text-[11px] text-slate-500">Rentang {range.from} – {range.to}</p>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map((card) => <div key={card.label} className="rounded-2xl border border-blue-100 bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{card.label}</p>
          <p className={`mt-1 text-lg font-extrabold ${card.tone}`}>{loading ? '…' : card.value}</p>
        </div>)}
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-blue-100 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-800">Riwayat ({count})</h2>
          <span className="text-[11px] text-slate-500">{periodLabel(period)}</span>
        </div>
        {loading ? <p className="p-8 text-center text-sm text-slate-500">Memuat riwayat…</p> : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">Tidak ada pengeluaran atau pembelian pada periode ini.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => <div key={`${item.type}-${item.id}`} className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">{item.title}</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">{item.type === 'expense' ? 'Pengeluaran' : 'Pembelian'} · {item.detail}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">{item.date} · Dicatat oleh {item.recorded_by} · {item.source}</p>
              </div>
              <p className="text-sm font-bold text-slate-800">{formatIDR(item.amount)}</p>
            </div>)}
          </div>
        )}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
          <button type="button" disabled={page === 0 || loading} onClick={() => setPage((value) => Math.max(0, value - 1))} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40">Sebelumnya</button>
          <span className="text-xs text-slate-500">Halaman {page + 1} dari {pageCount}</span>
          <button type="button" disabled={page + 1 >= pageCount || loading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40">Berikutnya</button>
        </div>
      </div>
    </div>
  );
}
