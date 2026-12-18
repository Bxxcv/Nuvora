import type { CartItem } from './types';

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

export const rupiah = (n: number) => `Rp ${nf.format(Math.round(Number(n) || 0))}`;
export const angka = (n: number) => nf.format(Math.round(Number(n) || 0));

export function rupiahPadat(n: number) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `Rp ${(v / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  if (v >= 1_000) return `Rp ${Math.round(v / 1_000)} rb`;
  return `Rp ${nf.format(v)}`;
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
}

export type Totals = { subtotal: number; discountAmount: number; tax: number; total: number; itemCount: number };

export function hitungTotal(cart: CartItem[], discountPct: number, taxRate: number): Totals {
  const subtotal = cart.reduce((sum, i) => sum + i.product.price * i.qty, 0);
  const itemCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const discountAmount = Math.round((subtotal * Math.max(0, Math.min(100, discountPct))) / 100);
  const tax = Math.round(((subtotal - discountAmount) * Math.max(0, taxRate)) / 100);
  const total = subtotal - discountAmount + tax;
  return { subtotal, discountAmount, tax, total, itemCount };
}

export function ucapanWaktu() {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export const LOW_STOCK_THRESHOLD = 10;
