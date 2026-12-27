import { createClient } from '@supabase/supabase-js';

const MAX_IDEMPOTENCY_KEY_LENGTH = 200;
const RPC_NAME = 'create_sale_v2';
const RPC_NAME_OFFLINE = 'create_sale_v3';

class SyncError extends Error {
  constructor(status, code, title, message, action) {
    super(message);
    this.status = status;
    this.code = code;
    this.title = title;
    this.action = action;
  }
}

function fail(status, code, title, message, action) {
  throw new SyncError(status, code, title, message, action);
}

function getEnv() {
  return {
    url:
      process.env.VITE_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      '',
    anonKey:
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      '',
  };
}

function createUserClient(env, token) {
  return createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

function getBearer(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  const match = String(header).match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function parseJsonBody(raw) {
  if (typeof raw !== 'string') {
    fail(
      400,
      'VAL-01',
      'Format Permintaan Tidak Valid',
      'Isi permintaan sinkronisasi harus berupa JSON object yang valid.',
      'Muat ulang aplikasi lalu ulangi transaksi.',
    );
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    fail(
      400,
      'VAL-01',
      'Format Permintaan Tidak Valid',
      'Isi permintaan sinkronisasi bukan JSON yang valid.',
      'Muat ulang aplikasi lalu ulangi transaksi.',
    );
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    fail(
      400,
      'VAL-01',
      'Format Permintaan Tidak Valid',
      'Isi permintaan sinkronisasi harus berupa JSON object.',
      'Muat ulang aplikasi lalu ulangi transaksi.',
    );
  }
  return parsed;
}

function getBody(req) {
  const raw = req.body;
  if (raw === undefined || raw === null || raw === '') return {};
  if (typeof raw === 'string') return parseJsonBody(raw);
  if (Buffer.isBuffer(raw)) return parseJsonBody(raw.toString('utf8'));
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    fail(
      400,
      'VAL-01',
      'Format Permintaan Tidak Valid',
      'Isi permintaan sinkronisasi harus berupa JSON object.',
      'Muat ulang aplikasi lalu ulangi transaksi.',
    );
  }
  return raw;
}

const VALIDATION_ERRORS = {
  IDEMPOTENCY_KEY_KOSONG: {
    title: 'Kunci Sinkronisasi Tidak Valid',
    message: 'Kunci idempotensi penjualan kosong atau tidak valid.',
    action: 'Muat ulang aplikasi lalu ulangi transaksi.',
  },
  PAYLOAD_TIDAK_VALID: {
    title: 'Data Penjualan Tidak Valid',
    message: 'Payload penjualan wajib berupa object.',
    action: 'Muat ulang aplikasi lalu ulangi transaksi.',
  },
  KERANJANG_KOSONG: {
    title: 'Keranjang Kosong',
    message: 'Keranjang penjualan tidak berisi produk.',
    action: 'Tambahkan produk lalu ulangi transaksi.',
  },
  ITEM_TIDAK_VALID: {
    title: 'Item Penjualan Tidak Valid',
    message: 'Jumlah atau produk pada keranjang tidak valid.',
    action: 'Periksa keranjang lalu ulangi transaksi.',
  },
  METODE_TIDAK_DIDUKUNG: {
    title: 'Metode Pembayaran Tidak Didukung',
    message: 'Metode pembayaran penjualan harus Tunai atau QRIS.',
    action: 'Pilih metode pembayaran lalu ulangi transaksi.',
  },
  FITUR_QRIS_NONAKTIF: {
    title: 'Pembayaran QRIS Nonaktif',
    message: 'Pembayaran QRIS manual sedang dinonaktifkan admin Nuvora untuk usaha ini.',
    action: 'Gunakan pembayaran Tunai lalu ulangi transaksi.',
  },
  UANG_TIDAK_VALID: {
    title: 'Jumlah Uang Tidak Valid',
    message: 'Jumlah uang tunai yang diterima tidak valid.',
    action: 'Isi jumlah uang diterima lalu ulangi transaksi.',
  },
  UANG_KURANG: {
    title: 'Uang Diterima Kurang',
    message: 'Uang tunai yang diterima kurang dari total belanja.',
    action: 'Ubah jumlah uang diterima lalu ulangi transaksi.',
  },
  DISKON_TIDAK_VALID: {
    title: 'Diskon Tidak Valid',
    message: 'Diskon transaksi berada di luar batas yang diizinkan.',
    action: 'Periksa diskon lalu ulangi transaksi.',
  },
  BATAS_PENGGUNA_TERCAPAI: {
    title: 'Batas Pengguna Paket Tercapai',
    message: 'Paket Gratis mendukung 6 akun aktif (pemilik + 5 karyawan). Karyawan nonaktif tidak dihitung. Paket Pro tanpa batas pengguna.',
    action: 'Hubungi admin Nuvora untuk upgrade ke Paket Pro.',
  },
  FITUR_PRO_SAJA: {
    title: 'Fitur Khusus Paket Pro',
    message: 'Fitur ini hanya tersedia untuk usaha dengan Paket Pro aktif.',
    action: 'Hubungi admin Nuvora untuk mengaktifkan Paket Pro.',
  },
  PRODUK_TIDAK_DITEMUKAN: {
    status: 404,
    title: 'Produk Tidak Ditemukan',
    message: 'Produk pada keranjang tidak ditemukan atau bukan milik usaha ini.',
    action: 'Muat ulang daftar produk lalu ulangi transaksi.',
  },
};

function mapError(err) {
  if (err instanceof SyncError) return err;

  const raw = String(err?.message || err || '');
  const lower = raw.toLowerCase();
  const status = Number(err?.status || err?.statusCode || 0);

  if (raw.includes('LOGIN_REQUIRED')) {
    return new SyncError(
      401,
      'LOGIN-01',
      'Sesi Masuk Tidak Ditemukan',
      'Sesi login tidak ditemukan atau sudah berakhir.',
      'Silakan masuk kembali ke aplikasi.',
    );
  }
  if (raw.includes('AKSES_KASIR_DITOLAK')) {
    return new SyncError(
      403,
      'LOGIN-03',
      'Akses Kasir Ditolak',
      'Akun ini tidak memiliki izin Akses Kasir untuk mencatat penjualan.',
      'Minta Pemilik usaha menyalakan Akses Kasir di Panel Merchant.',
    );
  }
  if (raw.includes('AKUN_NONAKTIF')) {
    return new SyncError(
      403,
      'LOGIN-03',
      'Akun Karyawan Dinonaktifkan',
      'Akun ini sedang dinonaktifkan oleh Pemilik usaha.',
      'Hubungi Pemilik usaha untuk mengaktifkan kembali akun.',
    );
  }
  if (raw.includes('AKUN_DISUSPEND')) {
    return new SyncError(
      403,
      'LOGIN-03',
      'Akun Dinonaktifkan Admin',
      'Akun ini sedang disuspend oleh admin Nuvora.',
      'Hubungi admin Nuvora untuk mengaktifkan kembali akun.',
    );
  }
  if (raw.includes('AKUN_DIBANNED')) {
    return new SyncError(
      403,
      'LOGIN-03',
      'Akun Diblokir',
      'Akun ini diblokir oleh admin Nuvora.',
      'Hubungi admin Nuvora untuk informasi lebih lanjut.',
    );
  }
  if (raw.includes('SESI_DIPUTUS')) {
    return new SyncError(
      401,
      'LOGIN-03',
      'Sesi Ditutup',
      'Sesi ditutup karena akun masuk di perangkat lain.',
      'Masuk kembali ke aplikasi.',
    );
  }
  if (raw.includes('TENANT_DISUSPEND')) {
    return new SyncError(
      403,
      'LOGIN-03',
      'Usaha Dinonaktifkan Admin',
      'Usaha ini sedang disuspend oleh admin Nuvora.',
      'Hubungi admin Nuvora untuk informasi lebih lanjut.',
    );
  }
  if (raw.includes('TENANT_EXPIRED')) {
    return new SyncError(
      403,
      'LOGIN-03',
      'Masa Aktif Usaha Berakhir',
      'Masa aktif usaha ini sudah berakhir.',
      'Hubungi admin Nuvora untuk perpanjangan.',
    );
  }
  if (raw.includes('PROFIL_TIDAK_DITEMUKAN') || raw.includes('TENANT_TIDAK_DITEMUKAN')) {
    return new SyncError(
      403,
      'LOGIN-03',
      'Akun Belum Terhubung ke Usaha',
      'Akun ini belum terdaftar pada usaha mana pun.',
      'Minta Pemilik menghubungkan akun atau selesaikan pendaftaran usaha.',
    );
  }
  if (raw.includes('IDEMPOTENCY_CONFLICT')) {
    return new SyncError(
      409,
      'SYNC-02',
      'Konflik Sinkronisasi',
      'Permintaan dengan kunci sama sudah diproses memakai data berbeda. Data lokal tetap aman dan perlu diperiksa pemilik.',
      'Periksa transaksi di riwayat lalu hubungi pemilik sebelum mengirim ulang.',
    );
  }
  for (const [key, entry] of Object.entries(VALIDATION_ERRORS)) {
    if (raw.includes(key)) {
      return new SyncError(entry.status || 400, 'VAL-01', entry.title, entry.message, entry.action);
    }
  }
  if (status === 429 || lower.includes('too many requests') || lower.includes('rate limit')) {
    return new SyncError(
      429,
      'LOGIN-02',
      'Terlalu Banyak Permintaan',
      'Permintaan sinkronisasi terlalu sering dalam waktu singkat.',
      'Tunggu beberapa menit lalu coba lagi.',
    );
  }
  if (
    status === 401 ||
    lower.includes('jwt') ||
    lower.includes('invalid token') ||
    lower.includes('token is expired')
  ) {
    return new SyncError(
      401,
      'LOGIN-01',
      'Sesi Tidak Valid',
      'Token login tidak dapat diverifikasi atau sudah kedaluwarsa.',
      'Silakan masuk kembali ke aplikasi.',
    );
  }
  if (
    status === 403 ||
    err?.code === '42501' ||
    lower.includes('permission denied') ||
    lower.includes('row-level security')
  ) {
    return new SyncError(
      403,
      'SYS-00',
      'Akses Ditolak',
      'Akun ini tidak memiliki izin untuk tindakan tersebut di usaha ini.',
      'Hubungi Pemilik usaha.',
    );
  }
  return new SyncError(
    500,
    'SYS-00',
    'Gagal Menyinkronkan Penjualan',
    'Server belum dapat memproses penjualan ke database.',
    'Coba lagi beberapa saat lagi.',
  );
}

export function createSyncHandler(options = {}) {
  const readEnv =
    typeof options.env === 'function' ? options.env : options.env ? () => options.env : getEnv;
  const makeUserClient = options.createUserClient || createUserClient;
  const logger = options.logger || console;

  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const method = String(req.method || '').toUpperCase();
    if (method === 'OPTIONS') return res.status(204).end();

    try {
      if (method !== 'POST') {
        fail(
          405,
          'SYS-00',
          'Metode Tidak Didukung',
          'Endpoint sinkronisasi hanya menerima POST.',
          'Muat ulang aplikasi lalu ulangi transaksi.',
        );
      }

      const env = readEnv();
      if (!env?.url || !env?.anonKey) {
        fail(
          500,
          'SYS-00',
          'Konfigurasi Server Belum Siap',
          'Environment Supabase untuk sinkronisasi POS belum lengkap di server.',
          'Hubungi admin Nuvora untuk memeriksa environment server.',
        );
      }

      const token = getBearer(req);
      if (!token) {
        fail(
          401,
          'LOGIN-01',
          'Sesi Masuk Tidak Ditemukan',
          'Token login tidak tersedia atau sesi sudah berakhir.',
          'Silakan masuk kembali ke aplikasi.',
        );
      }

      const body = getBody(req);
      const operation = typeof body.operation === 'string' ? body.operation.trim() : '';
      if (operation !== 'sale.create') {
        fail(
          400,
          'VAL-01',
          'Operasi Sinkronisasi Tidak Dikenal',
          'Server hanya menerima operasi sale.create untuk sinkronisasi penjualan.',
          'Perbarui aplikasi lalu ulangi transaksi.',
        );
      }

      const idempotencyKey =
        typeof body.idempotency_key === 'string' ? body.idempotency_key.trim() : '';
      if (!idempotencyKey || idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
        fail(
          400,
          'VAL-01',
          'Kunci Sinkronisasi Tidak Valid',
          'Kunci idempotensi wajib diisi dan maksimal 200 karakter.',
          'Muat ulang aplikasi lalu ulangi transaksi.',
        );
      }

      if (!body.payload || typeof body.payload !== 'object' || Array.isArray(body.payload)) {
        fail(
          400,
          'VAL-01',
          'Data Penjualan Tidak Valid',
          'Payload penjualan wajib berupa object.',
          'Muat ulang aplikasi lalu ulangi transaksi.',
        );
      }

      const client = makeUserClient(env, token);
      const rpcName = body.payload.payment_method === 'Kasbon'
        ? 'create_kasbon_sale'
        : (body.payload.occurred_at || body.payload.invoice_no ? RPC_NAME_OFFLINE : RPC_NAME);
      const { data, error } = await client.rpc(rpcName, {
        idempotency_key: idempotencyKey,
        payload: body.payload,
      });
      if (error) throw error;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        fail(
          502,
          'SYNC-03',
          'Respons Sinkronisasi Tidak Valid',
          'Server tidak mengembalikan data penjualan yang valid.',
          'Coba lagi beberapa saat lagi.',
        );
      }

      return res.status(200).json({ ok: true, sale: data });
    } catch (err) {
      const mapped = mapError(err);
      if (mapped.status >= 500) {
        logger.error('[sync-api]', mapped.code, err?.message || err);
      }
      return res.status(mapped.status).json({
        code: mapped.code,
        title: mapped.title,
        message: mapped.message,
        action: mapped.action,
      });
    }
  };
}

export default createSyncHandler();
