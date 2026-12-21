import { createClient } from '@supabase/supabase-js';

class AbsensiError extends Error {
  constructor(status, code, title, message, action) {
    super(message);
    this.status = status;
    this.code = code;
    this.title = title;
    this.action = action;
  }
}

function fail(status, code, title, message, action) {
  throw new AbsensiError(status, code, title, message, action);
}

function getEnv() {
  return {
    url:
      process.env.SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      '',
    anonKey:
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      '',
  };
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

function getBearer(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  const match = String(header).match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : '';
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    String(value || '').trim(),
  );
}

function requireUuid(value, label = 'ID Jadwal') {
  const id = String(value || '').trim();
  if (!isUuid(id)) {
    fail(
      400,
      'VAL-01',
      `${label} Tidak Valid`,
      `${label} yang dikirim tidak sesuai format identitas Nuvora.`,
      'Muat ulang halaman lalu pilih data kembali.'
    );
  }
  return id;
}

function isValidDate(value) {
  const text = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

function normalizeTime(value, label = 'Jam') {
  const text = String(value || '').trim();
  const match = text.match(/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
  if (!match) {
    fail(
      400,
      'VAL-01',
      `${label} Tidak Valid`,
      `${label} harus memakai format 24 jam HH:MM.`,
      `Perbaiki isian ${label.toLowerCase()} lalu simpan kembali.`
    );
  }
  return `${match[1]}:${match[2]}:${match[3] || '00'}`;
}

function optionalDate(value, label) {
  if (value === undefined || value === null || value === '') return null;
  const text = String(value).trim();
  if (!isValidDate(text)) {
    fail(
      400,
      'VAL-01',
      `${label} Tidak Valid`,
      `${label} harus berupa tanggal yang valid.`,
      'Pilih ulang tanggal lalu coba lagi.'
    );
  }
  return text;
}

function isRateLimitError(error) {
  const text = `${error?.code || ''} ${error?.message || ''}`.toLowerCase();
  return text.includes('rate limit') || text.includes('too many') || error?.status === 429;
}

function accessError(raw, lower) {
  if (raw.includes('LOGIN_REQUIRED')) {
    return new AbsensiError(401, 'LOGIN-01', 'Sesi Masuk Tidak Ditemukan', 'Sesi login tidak ditemukan atau sudah berakhir.', 'Silakan masuk kembali ke aplikasi Absensi Nuvora.');
  }
  if (raw.includes('AKUN_NONAKTIF')) {
    return new AbsensiError(403, 'LOGIN-03', 'Akun Karyawan Dinonaktifkan', 'Akun ini sudah dinonaktifkan oleh Pemilik usaha dan tidak dapat mengakses Nuvora.', 'Hubungi Pemilik usaha untuk mengaktifkan kembali akun Anda.');
  }
  if (raw.includes('SESI_DIPUTUS')) {
    return new AbsensiError(403, 'LOGIN-03', 'Sesi Ditutup', 'Sesi Anda ditutup karena login di perangkat lain atau akun dinonaktifkan.', 'Silakan masuk kembali menggunakan akun Anda.');
  }
  if (raw.includes('AKUN_DISUSPEND') || raw.includes('AKUN_DIBANNED')) {
    return new AbsensiError(403, 'LOGIN-03', 'Akun Tidak Dapat Digunakan', 'Akun Anda sedang dibatasi oleh admin Nuvora.', 'Hubungi admin Nuvora untuk informasi lebih lanjut.');
  }
  if (raw.includes('TENANT_DISUSPEND') || raw.includes('TENANT_EXPIRED')) {
    return new AbsensiError(403, 'LOGIN-03', 'Akses Usaha Sedang Dibatasi', 'Usaha Anda sedang disuspend atau masa aktifnya sudah berakhir.', 'Hubungi admin Nuvora untuk informasi lebih lanjut.');
  }
  if (raw.includes('MAINTENANCE')) {
    return new AbsensiError(503, 'LOGIN-03', 'Nuvora Sedang Dalam Pemeliharaan', 'Layanan Nuvora sedang dalam pemeliharaan sementara.', 'Coba lagi beberapa saat lagi.');
  }
  if (raw.includes('PROFIL_TIDAK_DITEMUKAN')) {
    return new AbsensiError(403, 'LOGIN-03', 'Akun Belum Terhubung ke Usaha', 'Akun ini belum terdaftar sebagai Pemilik atau Karyawan usaha mana pun.', 'Daftarkan usaha melalui Panel Merchant atau hubungi Pemilik usaha.');
  }
  if (raw.includes('AKSES_KHUSUS_SUPERVISOR')) {
    return new AbsensiError(403, 'LOGIN-03', 'Akses Ditolak — Khusus Supervisor Absensi', 'Hanya Pemilik atau karyawan dengan izin Supervisor Absensi yang dapat mengelola jadwal dan rekap seluruh tim.', 'Minta Pemilik usaha mengaktifkan izin Supervisor Absensi bila diperlukan.');
  }
  if (raw.includes('AKSES_DITOLAK')) {
    return new AbsensiError(403, 'LOGIN-03', 'Akses Ditolak', 'Akun Anda tidak memiliki izin untuk melihat data absensi tersebut.', 'Kembali ke jadwal atau rekap milik Anda sendiri.');
  }
  if (isRateLimitError(new Error(raw)) || lower.includes('rate limit')) {
    return new AbsensiError(429, 'LOGIN-02', 'Terlalu Banyak Permintaan', 'Permintaan ke layanan akun terlalu sering dalam waktu singkat.', 'Tunggu beberapa menit lalu coba lagi.');
  }
  return null;
}

function mapError(err, fallbackTitle, fallbackAction) {
  if (err instanceof AbsensiError) return err;
  const raw = String(err?.message || err || '');
  const lower = raw.toLowerCase();

  const access = accessError(raw, lower);
  if (access) return access;

  if (raw.includes('KARYAWAN_TIDAK_DITEMUKAN')) {
    return new AbsensiError(404, 'VAL-01', 'Karyawan Tidak Ditemukan', 'Karyawan tidak ditemukan atau bukan bagian dari usaha Anda.', 'Muat ulang daftar karyawan lalu pilih kembali.');
  }
  if (raw.includes('KARYAWAN_NONAKTIF')) {
    return new AbsensiError(409, 'VAL-01', 'Karyawan Sedang Nonaktif', 'Jadwal tidak dapat dibuat untuk karyawan yang sedang dinonaktifkan.', 'Aktifkan kembali karyawan di Panel Merchant atau pilih karyawan lain.');
  }
  if (raw.includes('KARYAWAN_JADWAL_TIDAK_DAPAT_DIUBAH')) {
    return new AbsensiError(400, 'VAL-01', 'Karyawan Jadwal Tidak Dapat Diubah', 'Karyawan pada jadwal yang sudah dibuat tidak dapat diganti.', 'Batalkan jadwal lama lalu buat jadwal baru untuk karyawan yang dimaksud.');
  }
  if (raw.includes('JADWAL_DUPLIKAT')) {
    return new AbsensiError(409, 'VAL-01', 'Jadwal Duplikat', 'Jadwal dengan karyawan, tanggal, dan jam yang sama sudah ada.', 'Ubah jam atau tanggal jadwal, atau edit jadwal yang sudah ada.');
  }
  if (raw.includes('JADWAL_DIBATALKAN')) {
    return new AbsensiError(409, 'VAL-01', 'Jadwal Sudah Dibatalkan', 'Jadwal ini sudah dibatalkan sehingga tidak dapat diubah atau dipakai check-in.', 'Buat jadwal baru bila karyawan tetap perlu masuk pada waktu tersebut.');
  }
  if (raw.includes('JADWAL_TIDAK_DITEMUKAN')) {
    return new AbsensiError(404, 'VAL-01', 'Jadwal Tidak Ditemukan', 'Jadwal tidak ditemukan atau bukan milik akun Anda.', 'Muat ulang daftar jadwal lalu pilih kembali.');
  }
  if (raw.includes('SUDAH_CHECK_IN')) {
    return new AbsensiError(409, 'VAL-01', 'Sudah Check-in', 'Jadwal ini sudah tercatat check-in sebelumnya. Check-in kedua untuk jadwal yang sama ditolak.', 'Lihat status jadwal; bila sudah selesai kerja, gunakan tombol Check-out.');
  }
  if (raw.includes('SUDAH_CHECK_OUT')) {
    return new AbsensiError(409, 'VAL-01', 'Sudah Check-out', 'Jadwal ini sudah tercatat check-out sebelumnya. Check-out kedua untuk jadwal yang sama ditolak.', 'Tidak perlu melakukan apa-apa; hubungi Supervisor Absensi bila ada kekeliruan.');
  }
  if (raw.includes('BELUM_CHECK_IN')) {
    return new AbsensiError(409, 'VAL-01', 'Belum Check-in', 'Check-out membutuhkan check-in terlebih dahulu pada jadwal yang sama.', 'Lakukan Check-in terlebih dahulu lalu ulangi Check-out.');
  }
  if (raw.includes('WAKTU_TIDAK_VALID')) {
    return new AbsensiError(400, 'VAL-01', 'Jam Selesai Tidak Valid', 'Jam selesai harus lebih lambat daripada jam mulai shift.', 'Perbaiki jam mulai atau jam selesai lalu simpan kembali.');
  }
  if (raw.includes('TANGGAL_TIDAK_VALID')) {
    return new AbsensiError(400, 'VAL-01', 'Tanggal Tidak Valid', 'Tanggal yang dikirim tidak valid atau urutannya terbalik.', 'Pilih ulang tanggal lalu coba lagi.');
  }
  if (raw.includes('RENTANG_TANGGAL_TERLALU_JAUH')) {
    return new AbsensiError(400, 'VAL-01', 'Rentang Tanggal Terlalu Jauh', 'Rentang tanggal yang diminta melebihi batas satu kali muat layar Nuvora.', 'Persempit rentang tanggal lalu coba lagi.');
  }
  if (raw.includes('CATATAN_TIDAK_VALID')) {
    return new AbsensiError(400, 'VAL-01', 'Catatan Terlalu Panjang', 'Catatan jadwal maksimal 500 karakter.', 'Persingkat catatan jadwal lalu simpan kembali.');
  }
  if (raw.includes('DATA_TIDAK_VALID') || err?.code === '22P02' || err?.code === '22007' || err?.code === '22008') {
    return new AbsensiError(400, 'VAL-01', 'Data Tidak Valid', 'Data yang dikirim tidak lengkap atau formatnya tidak sesuai.', 'Periksa kembali isian formulir lalu coba lagi.');
  }

  return new AbsensiError(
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
    fail(401, 'LOGIN-01', 'Sesi Masuk Tidak Ditemukan', 'Token autentikasi tidak tersedia atau telah kedaluwarsa.', 'Silakan masuk kembali menggunakan akun Anda.');
  }
  const anon = createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await anon.auth.getUser(token);
  if (error || !data?.user) {
    fail(401, 'LOGIN-01', 'Sesi Tidak Valid', 'Kami tidak dapat memverifikasi sesi login Anda saat ini.', 'Muat ulang aplikasi atau masuk kembali menggunakan email dan kata sandi.');
  }
  return token;
}

async function callRpc(req, env, functionName, params) {
  const token = await requireAuthUser(req, env);
  const client = createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await client.rpc(functionName, params);
  if (error) throw error;
  return data;
}

async function handleProfil(req, res, env) {
  if (req.method !== 'GET') {
    fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint profil hanya menerima GET.', 'Muat ulang aplikasi lalu coba lagi.');
  }
  const profile = await callRpc(req, env, 'absensi_profil', {});
  return res.status(200).json({ profile });
}

async function handleKaryawan(req, res, env) {
  if (req.method !== 'GET') {
    fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint karyawan hanya menerima GET.', 'Muat ulang halaman jadwal lalu coba lagi.');
  }
  const employees = await callRpc(req, env, 'absensi_karyawan_list', {});
  return res.status(200).json({ employees: employees || [] });
}

async function handleJadwal(req, res, env) {
  if (req.method === 'GET') {
    const pFrom = optionalDate(req.query?.from, 'Tanggal Mulai');
    const pTo = optionalDate(req.query?.to, 'Tanggal Selesai');
    const employeeRaw = req.query?.employee_id;
    const pEmployeeId =
      employeeRaw === undefined || employeeRaw === null || employeeRaw === ''
        ? null
        : requireUuid(employeeRaw, 'ID Karyawan');
    const data = await callRpc(req, env, 'absensi_jadwal_list', {
      p_from: pFrom,
      p_to: pTo,
      p_employee_id: pEmployeeId,
    });
    return res.status(200).json(data);
  }

  if (req.method === 'POST') {
    const body = getBody(req);
    const scheduleId =
      body.id === undefined || body.id === null || body.id === ''
        ? null
        : requireUuid(body.id, 'ID Jadwal');
    const employeeId = requireUuid(body.employee_id, 'ID Karyawan');
    const workDate = optionalDate(body.work_date, 'Tanggal Jadwal');
    if (!workDate) {
      fail(400, 'VAL-01', 'Tanggal Jadwal Wajib Diisi', 'Tanggal jadwal belum dipilih.', 'Pilih tanggal jadwal lalu simpan kembali.');
    }
    const startTime = normalizeTime(body.start_time, 'Jam Mulai');
    const endTime = normalizeTime(body.end_time, 'Jam Selesai');
    const notes = String(body.notes || '').trim();
    if (notes.length > 500) {
      fail(400, 'VAL-01', 'Catatan Terlalu Panjang', 'Catatan jadwal maksimal 500 karakter.', 'Persingkat catatan jadwal lalu simpan kembali.');
    }

    const schedule = await callRpc(req, env, 'absensi_jadwal_simpan', {
      p_employee_id: employeeId,
      p_work_date: workDate,
      p_start_time: startTime,
      p_end_time: endTime,
      p_notes: notes,
      p_schedule_id: scheduleId,
    });
    return res.status(scheduleId ? 200 : 201).json({
      ok: true,
      schedule,
      message: scheduleId
        ? 'Jadwal shift berhasil diperbarui dan versi lama tetap tersimpan di riwayat.'
        : 'Jadwal shift berhasil dibuat.',
    });
  }

  if (req.method === 'PUT') {
    const body = getBody(req);
    const id = requireUuid(body.id || req.query?.id, 'ID Jadwal');
    if (body.action && body.action !== 'batal') {
      fail(400, 'SYS-00', 'Aksi Jadwal Tidak Dikenal', 'Aksi yang diminta tidak didukung oleh endpoint jadwal.', 'Muat ulang halaman jadwal lalu coba lagi.');
    }
    const schedule = await callRpc(req, env, 'absensi_jadwal_batal', {
      p_schedule_id: id,
    });
    return res.status(200).json({
      ok: true,
      schedule,
      message: 'Jadwal shift berhasil dibatalkan; riwayat jadwal tetap tersimpan.',
    });
  }

  fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint jadwal tidak mendukung metode tersebut.', 'Muat ulang halaman jadwal lalu coba lagi.');
}

async function handleRiwayat(req, res, env) {
  if (req.method !== 'GET') {
    fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint riwayat hanya menerima GET.', 'Muat ulang halaman jadwal lalu coba lagi.');
  }
  const scheduleId = requireUuid(req.query?.schedule_id, 'ID Jadwal');
  const data = await callRpc(req, env, 'absensi_jadwal_riwayat', {
    p_schedule_id: scheduleId,
  });
  return res.status(200).json(data);
}

async function handleCheck(req, res, env, type) {
  if (req.method !== 'POST') {
    fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint absensi hanya menerima POST.', 'Buka kembali jadwal Anda lalu tekan tombol absensi.');
  }
  const body = getBody(req);
  const scheduleId = requireUuid(body.schedule_id || req.query?.schedule_id, 'ID Jadwal');
  const schedule = await callRpc(
    req,
    env,
    type === 'checkin' ? 'absensi_check_in' : 'absensi_check_out',
    { p_schedule_id: scheduleId }
  );
  return res.status(200).json({
    ok: true,
    schedule,
    message:
      type === 'checkin'
        ? 'Check-in berhasil dicatat. Selamat bekerja!'
        : 'Check-out berhasil dicatat. Terima kasih atas kerja hari ini!',
  });
}

async function handleRekap(req, res, env) {
  if (req.method !== 'GET') {
    fail(405, 'SYS-00', 'Metode Tidak Didukung', 'Endpoint rekap hanya menerima GET.', 'Muat ulang halaman rekap lalu coba lagi.');
  }
  const pFrom = optionalDate(req.query?.from, 'Tanggal Mulai');
  const pTo = optionalDate(req.query?.to, 'Tanggal Selesai');
  const employeeRaw = req.query?.employee_id;
  const pEmployeeId =
    employeeRaw === undefined || employeeRaw === null || employeeRaw === ''
      ? null
      : requireUuid(employeeRaw, 'ID Karyawan');
  const data = await callRpc(req, env, 'absensi_rekap', {
    p_from: pFrom,
    p_to: pTo,
    p_employee_id: pEmployeeId,
  });
  return res.status(200).json(data);
}

const RESOURCE_FALLBACKS = {
  profil: ['Gagal Memuat Profil', 'Periksa koneksi internet lalu coba lagi.'],
  karyawan: ['Gagal Memuat Daftar Karyawan', 'Periksa koneksi internet lalu muat ulang halaman.'],
  jadwal: ['Gagal Memproses Jadwal', 'Periksa koneksi internet lalu coba lagi.'],
  riwayat: ['Gagal Memuat Riwayat Jadwal', 'Periksa koneksi internet lalu coba lagi.'],
  checkin: ['Check-in Gagal Diproses', 'Pastikan koneksi internet aktif lalu coba lagi.'],
  checkout: ['Check-out Gagal Diproses', 'Pastikan koneksi internet aktif lalu coba lagi.'],
  rekap: ['Gagal Memuat Rekap Kehadiran', 'Periksa koneksi internet lalu muat ulang halaman.'],
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const resource = String(req.query?.resource || '').trim().toLowerCase();
  const [fallbackTitle, fallbackAction] = RESOURCE_FALLBACKS[resource] || [
    'Permintaan Absensi Gagal',
    'Periksa koneksi internet lalu coba lagi.',
  ];

  try {
    const env = getEnv();
    if (!env.url || !env.anonKey) {
      fail(500, 'SYS-00', 'Konfigurasi Server Belum Siap', 'Environment Supabase untuk Absensi belum lengkap di server.', 'Hubungi admin Nuvora untuk memeriksa environment server.');
    }

    if (resource === 'profil') return await handleProfil(req, res, env);
    if (resource === 'karyawan') return await handleKaryawan(req, res, env);
    if (resource === 'jadwal') return await handleJadwal(req, res, env);
    if (resource === 'riwayat') return await handleRiwayat(req, res, env);
    if (resource === 'checkin') return await handleCheck(req, res, env, 'checkin');
    if (resource === 'checkout') return await handleCheck(req, res, env, 'checkout');
    if (resource === 'rekap') return await handleRekap(req, res, env);

    fail(404, 'SYS-00', 'Endpoint Tidak Dikenal', 'Alamat API Absensi tidak dikenali.', 'Muat ulang aplikasi lalu coba lagi.');
  } catch (err) {
    const mapped = mapError(err, fallbackTitle, fallbackAction);
    if (mapped.status >= 500) {
      console.error('[absensi-api]', mapped.code, err?.message || err);
    }
    return res.status(mapped.status).json({
      code: mapped.code,
      title: mapped.title,
      message: mapped.message,
      action: mapped.action,
    });
  }
}
