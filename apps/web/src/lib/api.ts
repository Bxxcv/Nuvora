import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

function isValidServerUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const invalidServerUrl = Boolean(supabaseUrl && !isValidServerUrl(supabaseUrl));

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  isValidServerUrl(supabaseUrl) ? supabaseUrl : 'http://127.0.0.1:54321',
  supabaseAnonKey || 'missing-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

export type ErrorCode = 'LOGIN-01' | 'LOGIN-02' | 'LOGIN-03' | 'SYNC-01' | 'SYNC-02' | 'SYNC-03' | 'SYNC-04' | 'SYS-00' | 'PRO-01';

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
  if (invalidServerUrl) {
    return { code: 'SYNC-04', what, cause: 'Alamat server Supabase tidak valid atau ditolak. Periksa VITE_SUPABASE_URL.', nextLabel: 'Periksa pengaturan alamat server' };
  }

  let raw = '';
  let pgCode = '';
  let httpStatus = 0;
  if (error instanceof Error) {
    raw = error.message;
  } else if (error && typeof error === 'object') {
    const obj = error as { message?: unknown; code?: unknown; status?: unknown; statusCode?: unknown };
    raw = typeof obj.message === 'string' ? obj.message : '';
    pgCode = typeof obj.code === 'string' ? obj.code : '';
    const status = typeof obj.status === 'number' ? obj.status : obj.statusCode;
    httpStatus = typeof status === 'number' ? status : 0;
  }
  const lower = raw.toLowerCase();

  if (lower.includes('invalid url') || lower.includes('failed to parse url') || lower.includes('supabase url is required')) {
    return { code: 'SYNC-04', what, cause: 'Alamat server Supabase tidak valid atau ditolak.', nextLabel: 'Periksa pengaturan alamat server' };
  }
  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return { code: 'LOGIN-01', what, cause: 'Email atau password salah.', nextLabel: 'Periksa lalu coba lagi' };
  }
  if (
    lower.includes('too many requests') || lower.includes('rate limit') || httpStatus === 429 ||
    lower.includes('locked') || lower.includes('terlalu banyak percobaan')
  ) {
    return { code: 'LOGIN-02', what, cause: 'Terlalu banyak percobaan login. Akun dikunci sementara selama 5 menit.', nextLabel: 'Tunggu 5 menit lalu coba lagi' };
  }
  if (lower.includes('akun_disuspend')) {
    return { code: 'LOGIN-03', what, cause: 'Akun Anda sedang disuspend oleh admin. Hubungi pemilik atau admin Nuvora untuk mengaktifkan kembali.', nextLabel: 'Hubungi admin Nuvora' };
  }
  if (lower.includes('akun_dibanned')) {
    return { code: 'LOGIN-03', what, cause: 'Akun Anda diblokir (banned) oleh admin. Hubungi admin Nuvora untuk informasi lebih lanjut.', nextLabel: 'Hubungi admin Nuvora' };
  }
  if (lower.includes('sesi_diputus')) {
    return { code: 'LOGIN-03', what, cause: 'Sesi Anda diputus oleh admin. Silakan masuk kembali.', nextLabel: 'Masuk kembali' };
  }
  if (lower.includes('akun_nonaktif')) {
    return { code: 'LOGIN-03', what, cause: 'Akun karyawan Anda sedang dinonaktifkan oleh Pemilik usaha. Hubungi Pemilik untuk mengaktifkan kembali.', nextLabel: 'Hubungi Pemilik usaha' };
  }
  if (lower.includes('tenant_disuspend')) {
    return { code: 'LOGIN-03', what, cause: 'Usaha Anda sedang disuspend. Hubungi admin Nuvora untuk informasi lebih lanjut.', nextLabel: 'Hubungi admin Nuvora' };
  }
  if (lower.includes('tenant_expired')) {
    return { code: 'LOGIN-03', what, cause: 'Masa aktif usaha Anda sudah berakhir. Hubungi admin Nuvora untuk perpanjangan.', nextLabel: 'Hubungi admin Nuvora' };
  }
  if (
    lower.includes('invalid refresh token') || lower.includes('refresh token not found') ||
    lower.includes('refresh_token_not_found') || lower.includes('session expired') ||
    lower.includes('jwt expired') || lower.includes('sesi berakhir')
  ) {
    return { code: 'LOGIN-03', what, cause: 'Sesi ditutup karena login di perangkat lain atau sesi sudah berakhir.', nextLabel: 'Masuk kembali' };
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
    lower.includes('network request failed') ||
    lower.includes('timeout') ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return {
      code: 'SYNC-01',
      what,
      cause: 'Koneksi ke server gagal atau timeout. Data belum tersimpan di server.',
      nextLabel: 'Periksa internet lalu coba lagi',
    };
  }
  if (raw.includes('IDEMPOTENCY_CONFLICT')) {
    return {
      code: 'SYNC-02',
      what,
      cause: 'Permintaan dengan kunci yang sama mengirim data berbeda. Data di server tidak ditimpa dan perlu diperiksa pemilik.',
      nextLabel: 'Muat ulang lalu periksa data',
    };
  }
  if (raw.includes('UANG_KURANG')) {
    return { code: 'SYS-00', what, cause: 'Uang tunai yang diterima kurang dari total belanja.', nextLabel: 'Ubah jumlah uang lalu coba lagi' };
  }
  if (raw.includes('KERANJANG_KOSONG') || raw.includes('ITEM_TIDAK_VALID')) {
    return { code: 'SYS-00', what, cause: 'Keranjang atau jumlah produk tidak valid.', nextLabel: 'Periksa keranjang lalu coba lagi' };
  }
  if (raw.includes('JUMLAH_TIDAK_VALID')) {
    return { code: 'SYS-00', what, cause: 'Jumlah stok harus bilangan bulat lebih dari 0.', nextLabel: 'Perbaiki jumlah stok lalu coba lagi' };
  }
  if (raw.includes('STOK_TIDAK_VALID')) {
    return { code: 'SYS-00', what, cause: 'Stok hasil perubahan berada di luar batas yang diizinkan.', nextLabel: 'Periksa jumlah stok lalu coba lagi' };
  }
  if (raw.includes('PRODUK_TIDAK_DITEMUKAN')) {
    return { code: 'SYS-00', what, cause: 'Produk tidak ditemukan di usaha ini, mungkin sudah dihapus.', nextLabel: 'Muat ulang lalu coba lagi' };
  }
  if (raw.includes('METODE_TIDAK_DIDUKUNG')) {
    return { code: 'SYS-00', what, cause: 'Metode pembayaran tidak didukung. Pilih Tunai atau QRIS.', nextLabel: 'Pilih metode pembayaran lalu coba lagi' };
  }
  if (raw.includes('FITUR_QRIS_NONAKTIF')) {
    return { code: 'SYS-00', what, cause: 'Pembayaran QRIS manual sedang dinonaktifkan admin Nuvora untuk usaha ini.', nextLabel: 'Gunakan pembayaran Tunai' };
  }
  if (raw.includes('BATAS_PENGGUNA_TERCAPAI')) {
    return { code: 'SYS-00', what, cause: 'Jumlah pengguna aktif sudah mencapai batas Paket Gratis (6 akun aktif: pemilik + 5 karyawan; karyawan nonaktif tidak dihitung). Paket Pro tanpa batas pengguna.', nextLabel: 'Hubungi admin Nuvora untuk upgrade ke Paket Pro' };
  }
  if (raw.includes('FITUR_PRO_SAJA')) {
    return { code: 'PRO-01', what, cause: 'Fitur ini hanya tersedia untuk usaha dengan Paket Pro aktif.', nextLabel: 'Hubungi admin Nuvora untuk mengaktifkan Paket Pro' };
  }
  if (raw.includes('TRANSAKSI_TIDAK_DITEMUKAN')) {
    return { code: 'SYS-00', what, cause: 'Transaksi tidak ditemukan di usaha ini, mungkin sudah dihapus.', nextLabel: 'Muat ulang lalu periksa riwayat' };
  }
  if (raw.includes('BUKAN_TRANSAKSI_QRIS')) {
    return { code: 'SYS-00', what, cause: 'Transaksi ini bukan pembayaran QRIS dan tidak perlu diverifikasi.', nextLabel: 'Muat ulang halaman' };
  }
  if (raw.includes('PESAN_KOSONG')) {
    return { code: 'SYS-00', what, cause: 'Tulis pesan atau lampirkan minimal satu file sebelum mengirim.', nextLabel: 'Tulis pesan lalu kirim lagi' };
  }
  if (raw.includes('PESAN_TERLALU_PANJANG')) {
    return { code: 'SYS-00', what, cause: 'Pesan terlalu panjang. Batas maksimal 2000 karakter.', nextLabel: 'Persingkat pesan lalu kirim lagi' };
  }
  if (raw.includes('LAMPIRAN_TERLALU_BANYAK')) {
    return { code: 'SYS-00', what, cause: 'Jumlah lampiran melebihi batas maksimal 3 file per pesan.', nextLabel: 'Hapus beberapa lampiran lalu coba lagi' };
  }
  if (raw.includes('LAMPIRAN_TIDAK_VALID')) {
    return { code: 'SYS-00', what, cause: 'Lampiran tidak valid. Gunakan gambar JPG/PNG/WebP atau PDF maksimal 5 MB per file.', nextLabel: 'Pilih file lain lalu coba lagi' };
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
    return { code: 'SYS-00', what, cause: 'Akun belum terhubung ke usaha mana pun.', nextLabel: 'Minta Pemilik menambahkan akun Anda di Panel Merchant' };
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
  if (pgCode === '23505' || raw.includes('23505') || lower.includes('duplicate key')) {
    return { code: 'SYS-00', what, cause: 'Data yang sama sudah tersimpan.', nextLabel: 'Muat ulang lalu coba lagi' };
  }
  if (
    pgCode.startsWith('PGRST') || httpStatus >= 400 ||
    lower.includes('unexpected token') || lower.includes('invalid json') ||
    lower.includes('failed to parse') || lower.includes('invalid response')
  ) {
    return {
      code: 'SYNC-03',
      what,
      cause: 'Respons server tidak valid atau server mengembalikan error HTTP.',
      nextLabel: 'Muat ulang lalu coba lagi',
    };
  }
  return {
    code: 'SYS-00',
    what,
    cause: raw ? `${raw}. Server menolak permintaan atau terjadi gangguan sementara.` : 'Server menolak permintaan atau terjadi gangguan sementara.',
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
