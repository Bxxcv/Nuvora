import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  supabaseUrl || 'http://127.0.0.1:54321',
  supabaseAnonKey || 'missing-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);

export type ErrorCode = 'LOGIN-01' | 'SYS-00';

export type UserError = {
  code: ErrorCode;
  what: string;
  cause: string;
  nextLabel: string;
};

export class AppError extends Error {
  user: UserError;

  constructor(user: UserError) {
    super(user.what);
    this.name = 'AppError';
    this.user = user;
  }
}

export function configurationError(what = 'Permintaan gagal'): UserError {
  return {
    code: 'SYS-00',
    what,
    cause: 'Konfigurasi server (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) belum diisi di aplikasi.',
    nextLabel: 'Muat ulang halaman',
  };
}

export function toUserError(error: unknown, what = 'Permintaan gagal'): UserError {
  if (error instanceof AppError) return error.user;

  let raw = '';
  let pgCode = '';
  if (error instanceof Error) {
    raw = error.message;
  } else if (error && typeof error === 'object') {
    const obj = error as { message?: unknown; code?: unknown };
    raw = typeof obj.message === 'string' ? obj.message : '';
    pgCode = typeof obj.code === 'string' ? obj.code : '';
  }
  const lower = raw.toLowerCase();

  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return { code: 'LOGIN-01', what, cause: 'Email atau password salah.', nextLabel: 'Periksa lalu coba lagi' };
  }
  if (lower.includes('email not confirmed')) {
    return { code: 'SYS-00', what, cause: 'Email belum dikonfirmasi.', nextLabel: 'Cek email lalu coba lagi' };
  }
  if (lower.includes('user already registered')) {
    return { code: 'SYS-00', what, cause: 'Email ini sudah terdaftar.', nextLabel: 'Gunakan menu Masuk' };
  }
  if (lower.includes('password should be at least') || lower.includes('weak password')) {
    return { code: 'SYS-00', what, cause: 'Password terlalu pendek (minimal 6 karakter).', nextLabel: 'Ganti password lalu coba lagi' };
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('timeout') ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return {
      code: 'SYS-00',
      what,
      cause: 'Tidak ada koneksi internet atau server tidak dapat dijangkau.',
      nextLabel: 'Sambungkan internet lalu coba lagi',
    };
  }
  if (raw.includes('UANG_KURANG')) {
    return { code: 'SYS-00', what, cause: 'Uang tunai yang diterima kurang dari total belanja.', nextLabel: 'Ubah jumlah uang lalu coba lagi' };
  }
  if (raw.includes('KERANJANG_KOSONG') || raw.includes('ITEM_TIDAK_VALID')) {
    return { code: 'SYS-00', what, cause: 'Keranjang atau jumlah produk tidak valid.', nextLabel: 'Periksa keranjang lalu coba lagi' };
  }
  if (raw.includes('PRODUK_TIDAK_DITEMUKAN')) {
    return { code: 'SYS-00', what, cause: 'Produk tidak ditemukan di usaha ini, mungkin sudah dihapus.', nextLabel: 'Muat ulang lalu coba lagi' };
  }
  if (raw.includes('METODE_TIDAK_DIDUKUNG')) {
    return { code: 'SYS-00', what, cause: 'Hanya pembayaran tunai yang didukung saat ini.', nextLabel: 'Pilih Tunai lalu coba lagi' };
  }
  if (raw.includes('DISKON_TIDAK_VALID') || raw.includes('UANG_TIDAK_VALID') || raw.includes('PAYLOAD_TIDAK_VALID')) {
    return { code: 'SYS-00', what, cause: 'Data transaksi tidak valid.', nextLabel: 'Periksa kembali lalu coba lagi' };
  }
  if (raw.includes('IDEMPOTENCY_KEY_KOSONG')) {
    return { code: 'SYS-00', what, cause: 'Kunci transaksi tidak tersedia.', nextLabel: 'Muat ulang halaman lalu coba lagi' };
  }
  if (raw.includes('LOGIN_REQUIRED')) {
    return { code: 'SYS-00', what, cause: 'Sesi login sudah berakhir.', nextLabel: 'Silakan masuk kembali' };
  }
  if (raw.includes('TENANT_SUDAH_ADA')) {
    return { code: 'SYS-00', what, cause: 'Akun ini sudah terdaftar pada sebuah usaha.', nextLabel: 'Muat ulang halaman' };
  }
  if (raw.includes('TENANT_TIDAK_DITEMUKAN')) {
    return { code: 'SYS-00', what, cause: 'Akun belum terhubung ke usaha mana pun.', nextLabel: 'Daftarkan usaha terlebih dahulu' };
  }
  if (raw.includes('Karyawan tidak boleh mengubah harga produk')) {
    return { code: 'SYS-00', what, cause: 'Karyawan tidak memiliki izin mengubah harga produk.', nextLabel: 'Hubungi pemilik usaha' };
  }
  if (
    lower.includes('row-level security') ||
    lower.includes('permission denied') ||
    pgCode === '42501'
  ) {
    return { code: 'SYS-00', what, cause: 'Akun ini tidak memiliki izin untuk tindakan tersebut di usaha ini.', nextLabel: 'Hubungi pemilik usaha' };
  }
  if (raw.includes('23505') || lower.includes('duplicate key')) {
    return { code: 'SYS-00', what, cause: 'Data yang sama sudah tersimpan.', nextLabel: 'Muat ulang lalu coba lagi' };
  }
  return {
    code: 'SYS-00',
    what,
    cause: 'Server menolak permintaan atau terjadi gangguan sementara.',
    nextLabel: 'Coba lagi',
  };
}

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  const content = rows
    .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
