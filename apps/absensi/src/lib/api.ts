import { Platform } from 'react-native';
import { getSupabase } from './supabase';
import type { ApiError } from '../types';

const API_BASE_URL = (process.env.EXPO_PUBLIC_ABSENSI_API_URL || '').trim().replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 15000;

export class ApiRequestError extends Error {
  status: number;
  appError: ApiError;

  constructor(status: number, appError: ApiError) {
    super(appError.message);
    this.status = status;
    this.appError = appError;
  }
}

function isApiError(value: unknown): value is ApiError {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ApiError>;
  return (
    typeof candidate.code === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.message === 'string' &&
    typeof candidate.action === 'string'
  );
}

function buildUrl(path: string): string {
  if (API_BASE_URL) return `${API_BASE_URL}${path}`;
  if (Platform.OS === 'web') return path;
  throw new ApiRequestError(0, {
    code: 'SYNC-04',
    title: 'Alamat Server Absensi Belum Diatur',
    message: 'Aplikasi belum mengetahui alamat server API Absensi Nuvora yang akan dihubungi.',
    action: 'Isi EXPO_PUBLIC_ABSENSI_API_URL pada konfigurasi build lalu pasang ulang aplikasi.',
  });
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = buildUrl(path);
  let token = '';
  try {
    const { data } = await getSupabase().auth.getSession();
    token = data.session?.access_token || '';
  } catch {
    token = '';
  }

  if (!token) {
    throw new ApiRequestError(401, {
      code: 'LOGIN-01',
      title: 'Sesi Masuk Tidak Ditemukan',
      message: 'Sesi login tidak ditemukan atau sudah berakhir.',
      action: 'Silakan masuk kembali menggunakan email dan kata sandi Anda.',
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    throw new ApiRequestError(0, {
      code: 'SYNC-01',
      title: aborted ? 'Koneksi ke Server Terlalu Lama' : 'Koneksi ke Server Gagal',
      message: aborted
        ? 'Server Nuvora tidak menjawab dalam batas waktu yang wajar.'
        : 'Aplikasi tidak dapat terhubung ke server Nuvora. Periksa internet Anda.',
      action: 'Pastikan koneksi internet aktif lalu tekan Coba Lagi.',
    });
  } finally {
    clearTimeout(timeout);
  }

  const payload = await readJson(response);
  if (!response.ok) {
    if (isApiError(payload)) {
      throw new ApiRequestError(response.status, payload);
    }
    throw new ApiRequestError(response.status, {
      code: 'SYNC-03',
      title: 'Respons Server Tidak Valid',
      message: 'Server Nuvora mengirim balasan yang tidak dapat dipahami aplikasi.',
      action: 'Coba lagi beberapa saat lagi; bila berulang hubungi admin Nuvora.',
    });
  }

  if (payload === null) {
    throw new ApiRequestError(response.status, {
      code: 'SYNC-03',
      title: 'Respons Server Tidak Valid',
      message: 'Server Nuvora tidak mengirim data yang valid untuk permintaan ini.',
      action: 'Muat ulang halaman lalu coba lagi.',
    });
  }

  return payload as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return apiFetch<T>(path);
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: 'PUT', body: JSON.stringify(body) });
}

export function formatApiError(error: unknown): ApiError {
  if (error instanceof ApiRequestError) return error.appError;
  return {
    code: 'SYS-00',
    title: 'Permintaan Tidak Dapat Diproses',
    message: 'Aplikasi mengalami kendala yang belum dikenali saat memproses permintaan.',
    action: 'Muat ulang aplikasi lalu coba lagi; bila berulang hubungi admin Nuvora.',
  };
}
