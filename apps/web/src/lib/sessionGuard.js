// Pengambilan keputusan sesi saat offline / gangguan jaringan.
// Diekspor sebagai .js murni agar dapat dijalankan langsung oleh uji node tanpa bundler,
// dan digunakan oleh PosContext untuk memutuskan apakah sesi harus dibuang atau dipertahankan.

const NETWORK_HINTS = [
  'failed to fetch',
  'networkerror',
  'load failed',
  'network request failed',
  'timeout',
  'fetch failed',
  'econnrefused',
  'econnreset',
  'enotfound',
];

const SESSION_HINTS = [
  'invalid refresh token',
  'refresh token not found',
  'refresh_token_not_found',
  'session expired',
  'jwt expired',
  'sesi berakhir',
  'sesi_diputus',
  'login_required',
];

export const OFFLINE_RELOGIN_MS = 3 * 24 * 60 * 60 * 1000; // 3 hari

function textOf(error) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object') {
    const obj = error;
    if (typeof obj.message === 'string') return obj.message;
    return String(obj.code ?? obj.statusCode ?? '');
  }
  return '';
}

function statusOf(error) {
  if (error && typeof error === 'object') {
    const obj = error;
    const status =
      typeof obj.status === 'number'
        ? obj.status
        : typeof obj.statusCode === 'number'
          ? obj.statusCode
          : 0;
    if (typeof status === 'number') return status;
  }
  return 0;
}

export function isNetworkError(error) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const t = textOf(error).toLowerCase();
  return NETWORK_HINTS.some((h) => t.includes(h));
}

export function isSessionRejected(error) {
  if (error && typeof error === 'object') {
    const obj = error;
    if (obj.code === '42501') return false;
    const st =
      typeof obj.status === 'number'
        ? obj.status
        : typeof obj.statusCode === 'number'
          ? obj.statusCode
          : 0;
    if (st === 401) return true;
    if (st === 403) return true;
  }
  const t = textOf(error).toLowerCase();
  if (t.includes('row-level security') || t.includes('permission denied')) return false;
  return SESSION_HINTS.some((h) => t.includes(h));
}

export function shouldRequireReLogin(input) {
  if (!input.isOffline) return false;
  if (!input.lastOnlineAt) return false;
  return input.now - input.lastOnlineAt > OFFLINE_RELOGIN_MS;
}
