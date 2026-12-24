import { digitsOnly } from './format';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MAX_EMAIL_LENGTH = 254;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  const email = normalizeEmail(value);
  return email.length > 0 && email.length <= MAX_EMAIL_LENGTH && EMAIL_RE.test(email);
}

export function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function formatPhoneID(value: string): string {
  let digits = digitsOnly(value).slice(0, 15);
  let prefix = value.trim().startsWith('+') ? '+' : '';
  if (digits.startsWith('62') && digits.length > 2) {
    digits = `0${digits.slice(2)}`;
    prefix = '';
  }
  if (!digits) return '';
  return `${prefix}${[digits.slice(0, 4), digits.slice(4, 8), digits.slice(8, 12), digits.slice(12, 15)]
    .filter(Boolean)
    .join('-')}`;
}

export function isValidPhoneID(value: string): boolean {
  const normalized = value.trim();
  if (!normalized || !/^\+?[0-9()\-\s]+$/.test(normalized)) return false;
  const digits = digitsOnly(normalized);
  return digits.length >= 8 && digits.length <= 15;
}

export function parseWholeNumber(value: string): number | null {
  const digits = digitsOnly(value);
  if (!digits) return null;
  const parsed = Number(digits);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
