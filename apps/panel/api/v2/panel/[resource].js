import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
import { dashboardTransactionMetrics, jakartaDateString } from '../../../src/lib/reportMetrics.js';

class PanelError extends Error {
  constructor(status, code, title, message, action) {
    super(message);
    this.status = status;
    this.code = code;
    this.title = title;
    this.action = action;
  }
}

function fail(status, code, title, message, action) {
  throw new PanelError(status, code, title, message, action);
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
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  };
}

function createAnonClient(env) {
  return createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function createServiceClient(env) {
  return createClient(env.url, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function createUserClient(env, token) {
  return createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

function getBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function getAction(req) {
  const body = getBody(req);
  return String(req.query?.action || body.action || '').trim();
}

function getBearer(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  const match = String(header).match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : '';
}

function getOrigin(req) {
  const forwardedProto = req.headers?.['x-forwarded-proto'];
  const proto = String(Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto || 'https').split(',')[0].trim();
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host || '';
  return host ? `${proto}://${host}` : '';
}

function getResetRedirect(req) {
  const origin = getOrigin(req);
  return origin ? `${origin}/reset-password` : undefined;
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isExistingEmailError(error) {
  const text = `${error?.code || ''} ${error?.message || ''}`.toLowerCase();
  return (
    text.includes('email_exists') ||
    text.includes('already') ||
    text.includes('registered') ||
    text.includes('sudah terdaftar')
  );
}

function isRateLimitError(error) {
  const text = `${error?.code || ''} ${error?.message || ''}`.toLowerCase();
  return text.includes('rate limit') || text.includes('too many') || error?.status === 429;
}

function requireUuid(value) {
  const id = String(value || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    fail(
      400,
      'VAL-01',
      'ID Karyawan Tidak Valid',
      'Permintaan tidak menyertakan identitas karyawan yang valid.',
      'Muat ulang halaman Karyawan lalu pilih karyawan kembali.'
    );
  }
  return id;
}

function mapError(err, fallbackTitle, fallbackAction) {
  if (err instanceof PanelError) return err;
  const raw = String(err?.message || err || '');
  const lower = raw.toLowerCase();

  if (raw.includes('LOGIN_REQUIRED')) {
    return new PanelError(401, 'LOGIN-01', 'Sesi Masuk Tidak Ditemukan', 'Sesi login tidak ditemukan atau sudah berakhir.', 'Silakan masuk kembali ke Panel Merchant.');
  }
  if (raw.includes('AKUN_NONAKTIF')) {
    return new PanelError(403, 'LOGIN-03', 'Akun Karyawan Dinonaktifkan', 'Akun ini sudah dinonaktifkan oleh Pemilik usaha dan tidak dapat mengakses Nuvora.', 'Hubungi Pemilik usaha untuk mengaktifkan kembali akun Anda.');
  }
  if (raw.includes('AKSES_KHUSUS_PEMILIK')) {
    return new PanelError(403, 'LOGIN-03', 'Akses Ditolak — Khusus Pemilik', 'Akun Karyawan tidak diizinkan mengakses Panel Merchant Nuvora. Panel ini hanya untuk Pemilik usaha.', 'Keluar dari sesi ini dan masuk kembali menggunakan akun Pemilik usaha Anda.');
  }
  if (raw.includes('AKSES_KASIR_DITOLAK')) {
    return new PanelError(403, 'LOGIN-03', 'Akses Ditolak — Kasir Tidak Diizinkan', 'Akun Anda tidak memiliki izin akses Kasir. Transaksi dan penjualan hanya dapat diakses oleh Pemilik atau karyawan dengan izin Akses Kasir.', 'Buka halaman Karyawan, pilih karyawan, lalu nyalakan toggle Akses Kasir.');
  }
  if (raw.includes('PROFIL_TIDAK_DITEMUKAN')) {
    return new PanelError(403, 'LOGIN-03', 'Akun Belum Terhubung ke Usaha', 'Akun ini belum terdaftar sebagai Pemilik atau Karyawan usaha mana pun.', 'Daftarkan usaha melalui halaman Daftar Usaha atau hubungi Pemilik usaha.');
  }
  if (raw.includes('AKUN_DISUSPEND')) {
    return new PanelError(403, 'LOGIN-03', 'Akun Sedang Disuspend', 'Akun Anda sedang disuspend oleh admin Nuvora.', 'Hubungi admin Nuvora untuk mengaktifkan kembali.');
  }
  if (raw.includes('AKUN_DIBANNED')) {
    return new PanelError(403, 'LOGIN-03', 'Akun Diblokir', 'Akun Anda diblokir oleh admin Nuvora.', 'Hubungi admin Nuvora untuk informasi lebih lanjut.');
  }
  if (raw.includes('SESI_DIPUTUS')) {
    return new PanelError(403, 'LOGIN-03', 'Sesi Ditutup', 'Sesi Anda ditutup karena login di perangkat lain atau akun dinonaktifkan.', 'Silakan masuk kembali menggunakan akun Anda.');
  }
  if (raw.includes('TENANT_DISUSPEND')) {
    return new PanelError(403, 'LOGIN-03', 'Usaha Sedang Disuspend', 'Usaha Anda sedang disuspend oleh admin Nuvora.', 'Hubungi admin Nuvora untuk informasi lebih lanjut.');
  }
  if (raw.includes('TENANT_EXPIRED')) {
    return new PanelError(403, 'LOGIN-03', 'Masa Aktif Usaha Berakhir', 'Masa aktif usaha Anda sudah berakhir.', 'Hubungi admin Nuvora untuk perpanjangan.');
  }
  if (raw.includes('MAINTENANCE')) {
    return new PanelError(503, 'LOGIN-03', 'Nuvora Sedang Dalam Pemeliharaan', 'Layanan Nuvora sedang dalam pemeliharaan sementara.', 'Coba lagi beberapa saat lagi.');
  }
  if (raw.includes('BATAS_PENGGUNA_TERCAPAI')) {
    return new PanelError(409, 'QUOTA-01', 'Kuota Pengguna Paket Penuh', 'Paket Gratis mendukung 6 akun aktif (pemilik + 5 karyawan; karyawan nonaktif tidak dihitung). Paket Pro tanpa batas pengguna.', 'Hubungi admin Nuvora untuk upgrade ke Paket Pro atau nonaktifkan karyawan yang tidak terpakai.');
  }
  if (raw.includes('FITUR_PRO_SAJA')) {
    return new PanelError(403, 'PRO-01', 'Fitur Khusus Paket Pro', 'Fitur ini hanya tersedia untuk usaha dengan Paket Pro aktif.', 'Hubungi admin Nuvora untuk mengaktifkan Paket Pro.');
  }
  if (raw.includes('EMAIL_SUDAH_TERDAFTAR')) {
    return new PanelError(409, 'EMAIL-01', 'Email Sudah Terpakai', 'Alamat email tersebut sudah terdaftar pada akun lain di Nuvora.', 'Gunakan alamat email berbeda untuk karyawan ini.');
  }
  if (raw.includes('KARYAWAN_TIDAK_DITEMUKAN')) {
    return new PanelError(404, 'VAL-01', 'Karyawan Tidak Ditemukan', 'Data karyawan tidak ditemukan atau bukan milik usaha Anda.', 'Muat ulang halaman Karyawan untuk menyinkronkan daftar terbaru.');
  }
  if (raw.includes('PENGELUARAN_TIDAK_DITEMUKAN')) {
    return new PanelError(404, 'VAL-01', 'Pengeluaran Tidak Ditemukan', 'Data pengeluaran tidak ditemukan atau bukan milik usaha Anda.', 'Muat ulang halaman Keuangan untuk menyinkronkan daftar terbaru.');
  }
  if (raw.includes('PRODUK_TIDAK_DITEMUKAN')) {
    return new PanelError(404, 'VAL-01', 'Produk Tidak Ditemukan', 'Produk yang dipilih tidak ditemukan atau bukan milik usaha Anda.', 'Muat ulang halaman Keuangan lalu pilih produk kembali.');
  }
  if (raw.includes('KATEGORI_TIDAK_VALID')) {
    return new PanelError(400, 'VAL-01', 'Kategori Pengeluaran Tidak Valid', 'Kategori pengeluaran tidak dikenali oleh server.', 'Pilih salah satu kategori yang tersedia lalu simpan kembali.');
  }
  if (raw.includes('KETERANGAN_TIDAK_VALID')) {
    return new PanelError(400, 'VAL-01', 'Keterangan Pengeluaran Wajib Diisi', 'Keterangan pengeluaran belum diisi atau lebih dari 200 karakter.', 'Isi keterangan singkat pengeluaran lalu simpan kembali.');
  }
  if (raw.includes('TANGGAL_TIDAK_VALID')) {
    return new PanelError(400, 'VAL-01', 'Tanggal Tidak Valid', 'Tanggal yang dikirim tidak dikenali oleh server.', 'Periksa kembali tanggal lalu simpan ulang.');
  }
  if (raw.includes('NOMINAL_TIDAK_VALID') || raw.includes('HARGA_BELI_TIDAK_VALID') || raw.includes('JUMLAH_TIDAK_VALID')) {
    return new PanelError(400, 'VAL-01', 'Angka Keuangan Tidak Valid', 'Nominal, jumlah, atau harga beli harus berupa angka bulat lebih dari nol dan tidak terlalu besar.', 'Periksa kembali angka yang dimasukkan lalu simpan ulang.');
  }
  if (raw.includes('IDEMPOTENCY_CONFLICT')) {
    return new PanelError(409, 'SYNC-02', 'Permintaan Sudah Diproses', 'Data dengan kunci permintaan ini sudah tersimpan dengan isi yang berbeda.', 'Muat ulang halaman Keuangan lalu periksa data sebelum mengirim ulang.');
  }
  if (raw.includes('NAMA_TIDAK_VALID')) {
    return new PanelError(400, 'VAL-01', 'Nama Karyawan Tidak Valid', 'Nama karyawan wajib diisi dan maksimal 120 karakter.', 'Perbaiki nama karyawan lalu simpan kembali.');
  }
  if (raw.includes('NAMA_OUTLET_TIDAK_VALID')) {
    return new PanelError(400, 'VAL-01', 'Nama Outlet Wajib Diisi', 'Nama outlet tidak boleh kosong dan maksimal 120 karakter.', 'Isi kolom Nama Outlet lalu klik Simpan Pengaturan.');
  }
  if (raw.includes('TELEPON_TIDAK_VALID')) {
    return new PanelError(400, 'VAL-01', 'Nomor Telepon Outlet Tidak Valid', 'Nomor telepon outlet minimal 8 digit dan maksimal 30 karakter.', 'Periksa kembali nomor telepon outlet pada formulir.');
  }
  if (raw.includes('PENGGUNA_AUTH_TIDAK_DITEMUKAN')) {
    return new PanelError(404, 'VAL-01', 'Akun Login Karyawan Tidak Ditemukan', 'Akun autentikasi karyawan tidak ditemukan di Supabase Auth.', 'Hapus data karyawan ini lalu tambahkan ulang.');
  }
  if (raw.includes('DATA_TIDAK_VALID')) {
    return new PanelError(400, 'VAL-01', 'Data Tidak Valid', 'Data yang dikirim tidak valid atau melebihi batas panjang.', 'Periksa kembali isian formulir lalu coba lagi.');
  }
  if (raw.includes('TENANT_SUDAH_ADA')) {
    return new PanelError(409, 'SYS-00', 'Usaha Sudah Terdaftar', 'Akun ini sudah terhubung ke sebuah usaha.', 'Muat ulang halaman Ringkasan.');
  }
  if (isRateLimitError(err)) {
    return new PanelError(429, 'LOGIN-02', 'Terlalu Banyak Permintaan', 'Permintaan ke layanan akun terlalu sering dalam waktu singkat.', 'Tunggu beberapa menit lalu coba lagi.');
  }
  if (isExistingEmailError(err) || lower.includes('invalid email')) {
    return new PanelError(409, 'EMAIL-01', 'Email Sudah Terpakai', 'Alamat email tersebut sudah terdaftar pada akun lain di Nuvora.', 'Gunakan alamat email lain atau masuk melalui halaman Masuk Pemilik.');
  }

  return new PanelError(
    500,
    'SYNC-01',
    fallbackTitle,
    'Server Nuvora mengalami kendala saat memproses permintaan.',
    fallbackAction
  );
}

async function requireAuthUser(req, env) {
  const token = getBearer(req);
  if (!token) {
    fail(401, 'LOGIN-01', 'Sesi Masuk Tidak Ditemukan', 'Token autentikasi tidak tersedia atau telah kedaluwarsa.', 'Silakan masuk kembali menggunakan akun Pemilik Anda.');
  }
  const anon = createAnonClient(env);
  const { data, error } = await anon.auth.getUser(token);
  if (error || !data?.user) {
    fail(401, 'LOGIN-01', 'Sesi Tidak Valid', 'Kami tidak dapat memverifikasi sesi login Anda saat ini.', 'Muat ulang halaman atau masuk kembali menggunakan email dan kata sandi.');
  }
  return { token, user: data.user };
}

async function requireOwner(req, env) {
  const { token } = await requireAuthUser(req, env);
  const client = createUserClient(env, token);
  const { data, error } = await client.rpc('panel_context');
  if (error) throw error;
  if (!data?.tenant) {
    fail(403, 'LOGIN-03', 'Akun Belum Terhubung ke Usaha', 'Akun ini belum terdaftar sebagai Pemilik usaha.', 'Daftarkan usaha melalui halaman Daftar Usaha.');
  }
  return { client, context: data };
}

async function trySendResetEmail(env, email, redirectTo) {
  const anon = createAnonClient(env);
  const options = redirectTo ? { redirectTo } : undefined;
  const { error } = await anon.auth.resetPasswordForEmail(email, options);
  return { ok: !error, error };
}

function resetEmailFailure(error) {
  if (isRateLimitError(error)) {
    fail(429, 'LOGIN-02', 'Terlalu Banyak Permintaan', 'Permintaan email reset terlalu sering dalam waktu singkat.', 'Tunggu beberapa menit lalu coba lagi.');
  }
  fail(
    502,
    'SYNC-01',
    'Email Reset Gagal Dikirim',
    'Layanan email Nuvora belum dapat mengirim tautan reset ke alamat tersebut.',
    'Pastikan pengiriman email/SMTP Supabase aktif lalu coba lagi.'
  );
}

async function createEmployeeAuthUser(env, { email, password, fullName, tenantId }) {
  const metadata = { full_name: fullName, role: 'employee', tenant_id: tenantId };
  if (env.serviceKey) {
    const service = createServiceClient(env);
    const { data, error } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: metadata,
    });
    if (error) {
      if (isExistingEmailError(error)) {
        fail(409, 'EMAIL-01', 'Email Sudah Dipakai', `Alamat email ${email} sudah terdaftar pada akun lain di Nuvora.`, 'Gunakan alamat email berbeda untuk karyawan ini.');
      }
      throw error;
    }
    if (!data?.user) throw new Error('AUTH_USER_CREATE_FAILED');
    return data.user;
  }

  const anon = createAnonClient(env);
  const { data, error } = await anon.auth.signUp({
    email,
    password,
    options: { data: metadata },
  });
  if (error) {
    if (isExistingEmailError(error)) {
      fail(409, 'EMAIL-01', 'Email Sudah Dipakai', `Alamat email ${email} sudah terdaftar pada akun lain di Nuvora.`, 'Gunakan alamat email berbeda untuk karyawan ini.');
    }
    throw error;
  }
  if (!data?.user) throw new Error('AUTH_USER_CREATE_FAILED');
  if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    fail(409, 'EMAIL-01', 'Email Sudah Dipakai', `Alamat email ${email} sudah terdaftar pada akun lain di Nuvora.`, 'Gunakan alamat email berbeda untuk karyawan ini.');
  }
  return data.user;
}

async function deleteAuthUserIfPossible(env, userId) {
  if (!env.serviceKey || !userId) return;
  try {
    const service = createServiceClient(env);
    await service.auth.admin.deleteUser(userId);
  } catch (err) {
    console.error('[panel-api] rollback auth user gagal:', err?.message || err);
  }
}

async function handleAuth(req, res, env) {
  if (req.method !== 'POST') {
    fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint autentikasi hanya menerima POST.', 'Muat ulang halaman lalu coba lagi.');
  }
  const action = getAction(req);
  const body = getBody(req);

  if (action === 'register') {
    const cleanBusiness = String(body.businessName || '').trim();
    const cleanOwner = String(body.ownerName || '').trim();
    const cleanEmail = normalizeEmail(body.email);
    const password = String(body.password || '');

    if (!cleanBusiness || !cleanEmail || !password) {
      fail(400, 'LOGIN-01', 'Data Pendaftaran Belum Lengkap', 'Nama usaha, email pemilik, dan kata sandi wajib diisi untuk membuat akun.', 'Lengkapi seluruh kolom pendaftaran lalu tekan Daftar & Masuk.');
    }
    if (cleanBusiness.length > 120) {
      fail(400, 'LOGIN-01', 'Nama Usaha Terlalu Panjang', 'Nama usaha maksimal 120 karakter.', 'Persingkat nama usaha lalu coba lagi.');
    }
    if (!isValidEmail(cleanEmail)) {
      fail(400, 'LOGIN-01', 'Format Email Tidak Valid', 'Alamat email yang dimasukkan tidak sesuai format standar (contoh: nama@usaha.id).', 'Perbaiki penulisan email Anda lalu coba kembali.');
    }
    if (password.length < 6) {
      fail(400, 'LOGIN-01', 'Kata Sandi Terlalu Pendek', 'Kata sandi harus terdiri dari minimal 6 karakter demi keamanan akun Pemilik.', 'Masukkan kata sandi dengan minimal 6 karakter.');
    }

    const anon = createAnonClient(env);
    const { data, error } = await anon.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: cleanOwner || `Pemilik ${cleanBusiness}`,
          role: 'owner',
          business_name: cleanBusiness,
        },
      },
    });
    if (error) {
      if (isExistingEmailError(error)) {
        fail(409, 'EMAIL-01', 'Email Sudah Terpakai', `Email ${cleanEmail} sudah terdaftar di sistem Nuvora.`, 'Gunakan alamat email lain atau masuk melalui halaman Masuk Pemilik.');
      }
      throw error;
    }
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      fail(409, 'EMAIL-01', 'Email Sudah Terpakai', `Email ${cleanEmail} sudah terdaftar di sistem Nuvora.`, 'Gunakan alamat email lain atau masuk melalui halaman Masuk Pemilik.');
    }
    if (!data?.session) {
      return res.status(201).json({
        ok: true,
        requiresConfirmation: true,
        message: 'Pendaftaran berhasil. Cek email untuk konfirmasi, lalu masuk melalui halaman Masuk Pemilik.',
      });
    }

    const userClient = createUserClient(env, data.session.access_token);
    const { error: tenantError } = await userClient.rpc('create_tenant', { name: cleanBusiness });
    if (tenantError && !String(tenantError.message || '').includes('TENANT_SUDAH_ADA')) throw tenantError;

    return res.status(201).json({ ok: true, requiresConfirmation: false });
  }

  if (action === 'check-role') {
    const { token, user } = await requireAuthUser(req, env);
    const client = createUserClient(env, token);
    let { data, error } = await client.rpc('panel_context');

    if (error && String(error.message || '').includes('PROFIL_TIDAK_DITEMUKAN')) {
      const businessName = String(user.user_metadata?.business_name || '').trim();
      if (businessName) {
        const { error: createError } = await client.rpc('create_tenant', { name: businessName });
        if (createError && !String(createError.message || '').includes('TENANT_SUDAH_ADA')) throw createError;
        const retry = await client.rpc('panel_context');
        data = retry.data;
        error = retry.error;
      }
    }

    if (error) throw error;
    if (!data?.tenant) {
      fail(403, 'LOGIN-03', 'Akun Belum Terhubung ke Usaha', 'Akun ini belum terdaftar sebagai Pemilik usaha.', 'Daftarkan usaha melalui halaman Daftar Usaha.');
    }

    return res.status(200).json({
      ok: true,
      role: 'owner',
      tenant: data.tenant,
      packageInfo: data.packageInfo,
    });
  }

  if (action === 'request-reset') {
    const cleanEmail = normalizeEmail(body.email);
    if (!isValidEmail(cleanEmail)) {
      fail(400, 'LOGIN-01', 'Format Email Tidak Valid', 'Masukkan alamat email yang valid untuk melakukan pemulihan kata sandi.', 'Periksa format email Anda (contoh: pemilik@usahaku.id) lalu lanjutkan.');
    }

    const result = await trySendResetEmail(env, cleanEmail, getResetRedirect(req));
    if (!result.ok) resetEmailFailure(result.error);

    return res.status(200).json({
      ok: true,
      message: `Jika email ${cleanEmail} terdaftar sebagai akun Nuvora, tautan reset kata sandi sudah dikirim. Periksa kotak masuk atau folder spam.`,
    });
  }

  fail(400, 'SYS-00', 'Aksi Tidak Dikenal', 'Permintaan autentikasi tidak dikenali oleh server.', 'Muat ulang halaman lalu coba lagi.');
}

async function handleDashboard(req, res, env) {
  if (req.method !== 'GET') {
    fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint ringkasan hanya menerima GET.', 'Muat ulang halaman Ringkasan.');
  }
  const { client } = await requireOwner(req, env);
  const { data, error } = await client.rpc('panel_dashboard');
  if (error) throw error;
  if (!data?.tenant) {
    fail(500, 'SYNC-01', 'Gagal Memuat Ringkasan', 'Data ringkasan tidak lengkap dari server.', 'Klik Coba Lagi untuk menyinkronkan ulang.');
  }
  const today = jakartaDateString();
  const isPro = data.packageInfo?.nama_paket === 'Pro';
  const dailyTransactions = [];
  for (let offset = 0; ; offset += 1000) {
    const { data: rows, error: transactionsError } = await client
      .from('transactions')
      .select(isPro ? 'id,trx_date,total,status,payment_status,items' : 'id,trx_date,total,status,payment_status')
      .eq('trx_date', today)
      .order('id', { ascending: true })
      .range(offset, offset + 999);
    if (transactionsError) throw transactionsError;
    dailyTransactions.push(...(rows || []));
    if (!rows || rows.length < 1000) break;
  }
  const dailyMetrics = dashboardTransactionMetrics(dailyTransactions);
  const summary = {
    ...data.summary,
    penjualan_hari_ini: dailyMetrics.penjualan_hari_ini,
    jumlah_transaksi: dailyMetrics.jumlah_transaksi,
  };
  if (isPro) {
    summary.untung_hari_ini = dailyMetrics.untung_hari_ini;
    summary.item_modal_belum_diisi = dailyMetrics.item_modal_belum_diisi;
  }
  return res.status(200).json({
    tenant: data.tenant,
    summary,
    packageInfo: data.packageInfo,
  });
}

async function handleEmployees(req, res, env) {
  if (req.method === 'GET') {
    const { client } = await requireOwner(req, env);
    const { data, error } = await client.rpc('panel_employees_list');
    if (error) throw error;
    return res.status(200).json(data || { employees: [], packageInfo: null });
  }

  if (req.method === 'POST') {
    const { client, context } = await requireOwner(req, env);
    const body = getBody(req);
    const cleanName = String(body.nama || '').trim();
    const cleanEmail = normalizeEmail(body.email);
    const accessMode = body.access_mode === undefined ? 'password' : String(body.access_mode);
    const initialPassword = String(body.initial_password || '');
    const supervisorAbsensi = Boolean(body.supervisor_absensi);
    const statusAktif = body.status_aktif !== false;

    if (!cleanName || !cleanEmail) {
      fail(400, 'VAL-01', 'Data Karyawan Belum Lengkap', 'Nama lengkap dan alamat email karyawan wajib diisi.', 'Lengkapi kolom nama dan email sebelum menyimpan.');
    }
    if (cleanName.length > 120) {
      fail(400, 'VAL-01', 'Nama Karyawan Terlalu Panjang', 'Nama karyawan maksimal 120 karakter.', 'Persingkat nama karyawan lalu simpan kembali.');
    }
    if (!isValidEmail(cleanEmail)) {
      fail(400, 'VAL-01', 'Format Email Tidak Valid', 'Alamat email karyawan yang dimasukkan tidak sesuai format email.', 'Contoh format benar: budi@usahaku.id.');
    }
    if (accessMode !== 'invite' && accessMode !== 'password') {
      fail(400, 'VAL-01', 'Metode Akses Tidak Valid', 'Metode pemberian akses harus Kirim Undangan atau Kata Sandi Awal.', 'Pilih salah satu metode akses lalu simpan kembali.');
    }
    if (accessMode === 'password' && initialPassword.length < 6) {
      fail(400, 'VAL-01', 'Kata Sandi Awal Terlalu Pendek', 'Kata sandi awal karyawan harus terdiri dari minimal 6 karakter.', 'Isi kata sandi awal minimal 6 karakter atau pilih mode Kirim Undangan Email.');
    }

    const used = Number(context.packageInfo?.aktif_terpakai ?? context.packageInfo?.pengguna_terpakai ?? 0);
    const rawLimit = context.packageInfo?.batas_pengguna;
    const limit = rawLimit == null ? null : Number(rawLimit);
    const planName = context.packageInfo?.nama_paket || context.tenant?.plan_name || 'Gratis';
    if (limit !== null && Number.isFinite(limit) && used >= limit) {
      fail(
        409,
        'QUOTA-01',
        'Kuota Pengguna Paket Penuh',
        `Paket ${planName} Anda mendukung maksimal ${limit} pengguna dan saat ini sudah terpakai ${used}/${limit}.`,
        'Hubungi admin Nuvora untuk upgrade ke Paket Pro (pengguna tanpa batas) atau nonaktifkan karyawan yang tidak terpakai.'
      );
    }

    const passwordToUse =
      accessMode === 'password' ? initialPassword : `Nv#${randomBytes(24).toString('base64url')}`;
    const createdUser = await createEmployeeAuthUser(env, {
      email: cleanEmail,
      password: passwordToUse,
      fullName: cleanName,
      tenantId: context.tenant.id,
    });

    let employee;
    try {
      const { data, error } = await client.rpc('panel_employee_add', {
        p_user_id: createdUser.id,
        p_access_mode: accessMode,
      });
      if (error) throw error;
      employee = data;
    } catch (err) {
      await deleteAuthUserIfPossible(env, createdUser.id);
      throw err;
    }

    if (supervisorAbsensi || !statusAktif) {
      const { data, error } = await client.rpc('panel_employee_update', {
        p_user_id: createdUser.id,
        p_supervisor_absensi: supervisorAbsensi,
        p_is_active: statusAktif,
      });
      if (error) throw error;
      employee = data;
    }

    if (body.kasir_access !== undefined) {
      const setResult = await client.rpc('panel_employee_set_kasir_access', {
        p_user_id: createdUser.id,
        p_kasir_access: Boolean(body.kasir_access),
      });
      if (setResult.error) throw setResult.error;
      employee = setResult.data;
    }
    if (body.purchase_access !== undefined) {
      const setResult = await client.rpc('panel_employee_set_access', {
        p_user_id: createdUser.id,
        p_purchase_access: Boolean(body.purchase_access),
      });
      if (setResult.error) throw setResult.error;
      employee = setResult.data;
    }

    let emailSent = true;
    if (accessMode === 'invite') {
      const emailResult = await trySendResetEmail(env, cleanEmail, getResetRedirect(req));
      emailSent = emailResult.ok;
    }

    const message =
      accessMode === 'password'
        ? `Karyawan ${cleanName} berhasil ditambahkan dengan kata sandi awal.`
        : emailSent
        ? `Undangan akses untuk ${cleanName} (${cleanEmail}) berhasil dikirim.`
        : `Akun karyawan ${cleanName} berhasil dibuat, tetapi email undangan gagal dikirim. Gunakan tombol Kirim Ulang / Reset setelah pengiriman email aktif.`;

    return res.status(201).json({ ok: true, employee, message, email_sent: emailSent });
  }

  if (req.method === 'PUT') {
    const { client } = await requireOwner(req, env);
    const body = getBody(req);
    const id = requireUuid(body.id);

    if (body.action === 'resend_invite') {
      const { data: listData, error: listError } = await client.rpc('panel_employees_list');
      if (listError) throw listError;
      const target = (listData?.employees || []).find((item) => item.id === id);
      if (!target) {
        fail(404, 'VAL-01', 'Karyawan Tidak Ditemukan', 'Data karyawan tidak ditemukan atau bukan milik usaha Anda.', 'Muat ulang halaman Karyawan untuk menyinkronkan daftar terbaru.');
      }

      const emailResult = await trySendResetEmail(env, target.email, getResetRedirect(req));
      if (!emailResult.ok) resetEmailFailure(emailResult.error);

      const { data, error } = await client.rpc('panel_employee_invite_sent', { p_user_id: id });
      if (error) throw error;
      return res.status(200).json({
        ok: true,
        employee: data,
        message: `Tautan undangan & reset akses berhasil dikirim ke ${target.email}.`,
      });
    }

    const rpcPayload = { p_user_id: id };
    if (body.nama !== undefined) {
      const cleanName = String(body.nama || '').trim();
      if (!cleanName || cleanName.length > 120) {
        fail(400, 'VAL-01', 'Nama Karyawan Tidak Valid', 'Nama karyawan wajib diisi dan maksimal 120 karakter.', 'Perbaiki nama karyawan lalu simpan kembali.');
      }
      rpcPayload.p_full_name = cleanName;
    }
    if (body.supervisor_absensi !== undefined) {
      rpcPayload.p_supervisor_absensi = Boolean(body.supervisor_absensi);
    }
    if (body.status_aktif !== undefined) {
      rpcPayload.p_is_active = Boolean(body.status_aktif);
    }

    if (body.kasir_access !== undefined) {
      const setResult = await client.rpc('panel_employee_set_kasir_access', {
        p_user_id: id,
        p_kasir_access: Boolean(body.kasir_access),
      });
      if (setResult.error) throw setResult.error;
    }
    if (body.purchase_access !== undefined) {
      const setResult = await client.rpc('panel_employee_set_access', {
        p_user_id: id,
        p_purchase_access: Boolean(body.purchase_access),
      });
      if (setResult.error) throw setResult.error;
    }

    const { data, error } = await client.rpc('panel_employee_update', rpcPayload);
    if (error) throw error;
    return res.status(200).json({
      ok: true,
      employee: data,
      message: `Data & izin akses ${data.nama} berhasil diperbarui.`,
    });
  }

  fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint karyawan tidak mendukung metode tersebut.', 'Muat ulang halaman Karyawan lalu coba lagi.');
}

async function handleSettings(req, res, env) {
  if (req.method === 'GET') {
    const { context } = await requireOwner(req, env);
    return res.status(200).json({
      tenant: context.tenant,
      packageInfo: context.packageInfo,
    });
  }

  if (req.method === 'PUT') {
    const { client } = await requireOwner(req, env);
    const body = getBody(req);

    if (body.action === 'upgrade_plan') {
      fail(
        409,
        'SYS-00',
        'Upgrade Paket Dilakukan melalui Admin Nuvora',
        'Panel Merchant belum memproses pembayaran atau perubahan paket secara langsung.',
        'Hubungi admin Nuvora untuk mengaktifkan Paket Pro: pengguna tanpa batas, custom struk, laporan lengkap, serta HPP & pengeluaran.'
      );
    }

    const cleanOutlet = String(body.outlet_name || '').trim();
    const cleanAddress = String(body.outlet_address || '').trim();
    const cleanPhone = String(body.outlet_phone || '').trim();
    const cleanReceipt = String(body.receipt_info || '').trim();

    if (!cleanOutlet) {
      fail(400, 'VAL-01', 'Nama Outlet Wajib Diisi', 'Nama outlet tidak boleh kosong karena akan dicetak pada header struk pelanggan.', 'Isi kolom Nama Outlet lalu klik Simpan Pengaturan.');
    }
    if (cleanOutlet.length > 120) {
      fail(400, 'VAL-01', 'Nama Outlet Terlalu Panjang', 'Nama outlet maksimal 120 karakter.', 'Persingkat nama outlet lalu simpan kembali.');
    }
    if (cleanPhone.length < 8 || cleanPhone.length > 30) {
      fail(400, 'VAL-01', 'Nomor Telepon Outlet Tidak Valid', 'Masukkan nomor telepon outlet minimal 8 digit dan maksimal 30 karakter.', 'Periksa kembali nomor telepon outlet pada formulir.');
    }
    if (cleanAddress.length > 500 || cleanReceipt.length > 500) {
      fail(400, 'VAL-01', 'Data Outlet Terlalu Panjang', 'Alamat dan informasi struk masing-masing maksimal 500 karakter.', 'Persingkat isian lalu simpan kembali.');
    }

    const { data, error } = await client.rpc('panel_settings_update', {
      p_outlet_name: cleanOutlet,
      p_outlet_address: cleanAddress,
      p_outlet_phone: cleanPhone,
      p_receipt_info: cleanReceipt,
    });
    if (error) throw error;

    return res.status(200).json({
      ok: true,
      tenant: data.tenant,
      packageInfo: data.packageInfo,
      message: 'Informasi outlet & tampilan struk berhasil disimpan.',
    });
  }

  fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint pengaturan tidak mendukung metode tersebut.', 'Muat ulang halaman Pengaturan lalu coba lagi.');
}

async function handleFinance(req, res, env) {
  if (req.method === 'GET') {
    const from = String(req.query?.from || '').trim();
    const to = String(req.query?.to || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      fail(400, 'VAL-01', 'Rentang Tanggal Tidak Valid', 'Tanggal mulai dan akhir laporan tidak lengkap atau formatnya salah.', 'Muat ulang halaman Keuangan lalu pilih periode kembali.');
    }
    if (from > to) {
      fail(400, 'VAL-01', 'Rentang Tanggal Terbalik', 'Tanggal akhir laporan lebih awal daripada tanggal mulai.', 'Pilih periode laporan yang benar lalu muat ulang.');
    }

    const { client } = await requireOwner(req, env);
    const { data, error } = await client.rpc('panel_finance_overview', { p_from: from, p_to: to });
    if (error) throw error;
    if (!data?.summary || !Array.isArray(data?.expenses) || !Array.isArray(data?.purchases)) {
      fail(500, 'SYNC-03', 'Gagal Memuat Data Keuangan', 'Respons data keuangan dari server tidak lengkap.', 'Klik Coba Lagi untuk memuat ulang halaman Keuangan.');
    }
    return res.status(200).json({
      period: data.period || { from, to },
      summary: data.summary,
      expenses: data.expenses,
      purchases: data.purchases,
      products: Array.isArray(data.products) ? data.products : [],
    });
  }

  if (req.method === 'POST') {
    const { client } = await requireOwner(req, env);
    const body = getBody(req);
    const action = String(body.action || '').trim();
    const idempotencyKey = String(body.idempotency_key || '').trim();
    if (!idempotencyKey || idempotencyKey.length > 200) {
      fail(400, 'VAL-01', 'Kunci Permintaan Tidak Tersedia', 'Formulir keuangan tidak menyertakan kunci permintaan yang valid.', 'Tutup formulir lalu buka kembali sebelum menyimpan.');
    }

    if (action === 'create_expense') {
      const payload = {
        expense_date: String(body.expense_date || '').trim(),
        category: String(body.category || '').trim(),
        description: String(body.description || '').trim(),
        paid_to: String(body.paid_to || '').trim(),
        amount: String(body.amount ?? '').trim(),
        note: String(body.note || '').trim(),
      };
      const { data, error } = await client.rpc('panel_expense_create', {
        idempotency_key: idempotencyKey,
        payload,
      });
      if (error) throw error;
      return res.status(201).json({
        ok: true,
        expense: data,
        message: 'Pengeluaran berhasil dicatat.',
      });
    }

    if (action === 'delete_expense') {
      const id = Number(body.id);
      if (!Number.isInteger(id) || id <= 0) {
        fail(400, 'VAL-01', 'ID Pengeluaran Tidak Valid', 'Data pengeluaran yang akan dihapus tidak dikenali.', 'Muat ulang halaman Keuangan lalu coba hapus kembali.');
      }
      const { data, error } = await client.rpc('panel_expense_delete', {
        idempotency_key: idempotencyKey,
        p_expense_id: id,
      });
      if (error) throw error;
      return res.status(200).json({
        ok: true,
        result: data,
        message: 'Pengeluaran berhasil dihapus.',
      });
    }

    if (action === 'create_purchase') {
      const payload = {
        purchase_date: String(body.purchase_date || '').trim(),
        product_id: String(body.product_id ?? '').trim(),
        qty: String(body.qty ?? '').trim(),
        unit_cost: String(body.unit_cost ?? '').trim(),
        supplier: String(body.supplier || '').trim(),
        note: String(body.note || '').trim(),
      };
      const { data, error } = await client.rpc('panel_purchase_create', {
        idempotency_key: idempotencyKey,
        payload,
      });
      if (error) throw error;
      return res.status(201).json({
        ok: true,
        purchase: data,
        message: 'Pembelian berhasil dicatat dan stok sudah ditambahkan.',
      });
    }

    fail(400, 'SYS-00', 'Aksi Keuangan Tidak Dikenal', 'Permintaan keuangan tidak dikenali oleh server.', 'Muat ulang halaman Keuangan lalu coba lagi.');
  }

  fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint keuangan tidak mendukung metode tersebut.', 'Muat ulang halaman Keuangan lalu coba lagi.');
}

const RESOURCE_FALLBACKS = {
  auth: ['Gagal Memproses Akun', 'Periksa koneksi internet lalu coba beberapa saat lagi.'],
  dashboard: ['Gagal Memuat Data Ringkasan', 'Periksa koneksi internet Anda lalu klik Muat Ulang.'],
  employees: ['Gagal Menyinkronkan Data Karyawan', 'Periksa koneksi internet Anda lalu coba lagi.'],
  settings: ['Gagal Menyimpan Pengaturan', 'Pastikan koneksi internet aktif lalu tekan Simpan Pengaturan kembali.'],
  finance: ['Gagal Memuat Data Keuangan', 'Periksa koneksi internet Anda lalu klik Coba Lagi.'],
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const resource = String(req.query?.resource || '').trim().toLowerCase();
  const [fallbackTitle, fallbackAction] =
    RESOURCE_FALLBACKS[resource] || ['Permintaan Panel Merchant Gagal', 'Periksa koneksi internet lalu coba lagi.'];

  try {
    const env = getEnv();
    if (!env.url || !env.anonKey) {
      fail(500, 'SYS-00', 'Konfigurasi Server Belum Siap', 'Environment Supabase untuk Panel Merchant belum lengkap di server.', 'Hubungi admin Nuvora untuk memeriksa environment server.');
    }

    if (resource === 'auth') return await handleAuth(req, res, env);
    if (resource === 'dashboard') return await handleDashboard(req, res, env);
    if (resource === 'employees') return await handleEmployees(req, res, env);
    if (resource === 'settings') return await handleSettings(req, res, env);
    if (resource === 'finance') return await handleFinance(req, res, env);

    fail(404, 'SYS-00', 'Endpoint Tidak Dikenal', 'Alamat API Panel Merchant tidak dikenali.', 'Muat ulang halaman lalu coba lagi.');
  } catch (err) {
    const mapped = mapError(err, fallbackTitle, fallbackAction);
    if (mapped.status >= 500) {
      console.error('[panel-api]', mapped.code, err?.message || err);
    }
    return res.status(mapped.status).json({
      code: mapped.code,
      title: mapped.title,
      message: mapped.message,
      action: mapped.action,
    });
  }
}
