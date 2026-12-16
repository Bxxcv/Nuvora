export function validateTransaction(name, amountText) {
  const cleanName = String(name ?? "").trim();
  if (!cleanName) {
    return {
      ok: false,
      code: "POC-01",
      message: "Nama transaksi wajib diisi. Isi nama lalu coba lagi.",
    };
  }
  if (cleanName.length > 120) {
    return {
      ok: false,
      code: "POC-01",
      message: "Nama transaksi maksimal 120 karakter. Pendekkan nama lalu coba lagi.",
    };
  }

  const raw = String(amountText ?? "").trim();
  if (!/^\d+$/.test(raw)) {
    return {
      ok: false,
      code: "POC-01",
      message: "Nominal harus angka bulat tanpa titik/koma. Contoh: 15000.",
    };
  }

  const amount = Number(raw);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return {
      ok: false,
      code: "POC-01",
      message: "Nominal harus lebih dari 0. Perbaiki nominal lalu coba lagi.",
    };
  }
  if (amount > 1_000_000_000) {
    return {
      ok: false,
      code: "POC-01",
      message: "Nominal terlalu besar. Isi nilai yang wajar lalu coba lagi.",
    };
  }

  return { ok: true, name: cleanName, amount };
}

export function validateSyncConfig(url, timeoutText) {
  const cleanUrl = String(url ?? "").trim();
  const match = cleanUrl.match(/^http:\/\/(127\.0\.0\.1|localhost)(?::(\d+))?(?:\/.*)?$/i);
  if (!match) {
    return {
      ok: false,
      code: "SYNC-04",
      message:
        "URL mock API harus http://127.0.0.1:<port> atau http://localhost:<port>. Perbaiki URL lalu coba lagi.",
    };
  }
  if (match[2] !== undefined) {
    const port = Number(match[2]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return {
        ok: false,
        code: "SYNC-04",
        message: "Port mock API harus 1 sampai 65535. Perbaiki URL lalu coba lagi.",
      };
    }
  }

  const rawTimeout = String(timeoutText ?? "").trim();
  if (!/^\d+$/.test(rawTimeout)) {
    return {
      ok: false,
      code: "SYNC-04",
      message: "Timeout harus angka bulat milidetik, misalnya 1000. Perbaiki lalu coba lagi.",
    };
  }
  const timeout = Number(rawTimeout);
  if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 30_000) {
    return {
      ok: false,
      code: "SYNC-04",
      message: "Timeout harus 1 sampai 30000 milidetik. Perbaiki lalu coba lagi.",
    };
  }

  return { ok: true, url: cleanUrl, timeout };
}
