export async function api<T>(url: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers: { "Content-Type": "application/json", ...options?.headers },
    });
  } catch {
    throw new Error(
      "Permintaan belum terkirim karena koneksi ke server gagal. Periksa internet Anda, lalu coba lagi. (SYNC-01)",
    );
  }
  const text = await response.text();
  let result;
  try {
    result = JSON.parse(text);
  } catch {
    throw new Error(
      "Respons server tidak valid. Permintaan belum diproses; silakan coba lagi beberapa saat. (SYNC-03)",
    );
  }
  if (!response.ok)
    throw new Error(
      result.error ||
        "Permintaan belum berhasil karena server bermasalah. Coba lagi beberapa saat. (SYNC-03)",
    );
  return result as T;
}
export const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
