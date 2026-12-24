export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export const digitsOnly = (value: string) => value.replace(/\D/g, '');

export function formatRibuan(value: string) {
  const digits = digitsOnly(value).replace(/^0+(?=\d)/, '');
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export const parseRibuan = (value: string) => Number(digitsOnly(value)) || 0;

export function isProPlan(plan?: string | null): boolean {
  return String(plan || '').trim().toLowerCase() === 'pro';
}

export function planLabel(plan?: string | null): string {
  return isProPlan(plan) ? 'Pro' : 'Gratis';
}

export function formatRelativeDate(iso?: string): string {
  if (!iso) return 'Baru saja';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Baru saja';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
