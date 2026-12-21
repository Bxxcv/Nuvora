import { useCallback, useEffect, useState } from 'react';
import { Clock, History, RefreshCw, ShieldCheck } from 'lucide-react';
import supabase from '../lib/supabase';
import { formatIDR, formatRelativeDate } from '../lib/format';
import ErrorBanner from '../components/ErrorBanner';
import type { AppError } from '../types/merchant';

interface TrxRow {
  id: string | number;
  invoice: string;
  customer_name: string | null;
  total: number;
  payment_method: string;
  trx_date: string;
  trx_time: string | null;
  created_at: string | null;
  verified_at: string | null;
}

export default function PersetujuanPage() {
  const [pending, setPending] = useState<TrxRow[]>([]);
  const [history, setHistory] = useState<TrxRow[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [pendingRes, historyRes] = await Promise.all([
      supabase
        .from('transactions')
        .select('id,invoice,customer_name,total,payment_method,trx_date,trx_time,created_at,verified_at')
        .eq('payment_status', 'menunggu')
        .order('created_at', { ascending: false }),
      supabase
        .from('transactions')
        .select('id,invoice,customer_name,total,payment_method,trx_date,trx_time,created_at,verified_at')
        .not('verified_at', 'is', null)
        .order('verified_at', { ascending: false })
        .limit(20),
    ]);
    if (pendingRes.error || historyRes.error) {
      setError({
        code: 'SYNC-03',
        title: 'Gagal Memuat Persetujuan',
        message: 'Daftar transaksi yang menunggu verifikasi tidak bisa dibaca dari server.',
        action: 'Klik Coba Lagi untuk memuat ulang.',
      });
    } else {
      setError(null);
      setPending((pendingRes.data || []) as TrxRow[]);
      setHistory((historyRes.data || []) as TrxRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const totalPending = pending.reduce((sum, t) => sum + (t.total || 0), 0);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1536]">Persetujuan</h1>
          <p className="mt-1 text-sm text-[#526082]">Transaksi QRIS yang menunggu verifikasi dan riwayat persetujuannya.</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-[#013EFB] hover:text-[#013EFB] cursor-pointer">
          <RefreshCw className="h-4 w-4" /> Muat Ulang
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526082]">Menunggu Verifikasi</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-amber-600">{loading ? '…' : pending.length}</div>
        </div>
        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526082]">Nilai Menunggu</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-[#0B1536]">{loading ? '…' : formatIDR(totalPending)}</div>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#0B1536]">
          <Clock className="h-4 w-4 text-amber-600" /> Menunggu Persetujuan
        </h2>
        {loading ? (
          <p className="mt-3 text-xs text-slate-400">Memuat…</p>
        ) : pending.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <ShieldCheck className="h-8 w-8 text-emerald-400" />
            <p className="text-sm font-semibold text-slate-600">Tidak ada yang menunggu</p>
            <p className="text-xs text-slate-400">QRIS yang belum diverifikasi akan tampil di sini.</p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Invoice</th>
                  <th className="py-2 pr-3 font-semibold">Waktu</th>
                  <th className="py-2 pr-3 font-semibold">Pelanggan</th>
                  <th className="py-2 pr-3 font-semibold">Metode</th>
                  <th className="py-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((t) => (
                  <tr key={t.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-[#0B1536]">{t.invoice}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.trx_date} {t.trx_time || ''}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.customer_name || 'Pelanggan Umum'}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.payment_method}</td>
                    <td className="py-2.5 text-right font-mono text-[13px]">{formatIDR(t.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
          Verifikasi dilakukan kasir dari aplikasi POS setelah dana masuk. Panel hanya memantau.
        </p>
      </div>

      <div className="mt-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="flex items-center gap-2 text-sm font-bold text-[#0B1536]">
            <History className="h-4 w-4 text-[#013EFB]" /> Riwayat Persetujuan
            <span className="rounded-full bg-[#F3F7FF] px-2 py-0.5 text-[10px] font-bold text-[#526082]">opsional</span>
          </span>
          <span className="text-xs font-semibold text-[#013EFB]">{showHistory ? 'Sembunyikan' : 'Tampilkan'}</span>
        </button>
        {showHistory && (
          <div className="mt-3">
            {loading ? (
              <p className="text-xs text-slate-400">Memuat…</p>
            ) : history.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada riwayat verifikasi.</p>
            ) : (
              <ul className="divide-y divide-slate-50">
                {history.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-semibold text-[#0B1536]">{t.invoice}</div>
                      <div className="text-[11px] text-slate-400">Diverifikasi {formatRelativeDate(t.verified_at || undefined)}</div>
                    </div>
                    <span className="shrink-0 font-mono text-[13px] font-semibold text-emerald-700">{formatIDR(t.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
