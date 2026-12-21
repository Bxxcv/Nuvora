import supabase from './supabase';
import type { AppError } from '../types/merchant';

export class ApiRequestError extends Error {
  appError: AppError;
  status: number;

  constructor(appError: AppError, status = 500) {
    super(appError.message);
    this.appError = appError;
    this.status = status;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch {
    throw new ApiRequestError(
      {
        code: 'SYNC-01',
        title: 'Gagal Koneksi ke Server Nuvora',
        message: 'Tidak dapat menjangkau server Panel Merchant. Jaringan Anda mungkin sedang offline.',
        action: 'Pastikan Wi-Fi atau data seluler aktif lalu klik Coba Lagi.',
      },
      0
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = await res.json();
  } catch {
    body = {};
  }

  if (!res.ok) {
    const appError: AppError = {
      code: typeof body.code === 'string' ? body.code : res.status >= 500 ? 'SYNC-01' : 'SYS-00',
      title: typeof body.title === 'string' ? body.title : 'Terjadi Kendala Permintaan',
      message:
        typeof body.message === 'string'
          ? body.message
          : typeof body.error === 'string'
          ? body.error
          : 'Permintaan tidak dapat diproses oleh server.',
      action:
        typeof body.action === 'string'
          ? body.action
          : 'Periksa kembali data Anda atau coba ulangi beberapa saat lagi.',
    };
    throw new ApiRequestError(appError, res.status);
  }

  return body as T;
}
