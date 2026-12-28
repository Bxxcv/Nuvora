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
