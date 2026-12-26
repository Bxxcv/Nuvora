import { Check, Clock } from 'lucide-react';
import { diskonLabel, formatTanggal, isProPlan, itemNetTotal, rupiah } from '../lib/format';
import type { Settings, Transaction } from '../lib/types';
import { usePos } from '../contexts/PosContext';
import { NuvoraLogo } from './NuvoraLogo';

export function ReceiptPaper({
  transaction,
  settings,
  id = 'receipt-print',
}: {
  transaction: Transaction;
  settings: Settings;
  id?: string;
}) {
  const { access } = usePos();
  const isPro = isProPlan(access?.tenant?.plan);
  const t = transaction;
  const taxBase = t.subtotal - t.discount;
  const taxPct = taxBase > 0 ? (t.tax / taxBase) * 100 : 0;
  const showLogo = !isPro || settings.receipt_show_logo;
  const showHeader = isPro && settings.receipt_header;
  const showAddress = !isPro || settings.receipt_show_address;
  const showPhone = !isPro || settings.receipt_show_phone;
  const showCashier = !isPro || settings.receipt_show_cashier;
  const showCustomer = !isPro || settings.receipt_show_customer;
  const showFooter = isPro && settings.receipt_show_footer;
  const footerText = isPro ? settings.receipt_footer : 'Terima kasih telah berbelanja.';
  const showPoweredBy = isPro && settings.receipt_show_powered_by;
  const logoUrl = isPro && settings.receipt_logo_url ? settings.receipt_logo_url : '';

  return (
    <div id={id} className="mx-auto w-full max-w-[330px] rounded-2xl border border-slate-200 bg-white px-4 py-5 text-slate-800 shadow-sm sm:px-5 sm:py-6">
      <div className="flex flex-col items-center text-center">
        {showHeader && (
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">{settings.receipt_header}</p>
        )}
        {showLogo && (
          <div className="mb-2 flex items-center gap-2">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo usaha" className="h-10 max-w-[140px] object-contain" />
            ) : (
              <NuvoraLogo size={34} color="#0044FF" />
            )}
          </div>
        )}
        <p className="text-base font-extrabold tracking-tight text-slate-900">{settings.outlet_name}</p>
        {showAddress && settings.address && <p className="mt-1 text-[11px] leading-snug text-slate-500">{settings.address}</p>}
        {showPhone && settings.phone && <p className="text-[11px] text-slate-500">Telp: {settings.phone}</p>}
      </div>

      <div className="my-3.5 border-t border-dashed border-slate-300" />

      <div className="space-y-1 text-[11px]">
        <div className="flex justify-between gap-2"><span className="text-slate-500">No. Struk</span><span className="font-mono-num font-semibold text-slate-800">{t.invoice}</span></div>
        <div className="flex justify-between gap-2"><span className="text-slate-500">Tanggal</span><span className="tabular-nums text-slate-800">{formatTanggal(t.trx_date)}, {t.trx_time}</span></div>
        {showCashier && (
          <div className="flex justify-between gap-2"><span className="text-slate-500">Kasir</span><span className="text-right text-slate-800">{settings.cashier_name}</span></div>
        )}
        {showCustomer && (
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
        {showFooter && footerText && <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{footerText}</p>}
        {!isPro && <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{footerText}</p>}
        {showPoweredBy && <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Powered by Nuvora POS</p>}
        {!isPro && (
          <div className="mt-2 w-full rounded-lg border border-blue-200 bg-blue-50/80 px-2.5 py-1.5">
            <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-blue-700">Struk Gratis • Nuvora POS</p>
            <p className="text-[9px] text-blue-600/80">Watermark Nuvora aktif di Paket Gratis</p>
          </div>
        )}
      </div>
    </div>
  );
}
