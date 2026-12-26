import { useEffect, useId, useRef, useState } from 'react';
import { Check, MessageCircle, Printer, ReceiptText, X } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { diskonLabel, formatTanggal, isProPlan, itemNetTotal, rupiah } from '../lib/format';
import type { Settings, Transaction } from '../lib/types';
import { ReceiptPaper } from './ReceiptPaper';

function receiptText(transaction: Transaction, settings: Settings, isPro: boolean): string {
  const lines: string[] = [];
  if (isPro && settings.receipt_header) lines.push(settings.receipt_header);
  lines.push(settings.outlet_name);
  if ((!isPro || settings.receipt_show_address) && settings.address) lines.push(settings.address);
  if ((!isPro || settings.receipt_show_phone) && settings.phone) lines.push(settings.phone);
  lines.push('', `No. Struk: ${transaction.invoice}`, `Tanggal: ${formatTanggal(transaction.trx_date)} ${transaction.trx_time}`);
  if (!isPro || settings.receipt_show_cashier) lines.push(`Kasir: ${settings.cashier_name}`);
  if (!isPro || settings.receipt_show_customer) lines.push(`Pelanggan: ${transaction.customer_name}`);
  lines.push('--------------------------------');
  for (const it of transaction.items || []) {
    const net = itemNetTotal(it);
    const gross = it.price * it.qty;
    const saved = Math.max(0, gross - net);
    const unitNet = it.qty > 0 ? net / it.qty : it.price;
    const label = diskonLabel(it).replace(/^-/, '');
    lines.push(it.name);
    if (saved > 0) {
      lines.push(`${it.qty} x ${rupiah(unitNet)} = ${rupiah(net)} (harga normal ${rupiah(it.price)} dicoret${label ? `, diskon ${label}` : ''})`);
      lines.push(`  Hemat: ${rupiah(saved)}`);
    } else {
      lines.push(`${it.qty} x ${rupiah(it.price)} = ${rupiah(net)}`);
    }
  }
  lines.push('--------------------------------');
  lines.push(`Subtotal: ${rupiah(transaction.subtotal)}`);
  if (transaction.discount > 0) lines.push(`Diskon: -${rupiah(transaction.discount)}`);
  if (transaction.tax > 0) {
    const taxBase = transaction.subtotal - transaction.discount;
    const taxPct = taxBase > 0 ? (transaction.tax / taxBase) * 100 : 0;
    lines.push(`Pajak (${taxPct.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%): ${rupiah(transaction.tax)}`);
  }
  lines.push(`TOTAL: ${rupiah(transaction.total)}`);
  lines.push(`Metode: ${transaction.payment_method}`);
  if (transaction.payment_status === 'menunggu') lines.push('Status: Menunggu Verifikasi QRIS');
  if (transaction.payment_method === 'Tunai' && transaction.cash_received > 0) {
    lines.push(`Tunai: ${rupiah(transaction.cash_received)}`);
    lines.push(`Kembalian: ${rupiah(transaction.change_amount)}`);
  }
  lines.push('');
  if (isPro) {
    if (settings.receipt_show_footer && settings.receipt_footer) lines.push(settings.receipt_footer);
    if (settings.receipt_show_powered_by) lines.push('— Nuvora POS —');
  } else {
    lines.push('Terima kasih telah berbelanja.');
    lines.push('');
    lines.push('Dibuat dengan Nuvora POS • Paket Gratis');
    lines.push('Watermark Nuvora aktif di Paket Gratis');
  }
  return lines.join('\n');
}

export default function ReceiptModal({ open, onClose, transaction }: { open: boolean; onClose: () => void; transaction: Transaction | null }) {
  const { settings, access } = usePos();
  const isPro = isProPlan(access?.tenant?.plan);
  const [printed, setPrinted] = useState(false);
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  const handleClose = () => {
    setPrinted(false);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPrinted(false);
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !transaction) return null;
  const t = transaction;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(receiptText(t, settings, isPro))}`;

  const handlePrint = () => {
    setPrinted(true);
    window.setTimeout(() => window.print(), 120);
    window.setTimeout(() => setPrinted(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-2.5 backdrop-blur-sm animate-fade-in sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) handleClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div ref={dialogRef} tabIndex={-1} className="flex max-h-[calc(100dvh-20px)] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl outline-none animate-pop-in sm:max-h-[92vh]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <ReceiptText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 id={titleId} className="truncate text-sm font-bold text-slate-900">Pratinjau Struk Pembayaran</h3>
              <p className="font-mono-num truncate text-xs text-slate-500">{t.invoice}</p>
            </div>
          </div>
          <button type="button" onClick={handleClose} aria-label="Tutup modal struk" className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="scroll-thin overflow-y-auto bg-slate-100/80 p-4 sm:p-5">
          <ReceiptPaper transaction={t} settings={settings} />
        </div>

        <div className="flex items-center gap-2 border-t border-slate-100 bg-white px-4 py-3.5 sm:gap-3 sm:px-5 sm:py-4">
          <button type="button" onClick={handleClose} className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
            Tutup
          </button>
          <a href={waUrl} target="_blank" rel="noreferrer" title="Kirim struk via WhatsApp" aria-label="Kirim struk via WhatsApp" className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-emerald-600 transition hover:bg-emerald-50">
            <MessageCircle className="h-4 w-4" />
          </a>
          <button type="button" onClick={handlePrint} className="flex flex-[1.5] items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 active:scale-[0.99]">
            {printed ? <><Check className="h-4 w-4" /><span>Menyiapkan…</span></> : <><Printer className="h-4 w-4" /><span>Cetak Struk</span></>}
          </button>
        </div>
      </div>
    </div>
  );
}
