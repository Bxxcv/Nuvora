import { useEffect, useId, useRef, useState } from 'react';
import { Check, Clock, MessageCircle, Printer, ReceiptText, X } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { diskonLabel, formatTanggal, itemNetTotal, rupiah } from '../lib/format';
import type { Settings, Transaction } from '../lib/types';
import { NuvoraLogo } from './NuvoraLogo';

function receiptText(transaction: Transaction, settings: Settings): string {
  const lines: string[] = [];
  if (settings.receipt_header) lines.push(settings.receipt_header);
  lines.push(settings.outlet_name);
  if (settings.receipt_show_address && settings.address) lines.push(settings.address);
  if (settings.receipt_show_phone && settings.phone) lines.push(settings.phone);
  lines.push('', `No. Struk: ${transaction.invoice}`, `Tanggal: ${formatTanggal(transaction.trx_date)} ${transaction.trx_time}`);
  if (settings.receipt_show_cashier) lines.push(`Kasir: ${settings.cashier_name}`);
  if (settings.receipt_show_customer) lines.push(`Pelanggan: ${transaction.customer_name}`);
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
  if (settings.receipt_show_footer && settings.receipt_footer) lines.push(settings.receipt_footer);
  if (settings.receipt_show_powered_by) lines.push('— Nuvora POS —');
  return lines.join('\n');
}

export default function ReceiptModal({ open, onClose, transaction }: { open: boolean; onClose: () => void; transaction: Transaction | null }) {
  const { settings } = usePos();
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
  const waUrl = `https://wa.me/?text=${encodeURIComponent(receiptText(t, settings))}`;
  const taxBase = t.subtotal - t.discount;
  const taxPct = taxBase > 0 ? (t.tax / taxBase) * 100 : 0;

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
          <div id="receipt-print" className="mx-auto w-full max-w-[330px] rounded-2xl border border-slate-200 bg-white px-4 py-5 text-slate-800 shadow-sm sm:px-5 sm:py-6">
            <div className="flex flex-col items-center text-center">
              {settings.receipt_header && (
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">{settings.receipt_header}</p>
              )}
              {settings.receipt_show_logo && (
                <div className="mb-2 flex items-center gap-2">
                  <NuvoraLogo size={34} color="#0044FF" />
                </div>
              )}
              <p className="text-base font-extrabold tracking-tight text-slate-900">{settings.outlet_name}</p>
              {settings.receipt_show_address && settings.address && <p className="mt-1 text-[11px] leading-snug text-slate-500">{settings.address}</p>}
              {settings.receipt_show_phone && settings.phone && <p className="text-[11px] text-slate-500">Telp: {settings.phone}</p>}
            </div>

            <div className="my-3.5 border-t border-dashed border-slate-300" />

            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between gap-2"><span className="text-slate-500">No. Struk</span><span className="font-mono-num font-semibold text-slate-800">{t.invoice}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Tanggal</span><span className="tabular-nums text-slate-800">{formatTanggal(t.trx_date)}, {t.trx_time}</span></div>
              {settings.receipt_show_cashier && (
                <div className="flex justify-between gap-2"><span className="text-slate-500">Kasir</span><span className="text-right text-slate-800">{settings.cashier_name}</span></div>
              )}
              {settings.receipt_show_customer && (
                <div className="flex justify-between gap-2"><span className="text-slate-500">Pelanggan</span><span className="text-right font-medium text-slate-800">{t.customer_name}</span></div>
              )}
            </div>

            <div className="my-3.5 border-t border-dashed border-slate-300" />

            <div className="space-y-2.5 text-xs">
              {(t.items || []).map((item, i) => {
                const net = itemNetTotal(item);
                const gross = item.price * item.qty;
                const saved = Math.max(0, gross - net);
                const unitNet = item.qty > 0 ? net / item.qty : item.price;
                const label = diskonLabel(item);
                return (
                  <div key={`${item.product_id}-${i}`} className="space-y-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      {saved > 0 && label && <span className="shrink-0 rounded-md bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-600">{label}</span>}
                    </div>
                    <div className="flex justify-between gap-2 text-[11px] text-slate-600">
                      <span className="tabular-nums">
                        {item.qty} x {saved > 0 ? (
                          <>
                            <span className="font-semibold text-rose-600">{rupiah(unitNet)}</span>{' '}
                            <span className="line-through">{rupiah(item.price)}</span>
                          </>
                        ) : rupiah(item.price)}
                      </span>
                      <span className="font-mono-num font-semibold text-slate-900">{rupiah(net)}</span>
                    </div>
                    {saved > 0 && <div className="font-mono-num text-right text-[10px] font-semibold text-emerald-700">Hemat {rupiah(saved)}</div>}
                  </div>
                );
              })}
            </div>

            <div className="my-3.5 border-t border-dashed border-slate-300" />

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-mono-num">{rupiah(t.subtotal)}</span></div>
              {t.discount > 0 && (
                <div className="flex justify-between text-emerald-700"><span>Diskon</span><span className="font-mono-num">-{rupiah(t.discount)}</span></div>
              )}
              {t.tax > 0 && (
                <div className="flex justify-between text-slate-600"><span>PPN{t.tax > 0 ? ` (${taxPct.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%)` : ''}</span><span className="font-mono-num">{rupiah(t.tax)}</span></div>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-950">
                <span>TOTAL</span>
                <span className="font-mono-num text-base text-blue-700">{rupiah(t.total)}</span>
              </div>
            </div>

            <div className="my-3.5 border-t border-dashed border-slate-300" />

            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between"><span className="text-slate-500">Metode Bayar</span><span className="font-bold text-slate-900">{t.payment_method}</span></div>
              {t.payment_status === 'menunggu' && (
                <div className="flex justify-between text-amber-700"><span>Status</span><span className="font-bold">Menunggu Verifikasi QRIS</span></div>
              )}
              {t.payment_method === 'Tunai' && t.cash_received > 0 && (
                <>
                  <div className="flex justify-between"><span className="text-slate-500">Dibayar</span><span className="font-mono-num text-slate-800">{rupiah(t.cash_received)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Kembalian</span><span className="font-mono-num font-semibold text-slate-900">{rupiah(t.change_amount)}</span></div>
                </>
              )}
            </div>

            <div className="mt-4 flex flex-col items-center gap-2 border-t border-dashed border-slate-300 pt-3.5 text-center">
              {t.payment_status === 'menunggu' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                  <Clock className="h-3.5 w-3.5" /> Stok belum dikurangi
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <Check className="h-3.5 w-3.5" /> Tersimpan di server
                </span>
              )}
              {settings.receipt_show_footer && settings.receipt_footer && <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{settings.receipt_footer}</p>}
              {settings.receipt_show_powered_by && <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Powered by Nuvora POS</p>}
            </div>
          </div>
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
