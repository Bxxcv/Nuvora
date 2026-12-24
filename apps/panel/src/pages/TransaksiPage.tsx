import { useCallback, useEffect, useMemo, useState } from 'react';
import { Receipt, Search, X } from 'lucide-react';
import supabase from '../lib/supabase';
import { formatIDR } from '../lib/format';
import ErrorBanner from '../components/ErrorBanner';
import type { AppError } from '../types/merchant';

interface TrxItem {
  name: string;
  qty: number;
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
}

type Filter = 'all' | 'lunas' | 'menunggu';

export default function TransaksiPage() {
  const [transactions, setTransactions] = useState<Trx[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [detail, setDetail] = useState<Trx | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase
      .from('transactions')
      .select('id,invoice,trx_date,trx_time,customer_name,payment_method,subtotal,discount,tax,total,status,payment_status,items')
      .order('created_at', { ascending: false })
      .limit(500);
    if (loadError) {
      setError({
        code: 'SYNC-03',
        title: 'Gagal Memuat Transaksi',
        message: 'Riwayat transaksi tidak bisa dibaca dari server.',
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      const matchSearch = !q || t.invoice.toLowerCase().includes(q) || (t.customer_name || '').toLowerCase().includes(q);
      const matchFilter = filter === 'all' || (filter === 'lunas' ? t.payment_status !== 'menunggu' : t.payment_status === 'menunggu');
      return matchSearch && matchFilter;
    });
  }, [transactions, search, filter]);

  const totalLunas = useMemo(
    () => filtered.filter((t) => t.payment_status !== 'menunggu').reduce((sum, t) => sum + (t.total || 0), 0),
    [filtered],
  );

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'Semua' },
    { key: 'lunas', label: 'Lunas' },
    { key: 'menunggu', label: 'Menunggu' },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1536]">Transaksi</h1>
          <p className="mt-1 text-sm text-[#526082]">Riwayat penjualan outlet - {formatIDR(totalLunas)} lunas pada daftar ini.</p>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />
        </div>
      )}

      <div className="mt-5 rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              aria-label="Cari transaksi berdasarkan invoice atau pelanggan"
              maxLength={80}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari invoice atau pelanggan…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#0B1536] transition-all focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
            />
          </div>
          <div className="flex gap-1.5">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${filter === f.key ? 'bg-[#013EFB] text-white' : 'bg-[#F3F7FF] text-[#526082] hover:text-[#0B1536]'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Memuat transaksi…</div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Receipt className="h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">Belum ada transaksi</p>
              <p className="text-xs text-slate-400">Transaksi dari POS akan muncul di sini.</p>
            </div>
          ) : (
            <table className="w-full min-w-[600px] text-left text-sm">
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
                {filtered.slice(0, 100).map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setDetail(t)}
                    className="cursor-pointer border-b border-slate-50 transition last:border-0 hover:bg-[#F8FAFF]"
                  >
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-[#0B1536]">{t.invoice}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.trx_date} {t.trx_time || ''}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.customer_name || 'Pelanggan Umum'}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.payment_method}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[13px]">{formatIDR(t.total)}</td>
                    <td className="py-2.5 text-right">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${t.payment_status === 'menunggu' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {t.payment_status === 'menunggu' ? 'Menunggu' : 'Lunas'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup detail" onClick={() => setDetail(null)} className="absolute inset-0 bg-[#0B1536]/45 backdrop-blur-[2px]" />
          <div className="relative w-full max-w-md rounded-3xl border border-blue-100 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B1536]">{detail.invoice}</h2>
                <p className="mt-0.5 text-xs text-[#526082]">{detail.trx_date} {detail.trx_time || ''} · {detail.customer_name || 'Pelanggan Umum'}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)} aria-label="Tutup" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <ul className="mt-4 divide-y divide-slate-50">
              {(detail.items || []).map((it, i) => (
                <li key={i} className="flex justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate text-slate-700">{it.name}</span>
                  <span className="shrink-0 text-slate-500">× {it.qty}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between text-slate-500"><dt>Subtotal</dt><dd className="font-mono">{formatIDR(detail.subtotal)}</dd></div>
              <div className="flex justify-between text-slate-500"><dt>Diskon</dt><dd className="font-mono">-{formatIDR(detail.discount)}</dd></div>
              <div className="flex justify-between text-slate-500"><dt>Pajak</dt><dd className="font-mono">{formatIDR(detail.tax)}</dd></div>
              <div className="flex justify-between pt-1 text-base font-bold text-[#0B1536]"><dt>Total</dt><dd className="font-mono">{formatIDR(detail.total)}</dd></div>
            </dl>
            <p className="mt-3 text-[11px] text-slate-400">
              Metode {detail.payment_method} · Status {detail.payment_status === 'menunggu' ? 'menunggu verifikasi' : 'lunas'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
