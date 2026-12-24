import { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, Clock, Printer, ReceiptText, X } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { formatTanggal, rupiah } from '../lib/format';
import type { Transaction } from '../lib/types';
import { ReceiptPaper } from './ReceiptPaper';

export default function PaymentSuccessModal({
  open,
  transaction,
  onClose,
  onViewReceipt,
}: {
  open: boolean;
  transaction: Transaction | null;
  onClose: () => void;
  onViewReceipt: () => void;
}) {
  const { settings } = usePos();
  const [printed, setPrinted] = useState(false);
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !transaction) return;
    const timer = window.setTimeout(() => {
      window.print();
      setPrinted(true);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [open, transaction]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !transaction) return null;

  const pending = transaction.payment_status === 'menunggu';

  return (
    <>
      <div
        className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-2.5 backdrop-blur-sm animate-fade-in sm:p-4"
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="flex max-h-[calc(100dvh-20px)] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl outline-none animate-pop-in sm:max-h-[92vh]"
        >
          <div className="relative overflow-hidden bg-linear-to-b from-emerald-50 to-white px-5 pb-5 pt-6 text-center">
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup konfirmasi pembayaran"
              className="absolute right-3 top-3 rounded-xl p-2 text-slate-400 transition hover:bg-white hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
            <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ring-8 ${pending ? 'bg-amber-100 text-amber-700 ring-amber-50' : 'bg-emerald-100 text-emerald-700 ring-emerald-50'}`}>
              {pending ? <Clock className="h-8 w-8" strokeWidth={1.75} /> : <CheckCircle2 className="h-8 w-8" strokeWidth={1.75} />}
            </div>
            <h3 id={titleId} className="mt-4 font-display text-xl font-extrabold tracking-tight text-slate-950">
              {pending ? 'Pesanan QRIS Berhasil Dicatat' : 'Pembayaran Berhasil'}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {pending
                ? 'Pesanan masuk antrean verifikasi. Stok dan laporan diperbarui setelah dana QRIS diverifikasi kasir.'
                : 'Pesanan berhasil diproses dan struk disiapkan otomatis.'}
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600">
              {printed ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Printer className="h-3.5 w-3.5 text-blue-600" />}
              {printed ? 'Struk selesai dicetak otomatis' : 'Menyiapkan struk otomatis…'}
            </div>
          </div>

          <div className="scroll-thin overflow-y-auto px-5 pb-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono-num truncate text-xs font-bold text-slate-900">{transaction.invoice}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {transaction.customer_name} · {formatTanggal(transaction.trx_date)} {transaction.trx_time}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total</p>
                  <p className="font-mono-num text-lg font-extrabold text-slate-950">{rupiah(transaction.total)}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-slate-200 pt-3 text-[11px] text-slate-600">
                <span className="rounded-lg bg-white px-2.5 py-1 font-semibold ring-1 ring-slate-200">{transaction.payment_method}</span>
                {transaction.payment_method === 'Tunai' && transaction.cash_received > 0 && (
                  <>
                    <span>Dibayar <b className="font-mono-num text-slate-800">{rupiah(transaction.cash_received)}</b></span>
                    <span>Kembalian <b className="font-mono-num text-emerald-700">{rupiah(transaction.change_amount)}</b></span>
                  </>
                )}
                {pending && <span className="rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-700 ring-1 ring-amber-200">Menunggu verifikasi QRIS</span>}
              </div>
            </div>
            <p className="mt-2.5 text-center text-[10.5px] leading-relaxed text-slate-400">
              Jika dialog cetak tidak muncul, gunakan tombol di bawah untuk membuka dan mencetak struk.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t border-slate-100 px-5 py-4 min-[380px]:grid-cols-2">
            <button
              type="button"
              onClick={onViewReceipt}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
            >
              <ReceiptText className="h-4 w-4" /> Lihat & Cetak Struk
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700"
            >
              Transaksi Baru
            </button>
          </div>
        </div>
      </div>

      <div className="receipt-print-sheet" aria-hidden="true">
        <ReceiptPaper transaction={transaction} settings={settings} />
      </div>
    </>
  );
}
