import { createClient } from '@supabase/supabase-js';

const ERROR_MESSAGES = {
  AKSES_SUPER_ADMIN_DITOLAK: 'Akses Super Admin ditolak. Akun tidak terdaftar sebagai admin atau operator Nuvora.',
  AKUN_ADMIN_NONAKTIF: 'Akun admin sedang nonaktif. Minta Super Admin lain mengaktifkan kembali sebelum masuk.',
  AKSES_MODUL_DITOLAK: 'Anda tidak memiliki izin untuk membuka modul ini. Minta Super Admin menambah izin modul Anda.',
  EMAIL_BELUM_TERKONFIGURASI: 'Layanan email belum siap. Pemilik perlu menambahkan SUPABASE_SERVICE_ROLE_KEY di environment server admin.',
  EMAIL_GAGAL_DIKIRIM: 'Email gagal dikirim. Pastikan pengiriman email/SMTP Supabase sudah aktif lalu coba lagi.',
  EMAIL_TIDAK_TERSEDIA: 'Email pengguna tidak ditemukan sehingga tautan reset tidak dapat dikirim.',
  PEMILIK_TIDAK_DITEMUKAN: 'Pemilik usaha tidak ditemukan. Pastikan usaha memiliki akun pemilik aktif.',
  PENGGUNA_AUTH_TIDAK_DITEMUKAN: 'Akun login pengguna tidak ditemukan di Supabase Auth.',
  KONFIGURASI_SERVER_BELUM_SIAP: 'Konfigurasi server admin belum lengkap. Hubungi pemilik untuk memeriksa environment server.',
  KONFIGURASI_EMAIL_BELUM_SIAP: 'Konfigurasi email belum lengkap. Pemilik perlu menambahkan SUPABASE_SERVICE_ROLE_KEY di server admin.',
  ALASAN_WAJIB_DIISI: 'Alasan wajib diisi minimal 5 karakter.',
  ALASAN_MINIMAL_5_KARAKTER: 'Alasan wajib diisi minimal 5 karakter.',
  STATUS_TENANT_TIDAK_VALID: 'Status usaha tidak valid.',
  PAKET_TIDAK_VALID: 'Paket langganan tidak valid.',
  TENANT_TIDAK_DITEMUKAN: 'Usaha tidak ditemukan. Muat ulang daftar lalu coba lagi.',
  PENGGUNA_TIDAK_DITEMUKAN: 'Pengguna tidak ditemukan. Muat ulang daftar lalu coba lagi.',
  STATUS_PENGGUNA_TIDAK_VALID: 'Status pengguna tidak valid.',
  ADMIN_TIDAK_DITEMUKAN: 'Akun admin tidak ditemukan. Muat ulang daftar lalu coba lagi.',
  STATUS_ADMIN_TIDAK_VALID: 'Status admin tidak valid.',
  TIDAK_DAPAT_MENONAKTIFKAN_DIRI: 'Anda tidak dapat menonaktifkan akun sendiri.',
  ROLE_TIDAK_VALID: 'Role admin tidak valid.',
  PERMISSION_TIDAK_VALID: 'Izin akses tidak valid.',
  EMAIL_ADMIN_SUDAH_TERDAFTAR: 'Email tersebut sudah terdaftar sebagai admin atau sudah diundang.',
  NAMA_EMAIL_TIDAK_VALID: 'Nama dan email operator yang valid wajib diisi.',
  LANGGANAN_TIDAK_DITEMUKAN: 'Langganan tidak ditemukan. Muat ulang data lalu coba lagi.',
  NOMINAL_TIDAK_VALID: 'Nominal pembayaran harus lebih dari Rp 0.',
  REFERENSI_WAJIB_DIISI: 'Nomor referensi pembayaran wajib diisi.',
  METODE_TIDAK_VALID: 'Metode pembayaran tidak valid.',
  STATUS_LANGGANAN_TIDAK_VALID: 'Status langganan tidak valid.',
  STATUS_TAGIHAN_TIDAK_VALID: 'Status tagihan tidak valid.',
  PEMBAYARAN_TIDAK_DITEMUKAN: 'Pembayaran tidak ditemukan.',
  STATUS_PEMBAYARAN_TIDAK_VALID: 'Status pembayaran tidak valid.',
  KONFIGURASI_KOMISI_TIDAK_DITEMUKAN: 'Konfigurasi komisi tidak ditemukan.',
  TARIF_KOMISI_TIDAK_VALID: 'Tarif komisi harus antara 0 sampai 100%.',
  KOMISI_BELUM_DISETUJUI: 'Komisi belum dapat diaktifkan sebelum angka resmi disetujui pemilik.',
  LAPORAN_KOMISI_TIDAK_DITEMUKAN: 'Laporan komisi tidak ditemukan.',
  STATUS_LAPORAN_TIDAK_VALID: 'Status laporan komisi tidak valid.',
  PENYESUAIAN_REFUND_TIDAK_VALID: 'Penyesuaian refund tidak boleh negatif.',
  FEATURE_FLAG_TIDAK_DITEMUKAN: 'Feature flag tidak ditemukan.',
  OVERRIDE_TIDAK_VALID: 'Data override tenant tidak valid.',
  INSIDEN_TIDAK_DITEMUKAN: 'Insiden tidak ditemukan.',
  STATUS_INSIDEN_TIDAK_VALID: 'Status insiden tidak valid.',
  PENGUMUMAN_TIDAK_DITEMUKAN: 'Pengumuman tidak ditemukan.',
  JUDUL_ISI_WAJIB_DIISI: 'Judul dan isi pengumuman wajib diisi.',
  TIPE_PENGUMUMAN_TIDAK_VALID: 'Tipe pengumuman tidak valid.',
  TARGET_PENGUMUMAN_TIDAK_VALID: 'Target pengumuman tidak valid.',
  HARGA_TIDAK_VALID: 'Harga paket tidak boleh negatif.',
  BATAS_LOGIN_TIDAK_VALID: 'Batas percobaan login harus 3 sampai 10.',
  DURASI_KUNCI_TIDAK_VALID: 'Durasi kunci harus 5 sampai 120 menit.',
  BATAS_SESI_TIDAK_VALID: 'Batas sesi harus 15 sampai 480 menit.',
  METODE_PEMBAYARAN_TIDAK_VALID: 'Daftar metode pembayaran tidak valid.',
  CATATAN_KOSONG: 'Isi catatan tidak boleh kosong.',
  JENIS_CATATAN_TIDAK_VALID: 'Jenis catatan tidak valid.',
  PILIH_MINIMAL_SATU_USAHA: 'Pilih minimal satu usaha terlebih dahulu.',
  ID_TENANT_TIDAK_VALID: 'ID usaha tidak valid.',
  NOTIFIKASI_TIDAK_DITEMUKAN: 'Notifikasi tidak ditemukan.',
  THREAD_TIDAK_DITEMUKAN: 'Percakapan tidak ditemukan. Muat ulang daftar chat lalu coba lagi.',
  PESAN_KOSONG: 'Tulis balasan atau lampirkan minimal satu file sebelum mengirim.',
  PESAN_TERLALU_PANJANG: 'Balasan terlalu panjang. Batas maksimal 2000 karakter.',
  LAMPIRAN_TERLALU_BANYAK: 'Lampiran terlalu banyak. Maksimal 3 file untuk setiap balasan.',
  LAMPIRAN_TIDAK_VALID: 'Lampiran tidak valid. Gunakan gambar PNG/JPG/WebP atau PDF maksimal 5 MB.',
  RESOURCE_TIDAK_DIKENAL: 'Jenis data yang diminta tidak dikenal.',
  AKSI_TIDAK_DIKENAL: 'Aksi yang diminta tidak dikenal.',
  LOGIN_01: 'Email atau password salah. Periksa lalu coba lagi.',
  'LOGIN-01': 'Email atau password salah. Periksa lalu coba lagi.',
};

function getEnv() {
  return {
    url: process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '',
    anonKey: process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  };
}

function configError(code = 'KONFIGURASI_SERVER_BELUM_SIAP') {
  return Object.assign(new Error(code), { code });
}

function createServiceClient() {
  const { url, serviceKey } = getEnv();
  if (!url || !serviceKey) throw configError('EMAIL_BELUM_TERKONFIGURASI');
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function createAnonClient() {
  const { url, anonKey } = getEnv();
  if (!url || !anonKey) throw configError('KONFIGURASI_SERVER_BELUM_SIAP');
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function getOrigin(req) {
  const forwardedProto = req.headers?.['x-forwarded-proto'];
  const proto = String(Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto || 'https').split(',')[0].trim();
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host || '';
  return host ? `${proto}://${host}` : '';
}

function getWebUrl() {
  return (process.env.WEB_APP_URL || process.env.APP_URL || process.env.VITE_WEB_APP_URL || '').replace(/\/+$/, '');
}

function webResetRedirect() {
  const webUrl = getWebUrl();
  return webUrl ? `${webUrl}/?reset=password` : undefined;
}

function isExistingUserError(error) {
  const text = `${error?.code || ''} ${error?.message || ''}`.toLowerCase();
  return text.includes('email_exists') || text.includes('already') || text.includes('registered');
}

async function sendPasswordReset(email, redirectTo) {
  if (!email) throw configError('EMAIL_TIDAK_TERSEDIA');
  const anon = createAnonClient();
  const options = redirectTo ? { redirectTo } : undefined;
  const { error } = await anon.auth.resetPasswordForEmail(email, options);
  if (error) {
    const wrapped = new Error('EMAIL_GAGAL_DIKIRIM');
    wrapped.code = 'EMAIL_GAGAL_DIKIRIM';
    wrapped.cause = error;
    throw wrapped;
  }
}

async function sendAdminInviteEmail(req, name, email) {
  const service = createServiceClient();
  const origin = getOrigin(req);
  const redirectTo = origin ? `${origin}/reset-password` : undefined;
  const options = { data: { full_name: name } };
  if (redirectTo) options.redirectTo = redirectTo;
  const { error } = await service.auth.admin.inviteUserByEmail(email, options);
  if (!error) return;
  if (!isExistingUserError(error)) {
    const wrapped = new Error('EMAIL_GAGAL_DIKIRIM');
    wrapped.code = 'EMAIL_GAGAL_DIKIRIM';
    wrapped.cause = error;
    throw wrapped;
  }
  await sendPasswordReset(email, redirectTo);
}

async function sendUserResetEmail(userId, redirectTo) {
  const service = createServiceClient();
  const { data, error } = await service.auth.admin.getUserById(userId);
  if (error || !data?.user) throw configError('PENGGUNA_AUTH_TIDAK_DITEMUKAN');
  const email = data.user.email || '';
  if (!email) throw configError('EMAIL_TIDAK_TERSEDIA');
  await sendPasswordReset(email, redirectTo);
}

async function sendOwnerResetEmail(tenantId, redirectTo) {
  const service = createServiceClient();
  const { data: owner, error: ownerError } = await service
    .from('profiles')
    .select('user_id')
    .eq('tenant_id', tenantId)
    .eq('role', 'owner')
    .limit(1)
    .maybeSingle();
  if (ownerError) throw ownerError;
  if (!owner?.user_id) throw configError('PEMILIK_TIDAK_DITEMUKAN');
  await sendUserResetEmail(owner.user_id, redirectTo);
}

function getQuery(req) {
  if (req.query && typeof req.query === 'object') return req.query;
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return Object.fromEntries(url.searchParams.entries());
  } catch {
    return {};
  }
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

function createClientForRequest(token) {
  const { url, anonKey } = getEnv();
  if (!url || !anonKey) {
    throw new Error('KONFIGURASI_SERVER_BELUM_SIAP');
  }
  return createClient(url, anonKey, {
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function errorResponse(res, error) {
  const raw = error?.message || 'SYS-00 — Terjadi gangguan pada server admin.';
  const code = String(error?.code || '');
  const rawLower = raw.toLowerCase();
  const isSessionError = code === 'PGRST301' || code === 'PGRST303'
    || rawLower.includes('jwt') || rawLower.includes('token is expired') || rawLower.includes('invalid claim');
  if (isSessionError) {
    return sendJson(res, 401, {
      code: 'LOGIN-03',
      error: 'LOGIN-03 — Sesi login sudah berakhir. Silakan masuk kembali.',
    });
  }
  const friendly = ERROR_MESSAGES[raw] || ERROR_MESSAGES[code];
  let status = 500;
  if (raw.includes('AKSES_SUPER_ADMIN_DITOLAK') || raw.includes('AKSES_MODUL_DITOLAK') || raw.includes('AKUN_ADMIN_NONAKTIF') || code === '42501') status = 403;
  else if (raw.includes('THREAD_TIDAK_DITEMUKAN')) status = 404;
  else if (raw.includes('SUDAH_TERDAFTAR') || code === '23505') status = 409;
  else if (code === '22023' || code === '23514' || code === '22P02' || code === '23502') status = 400;
  else if (['EMAIL_BELUM_TERKONFIGURASI', 'KONFIGURASI_EMAIL_BELUM_SIAP', 'EMAIL_GAGAL_DIKIRIM'].includes(raw) || raw === 'EMAIL_GAGAL_DIKIRIM') status = 503;
  else if (raw === 'KONFIGURASI_SERVER_BELUM_SIAP') status = 500;
  return sendJson(res, status, {
    code: friendly ? (ERROR_MESSAGES[raw] ? raw : code || raw) : code || 'SYS-00',
    error: friendly || `SYS-00 — ${raw}`,
  });
}

function supportAttachmentPaths(payload) {
  const messages = Array.isArray(payload?.messages) ? payload.messages : [];
  return [...new Set(messages.flatMap((m) => (
    Array.isArray(m?.attachments) ? m.attachments.map((a) => String(a?.storage_path || '')).filter(Boolean) : []
  )))];
}

async function signSupportAttachments(supabase, payload) {
  if (!payload || !Array.isArray(payload.messages)) return payload;
  const paths = supportAttachmentPaths(payload);
  if (!paths.length) return payload;
  const urlByPath = new Map();
  try {
    const { data, error } = await supabase.storage.from('support-attachments').createSignedUrls(paths, 3600);
    if (!error && Array.isArray(data)) {
      for (const item of data) {
        if (item?.path && item?.signedUrl && !item.error) urlByPath.set(item.path, item.signedUrl);
      }
    }
  } catch {
    // Lampiran tetap ditampilkan dengan url null bila storage sedang tidak dapat diakses.
  }
  payload.messages = payload.messages.map((message) => ({
    ...message,
    attachments: Array.isArray(message.attachments)
      ? message.attachments.map((att) => ({ ...att, url: urlByPath.get(att.storage_path) || null }))
      : [],
  }));
  return payload;
}

async function readResource(req, res, supabase, query) {
  const resource = String(query.resource || '');
  if (!resource) return sendJson(res, 400, { code: 'RESOURCE_TIDAK_DIKENAL', error: 'Jenis data yang diminta tidak dikenal.' });

  const params = { ...query };
  delete params.resource;

  if (resource === 'policy') {
    const { data, error } = await supabase.rpc('admin_public_policy');
    if (error) throw error;
    return sendJson(res, 200, data);
  }

  if (resource === 'support') {
    if (params.view === 'thread') {
      const tenantId = String(params.tenant_id || '');
      const userId = String(params.user_id || '');
      if (!tenantId || !userId) {
        return sendJson(res, 400, { code: 'ID_TENANT_TIDAK_VALID', error: 'ID usaha atau pengguna chat tidak valid.' });
      }
      const { data, error } = await supabase.rpc('admin_support_thread', {
        p_tenant_id: tenantId,
        p_user_id: userId,
      });
      if (error) throw error;
      return sendJson(res, 200, await signSupportAttachments(supabase, data));
    }
    const limit = Math.min(200, Math.max(1, Number(params.limit) || 100));
    const { data, error } = await supabase.rpc('admin_support_threads', {
      p_search: String(params.search || ''),
      p_limit: limit,
    });
    if (error) throw error;
    return sendJson(res, 200, data);
  }

  const allowed = ['overview', 'tenants', 'users', 'billing', 'commissions', 'audit', 'system', 'notifications', 'settings', 'reports', 'admins'];
  if (!allowed.includes(resource)) {
    return sendJson(res, 400, { code: 'RESOURCE_TIDAK_DIKENAL', error: 'Jenis data yang diminta tidak dikenal.' });
  }

  if (resource === 'reports' && params.type === 'ppn') {
    return sendJson(res, 400, { code: 'RESOURCE_TIDAK_DIKENAL', error: 'Laporan PPN sudah tidak tersedia.' });
  }

  const { data, error } = await supabase.rpc('admin_console_read', { p_resource: resource, p_params: params });
  if (error) throw error;
  return sendJson(res, 200, data);
}

async function writeResource(req, res, supabase, body) {
  const resource = String(body.resource || '');
  const action = String(body.action || '');
  const data = body.data && typeof body.data === 'object' ? body.data : {};
  if (!resource || !action) {
    return sendJson(res, 400, { code: 'AKSI_TIDAK_DIKENAL', error: 'Aksi yang diminta tidak dikenal.' });
  }

  if (resource === 'auth') {
    if (action === 'login_context') {
      const { data: result, error } = await supabase.rpc('admin_login_context', {
        p_device: data.device || 'Web Browser',
        p_ip: data.ip || '',
        p_location: data.location || '',
      });
      if (error) throw error;
      return sendJson(res, 200, result);
    }
    if (action === 'logout') {
      const { data: result, error } = await supabase.rpc('admin_logout', {
        p_session_id: Number(data.session_id || 0),
        p_expired: Boolean(data.expired),
      });
      if (error) throw error;
      return sendJson(res, 200, result);
    }
    if (action === 'force_logout_others') {
      const { data: result, error } = await supabase.rpc('admin_force_logout_others', {
        p_current_session_id: Number(data.current_session_id || 0),
      });
      if (error) throw error;
      return sendJson(res, 200, result);
    }
  }

  if (resource === 'support' && action === 'reply') {
    const { data: result, error } = await supabase.rpc('admin_support_reply', {
      p_tenant_id: String(data.tenant_id || ''),
      p_user_id: String(data.user_id || ''),
      p_body: String(data.body || ''),
      p_attachments: Array.isArray(data.attachments) ? data.attachments : [],
    });
    if (error) throw error;
    return sendJson(res, 200, result);
  }

  const sendsEmail = (resource === 'admin-ops' && action === 'invite_operator')
    || (resource === 'users' && action === 'reset_access')
    || (resource === 'tenants' && action === 'reset_owner_access');
  if (sendsEmail) createServiceClient();

  const rpcName = resource === 'billing' && action === 'record_payment'
    ? 'admin_console_record_payment'
    : 'admin_console_write';
  const rpcArgs = rpcName === 'admin_console_record_payment'
    ? { p_data: data }
    : { p_resource: resource, p_action: action, p_data: data };
  const { data: result, error } = await supabase.rpc(rpcName, rpcArgs);
  if (error) throw error;

  if (resource === 'users' && action === 'force_logout') {
    return sendJson(res, 200, {
      ...result,
      message: 'Sesi pengguna berhasil diputus. Pengguna harus masuk kembali.',
    });
  }

  if (resource === 'tenants' && action === 'force_logout_sessions') {
    return sendJson(res, 200, {
      ...result,
      message: 'Semua sesi pengguna di usaha ini berhasil diputus. Mereka harus masuk kembali.',
    });
  }

  if (resource === 'admin-ops' && action === 'invite_operator') {
    const email = String(result?.email || data.email || '').trim().toLowerCase();
    const name = String(result?.name || data.name || 'Admin');
    try {
      await sendAdminInviteEmail(req, name, email);
    } catch (emailError) {
      try {
        await supabase.rpc('admin_console_write', {
          p_resource: 'admin-ops',
          p_action: 'update_admin',
          p_data: {
            id: result?.id || data.id,
            status: 'nonaktif',
            actor: data.actor || {},
            reason: 'Email undangan gagal dikirim',
          },
        });
      } catch {
        // Undangan tetap perlu dibatalkan manual bila pencatatan pembatalan gagal.
      }
      throw emailError;
    }
    return sendJson(res, 200, {
      ...result,
      email_sent: true,
      message: `Undangan berhasil dibuat dan email sudah dikirim ke ${email}.`,
    });
  }

  if (resource === 'users' && action === 'reset_access') {
    await sendUserResetEmail(String(data.id || ''), webResetRedirect());
    return sendJson(res, 200, {
      ...result,
      email_sent: true,
      message: 'Email reset password sudah dikirim ke alamat email terdaftar pengguna.',
    });
  }

  if (resource === 'tenants' && action === 'reset_owner_access') {
    await sendOwnerResetEmail(String(data.tenant_id || data.id || ''), webResetRedirect());
    return sendJson(res, 200, {
      ...result,
      email_sent: true,
      message: 'Email reset password sudah dikirim ke pemilik usaha.',
    });
  }

  return sendJson(res, 200, result);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  try {
    const query = getQuery(req);
    const method = String(req.method || 'GET').toUpperCase();

    if (method === 'GET') {
      if (String(query.resource || '') === 'policy') {
        const supabase = createClientForRequest('');
        return await readResource(req, res, supabase, query);
      }
      if (String(query.resource || '') === 'precheck') {
        const token = getBearer(req);
        if (!token) return sendJson(res, 401, { code: 'LOGIN-01', error: 'Sesi login tidak ditemukan. Silakan masuk kembali.' });
        const supabase = createClientForRequest(token);
        const { data, error } = await supabase.rpc('admin_login_precheck');
        if (error) throw error;
        return sendJson(res, 200, data);
      }
      const token = getBearer(req);
      if (!token) return sendJson(res, 401, { code: 'LOGIN-01', error: 'Sesi login tidak ditemukan. Silakan masuk kembali.' });
      const supabase = createClientForRequest(token);
      return await readResource(req, res, supabase, query);
    }

    if (method === 'POST' || method === 'PUT' || method === 'DELETE') {
      const token = getBearer(req);
      if (!token) return sendJson(res, 401, { code: 'LOGIN-01', error: 'Sesi login tidak ditemukan. Silakan masuk kembali.' });
      const supabase = createClientForRequest(token);
      const body = getBody(req);
      return await writeResource(req, res, supabase, body);
    }

    return sendJson(res, 405, { code: 'SYS-00', error: 'Metode permintaan tidak didukung.' });
  } catch (error) {
    return errorResponse(res, error);
  }
}
