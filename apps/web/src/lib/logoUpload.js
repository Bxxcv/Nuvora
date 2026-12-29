// Validasi logo struk usaha sebelum diunggah ke storage receipt-logos.
// Diekspor sebagai .js murni agar dapat diuji langsung dengan node tanpa bundler.

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
export const LOGO_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function validateLogoFile(file) {
  const type = String(file?.type || '').toLowerCase();
  const size = Number(file?.size);
  if (!LOGO_MIME_TYPES.includes(type)) {
    return {
      ok: false,
      code: 'SYS-00',
      message: 'Logo harus berupa gambar PNG, JPG, atau WebP. Pilih file lain lalu unggah kembali.',
    };
  }
  if (!Number.isFinite(size) || size <= 0) {
    return {
      ok: false,
      code: 'SYS-00',
      message: 'File logo kosong atau tidak bisa dibaca. Pilih file gambar lain lalu unggah kembali.',
    };
  }
  if (size > MAX_LOGO_BYTES) {
    return {
      ok: false,
      code: 'SYS-00',
      message: 'Ukuran logo maksimal 2 MB. Pilih gambar yang lebih kecil lalu unggah kembali.',
    };
  }
  return { ok: true, code: '', message: '' };
}
