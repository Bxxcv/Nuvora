import type { CartItem, TxItem } from './types';

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

export const rupiah = (n: number) => `Rp ${nf.format(Math.round(Number(n) || 0))}`;
export const angka = (n: number) => nf.format(Math.round(Number(n) || 0));

export const digitsOnly = (value: string) => value.replace(/\D/g, '');

export function formatRibuan(value: string) {
  const digits = digitsOnly(value).replace(/^0+(?=\d)/, '');
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export const parseRibuan = (value: string) => Number(digitsOnly(value)) || 0;

export function rupiahPadat(n: number) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `Rp ${(v / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  if (v >= 1_000) return `Rp ${Math.round(v / 1_000)} rb`;
  return `Rp ${nf.format(v)}`;
}

export const WIB_TIME_ZONE = 'Asia/Jakarta';

const datePartsFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: WIB_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});

export function todayISO() {
  const parts = Object.fromEntries(datePartsFmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function isoDateOffset(daysAgo: number) {
  const d = new Date(`${todayISO()}T12:00:00+07:00`);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function timeNow() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatTanggal(iso: string) {
  if (!iso) return '-';
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export function formatHariPanjang() {
  return new Intl.DateTimeFormat('id-ID', { timeZone: WIB_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
}

export type Totals = { subtotal: number; discountAmount: number; tax: number; total: number; itemCount: number };

export const clampPercent = (value: number) => Math.max(0, Math.min(100, Number(value) || 0));

export function persen(value: number) {
  return `${clampPercent(value).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
}

export type DiscountInfo = {
  price: number;
  discount_type?: 'percent' | 'nominal' | null;
  discount_percent?: number | null;
  discount_nominal?: number | null;
};

export function hitungDiskonUnit(item: DiscountInfo) {
  const price = Math.max(0, Number(item.price) || 0);
  if (item.discount_type === 'nominal') {
    return Math.min(price, Math.max(0, Math.round(Number(item.discount_nominal) || 0)));
  }
  return Math.round((price * clampPercent(Number(item.discount_percent) || 0)) / 100);
}

export function diskonLabel(item: DiscountInfo & { discount?: number | null }) {
  const unitDiscount = hitungDiskonUnit(item);
  if (unitDiscount > 0) {
    return item.discount_type === 'nominal'
      ? `-${rupiah(unitDiscount)}`
      : `-${persen(Number(item.discount_percent) || 0)}`;
  }
  const fallback = Math.max(0, Number(item.discount) || 0);
  return fallback > 0 ? `-${rupiah(fallback)}` : '';
}

export function hitungItem(product: DiscountInfo, qty: number) {
  const price = Math.max(0, Number(product.price) || 0);
  const gross = price * qty;
  const unitDiscount = hitungDiskonUnit(product);
  const discount = unitDiscount * qty;
  return { gross, discount, total: gross - discount, unitDiscount, unitNet: price - unitDiscount };
}

export function itemNetTotal(item: TxItem) {
  if (typeof item.total === 'number') return item.total;
  const gross = item.price * item.qty;
  return gross - Math.max(0, Number(item.discount ?? 0));
}

export function hitungTotal(cart: CartItem[]): Totals {
  let subtotal = 0;
  let discountAmount = 0;
  let itemCount = 0;
  for (const i of cart) {
    const line = hitungItem(i.product, i.qty);
    subtotal += line.gross;
    discountAmount += line.discount;
    itemCount += i.qty;
  }
  const tax = 0;
  return { subtotal, discountAmount, tax, total: subtotal - discountAmount, itemCount };
}

export function ucapanWaktu() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: WIB_TIME_ZONE, hour: '2-digit', hour12: false }).format(new Date()));
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function makeIdempotencyKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export const LOW_STOCK_THRESHOLD = 10;

export function isProPlan(plan?: string | null) {
  return String(plan || '').trim().toLowerCase() === 'pro';
}
