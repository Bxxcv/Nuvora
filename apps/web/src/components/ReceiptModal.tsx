import { MessageCircle, Printer, X } from 'lucide-react';
import Modal from './Modal';
import Logo from './Logo';
import { formatTanggal, rupiah } from '../lib/format';
import { usePos } from '../contexts/PosContext';
import type { Transaction } from '../lib/types';

function receiptText(transaction: Transaction, settings: { outlet_name: string; address: string; phone: string; cashier_name: string; receipt_footer: string }): string {
  const lines = [
    settings.outlet_name,
    settings.address,
    settings.phone,
    '',
    `No. Struk: ${transaction.invoice}`,
    `Tanggal: ${formatTanggal(transaction.trx_date)} ${transaction.trx_time}`,
    `Kasir: ${settings.cashier_name}`,
    `Pelanggan: ${transaction.customer_name}`,
    '--------------------------------',
  ];
  for (const it of transaction.items || []) {
    lines.push(`${it.name}`);
    lines.push(`${it.qty} x ${rupiah(it.price)} = ${rupiah(it.qty * it.price)}`);
  }
  lines.push('--------------------------------');
  lines.push(`Subtotal: ${rupiah(transaction.subtotal)}`);
  lines.push(`Diskon: -${rupiah(transaction.discount)}`);
  lines.push(`Pajak: ${rupiah(transaction.tax)}`);
  lines.push(`TOTAL: ${rupiah(transaction.total)}`);
  lines.push(`Metode: ${transaction.payment_method}`);
  if (transaction.payment_method === 'Tunai') {
    lines.push(`Tunai: ${rupiah(transaction.cash_received)}`);
    lines.push(`Kembalian: ${rupiah(transaction.change_amount)}`);
  }
  lines.push('');
  if (settings.receipt_footer) lines.push(settings.receipt_footer);
  lines.push('— Nuvora POS —');
  return lines.join('\n');
}

export default function ReceiptModal({ open, onClose, transaction }: { open: boolean; onClose: () => void; transaction: Transaction | null }) {
  const { settings } = usePos();
  if (!transaction) return null;
  const t = transaction;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(receiptText(t, settings))}`;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pratinjau Struk"
      subtitle={t.invoice}
      width={430}
      footer={
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          <button onClick={() => window.print()} className="btn-primary flex flex-1 items-center justify-center gap-2"><Printer size={15} /> Cetak Struk</button>
          <a href={waUrl} target="_blank" rel="noreferrer" className="btn-ghost flex items-center justify-center gap-2 px-3"><MessageCircle size={15} /> WhatsApp</a>
          <button onClick={onClose} className="btn-ghost flex items-center justify-center gap-2 px-3"><X size={15} /> Tutup</button>
        </div>
      }
    >
      <div id="receipt-print" className="mx-auto w-full max-w-[320px] rounded-[12px] bg-white p-5 font-mono text-[11px] leading-relaxed text-[#1B2436] shadow-[0_2px_14px_rgba(16,28,52,0.08)] ring-1 ring-[#E9EDF4]">
        <div className="flex flex-col items-center border-b border-dashed border-slate-300 pb-3 text-center">
          <Logo size={42} />
          <div className="mt-1.5 text-[14px] font-bold tracking-tight">NUVORA POS</div>
          <div className="mt-0.5 text-[10px] font-semibold">{settings.outlet_name}</div>
          <div className="mt-0.5 text-[9.5px] text-slate-500">{settings.address}</div>
          <div className="text-[9.5px] text-slate-500">{settings.phone}</div>
        </div>
        <div className="border-b border-dashed border-slate-300 py-2.5 text-[10px]">
          <div className="flex justify-between gap-2"><span>No. Struk</span><span className="font-semibold">{t.invoice}</span></div>
          <div className="flex justify-between gap-2"><span>Tanggal</span><span>{formatTanggal(t.trx_date)} · {t.trx_time}</span></div>
          <div className="flex justify-between gap-2"><span>Kasir</span><span>{settings.cashier_name}</span></div>
          <div className="flex justify-between gap-2"><span>Pelanggan</span><span className="text-right">{t.customer_name}</span></div>
        </div>
        <div className="border-b border-dashed border-slate-300 py-2.5">
          {(t.items || []).map((it, i) => (
            <div key={i} className="mb-1.5">
              <div className="flex justify-between gap-2"><span className="flex-1">{it.name}</span></div>
              <div className="flex justify-between text-[10px] text-slate-500"><span>{it.qty} x {rupiah(it.price)}</span><span className="font-semibold text-[#1B2436]">{rupiah(it.qty * it.price)}</span></div>
            </div>
          ))}
        </div>
        <div className="border-b border-dashed border-slate-300 py-2.5 text-[10.5px]">
          <div className="flex justify-between"><span>Subtotal</span><span>{rupiah(t.subtotal)}</span></div>
          <div className="flex justify-between"><span>Diskon</span><span>-{rupiah(t.discount)}</span></div>
          <div className="flex justify-between"><span>PPN {settings.tax_rate}%</span><span>{rupiah(t.tax)}</span></div>
          <div className="mt-1.5 flex justify-between border-t border-dashed border-slate-300 pt-1.5 text-[13px] font-bold"><span>TOTAL</span><span>{rupiah(t.total)}</span></div>
        </div>
        <div className="border-b border-dashed border-slate-300 py-2.5 text-[10.5px]">
          <div className="flex justify-between"><span>Metode</span><span className="font-semibold">{t.payment_method}</span></div>
          {t.payment_method === 'Tunai' && t.cash_received > 0 && (
            <>
              <div className="flex justify-between"><span>Tunai</span><span>{rupiah(t.cash_received)}</span></div>
              <div className="flex justify-between"><span>Kembalian</span><span>{rupiah(t.change_amount)}</span></div>
            </>
          )}
        </div>
        <div className="pt-3 text-center text-[10px] text-slate-600">
          <div>{settings.receipt_footer}</div>
          <div className="mt-1.5 text-[9px] font-semibold text-slate-500">— Nuvora POS —</div>
        </div>
      </div>
    </Modal>
  );
}
