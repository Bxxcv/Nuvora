const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+0-9 ()-]{8,20}$/;
const REQUEST_TYPES = ["signup", "question", "privacy"];
const PLANS = ["", "Gratis", "Pro"];

const RPC_ERRORS = {
  invalid_name:
    "Nama belum valid. Isi 2–80 karakter lalu coba lagi. (SYS-00)",
  invalid_email:
    "Email belum valid. Periksa penulisan alamat email lalu coba lagi. (SYS-00)",
  invalid_business_name:
    "Nama bisnis belum valid. Isi 2–120 karakter lalu coba lagi. (SYS-00)",
  invalid_phone:
    "Nomor WhatsApp belum valid. Gunakan 8–20 karakter angka, spasi, atau tanda +, lalu coba lagi. (SYS-00)",
  invalid_business_type:
    "Jenis bisnis belum dipilih. Pilih salah satu jenis bisnis lalu coba lagi. (SYS-00)",
  invalid_plan:
    "Pilihan paket tidak dikenal. Pilih Gratis, Pro, atau biarkan kosong. (SYS-00)",
  invalid_message:
    "Pesan belum lengkap. Tulis pertanyaan atau kebutuhan Anda maksimal 1500 karakter. (SYS-00)",
  invalid_request_type:
    "Jenis permintaan tidak dikenal. Tutup formulir lalu buka kembali. (SYS-00)",
};

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function getEnv() {
  return {
    url:
      process.env.SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      "",
    anonKey:
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "",
  };
}

function send(res, status, payload, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      throw new ApiError(
        400,
        "Format permintaan tidak valid. Tutup formulir lalu buka kembali. (SYNC-03)",
      );
    }
  }
  if (typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  throw new ApiError(
    400,
    "Format permintaan tidak valid. Tutup formulir lalu buka kembali. (SYNC-03)",
  );
}

function first(value) {
  return Array.isArray(value) ? value[0] : value;
}

function getQuery(req) {
  if (req.query && typeof req.query === "object") {
    return {
      id: first(req.query.id),
      access_key: first(req.query.access_key),
    };
  }
  try {
    const url = new URL(req.url || "/", "http://localhost");
    return {
      id: url.searchParams.get("id") || undefined,
      access_key: url.searchParams.get("access_key") || undefined,
    };
  } catch {
    return {};
  }
}

function requireKey(id, accessKey) {
  if (!UUID_RE.test(String(id || "")) || !UUID_RE.test(String(accessKey || ""))) {
    throw new ApiError(
      400,
      "Kunci akses permintaan tidak valid. Tutup formulir lalu kirim ulang. (SYNC-03)",
    );
  }
  return { id: String(id), accessKey: String(accessKey) };
}

function validateLead(input) {
  const name = String(input.name ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const businessName = String(input.business_name ?? "").trim();
  const phone = String(input.phone ?? "").trim();
  const businessType = String(input.business_type ?? "").trim();
  const plan = String(input.plan ?? "").trim();
  const message = String(input.message ?? "").trim();
  const requestType = String(input.request_type ?? "signup").trim() || "signup";

  if (name.length < 2 || name.length > 80) {
    throw new ApiError(400, RPC_ERRORS.invalid_name);
  }
  if (email.length > 150 || !EMAIL_RE.test(email)) {
    throw new ApiError(400, RPC_ERRORS.invalid_email);
  }
  if (businessName.length < 2 || businessName.length > 120) {
    throw new ApiError(400, RPC_ERRORS.invalid_business_name);
  }
  if (phone && !PHONE_RE.test(phone)) {
    throw new ApiError(400, RPC_ERRORS.invalid_phone);
  }
  if (businessType.length < 1 || businessType.length > 60) {
    throw new ApiError(400, RPC_ERRORS.invalid_business_type);
  }
  if (!PLANS.includes(plan)) {
    throw new ApiError(400, RPC_ERRORS.invalid_plan);
  }
  if (message.length > 1500) {
    throw new ApiError(400, RPC_ERRORS.invalid_message);
  }
  if (!REQUEST_TYPES.includes(requestType)) {
    throw new ApiError(400, RPC_ERRORS.invalid_request_type);
  }
  if (requestType !== "signup" && !message) {
    throw new ApiError(400, RPC_ERRORS.invalid_message);
  }

  return {
    p_name: name,
    p_email: email,
    p_business_name: businessName,
    p_phone: phone,
    p_business_type: businessType,
    p_plan: plan,
    p_message: message,
    p_request_type: requestType,
  };
}

async function callRpc(name, args) {
  const env = getEnv();
  if (!env.url || !env.anonKey) {
    throw new ApiError(
      503,
      "Layanan formulir belum siap karena konfigurasi server belum lengkap. Hubungi pemilik untuk melengkapi env Supabase landing. (SYS-00)",
    );
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  let response;
  let text;
  try {
    response = await fetch(
      `${env.url.replace(/\/+$/, "")}/rest/v1/rpc/${name}`,
      {
        method: "POST",
        headers: {
          apikey: env.anonKey,
          Authorization: `Bearer ${env.anonKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(args),
        signal: controller.signal,
      },
    );
    text = await response.text();
  } catch {
    throw new ApiError(
      502,
      "Server sedang tidak dapat dihubungi. Permintaan belum tersimpan; periksa koneksi lalu coba lagi beberapa saat. (SYNC-01)",
    );
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(
        502,
        "Respons server tidak valid. Permintaan belum diproses; coba lagi beberapa saat. (SYNC-03)",
      );
    }
  }
  if (!response.ok) {
    const message = String(data?.message || "");
    const mapped = Object.keys(RPC_ERRORS).find((key) =>
      message.includes(key),
    );
    if (mapped) throw new ApiError(400, RPC_ERRORS[mapped]);
    throw new ApiError(
      502,
      "Permintaan belum diproses karena server bermasalah. Coba lagi beberapa saat. (SYNC-03)",
    );
  }
  return data;
}

export default async function handler(req, res) {
  const method = String(req.method || "GET").toUpperCase();
  try {
    if (method === "POST") {
      const payload = validateLead(parseBody(req));
      const data = await callRpc("landing_lead_create", payload);
      if (!data?.id) {
        throw new ApiError(
          502,
          "Permintaan belum tersimpan karena respons server tidak lengkap. Coba lagi beberapa saat. (SYNC-03)",
        );
      }
      return send(res, 201, data);
    }

    if (method === "GET") {
      const query = getQuery(req);
      const { id, accessKey } = requireKey(query.id, query.access_key);
      const data = await callRpc("landing_lead_get", {
        p_id: id,
        p_access_key: accessKey,
      });
      if (!data) {
        throw new ApiError(
          404,
          "Data permintaan tidak ditemukan. Kunci akses mungkin sudah tidak berlaku; tutup dialog lalu kirim ulang formulir. (SYNC-03)",
        );
      }
      return send(res, 200, data);
    }

    if (method === "PUT") {
      const body = parseBody(req);
      const { id, accessKey } = requireKey(body.id, body.access_key);
      const payload = validateLead(body);
      const data = await callRpc("landing_lead_update", {
        p_id: id,
        p_access_key: accessKey,
        ...payload,
      });
      if (!data) {
        throw new ApiError(
          404,
          "Data permintaan tidak ditemukan. Kunci akses mungkin sudah tidak berlaku; tutup dialog lalu kirim ulang formulir. (SYNC-03)",
        );
      }
      return send(res, 200, data);
    }

    if (method === "DELETE") {
      const body = parseBody(req);
      const { id, accessKey } = requireKey(body.id, body.access_key);
      const deleted = await callRpc("landing_lead_delete", {
        p_id: id,
        p_access_key: accessKey,
      });
      if (deleted !== true) {
        throw new ApiError(
          404,
          "Data permintaan tidak ditemukan. Kunci akses mungkin sudah tidak berlaku; tutup dialog lalu kirim ulang formulir. (SYNC-03)",
        );
      }
      return send(res, 200, { deleted: true });
    }

    return send(
      res,
      405,
      { error: "Metode permintaan tidak didukung. Gunakan formulir di halaman landing. (SYNC-03)" },
      { Allow: "GET, POST, PUT, DELETE" },
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return send(res, error.status, { error: error.message });
    }
    return send(res, 500, {
      error:
        "Permintaan belum berhasil karena kendala tak terduga. Coba lagi beberapa saat; jika masih gagal, hubungi tim Nuvora. (SYS-00)",
    });
  }
}
