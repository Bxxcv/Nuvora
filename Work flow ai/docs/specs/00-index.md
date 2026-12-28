# Nuvora v1: indeks spec (disetujui 27 Des 2026)

> **ARSIP — SALINAN LAMA, BUKAN SPEC AKTIF.** Gunakan [`../../../docs/specs/00-index.md`](../../../docs/specs/00-index.md) dan spec terkait di `../../../docs/specs/` untuk aturan aktif.

Folder ini adalah snapshot lama; klaim dan aturan di bawah belum diselaraskan dengan kode terbaru.

## Paket
| | Free | Pro (Rp399.000/tahun) |
|---|---|---|
| Akun | 1 outlet, 1 pemilik + 5 karyawan aktif | karyawan tanpa batas |
| Produk | 1.000 | tanpa batas |
| Kasir | offline, PIN, simpan pesanan, printer, struk standar + watermark | struk/logo sendiri |
| Diskon | maks 20 produk berdiskon aktif | tanpa batas |
| Uang | tunai, QRIS manual | shift kas, kasbon, pengeluaran, pembelian, HPP, laba |
| Stok | produk jadi | bahan baku, resep, opname |
| Absensi | check-in/out, jadwal, riwayat, filter tanggal | rekap, gaji, slip |
| Laporan | harian | lengkap, CSV, Rapor Tutup Toko |

- Karyawan nonaktif tidak dihitung; mengaktifkan kembali dicek batasnya. (Kode sekarang menghitung semua profil dan membatasi 3: harus diubah.)
- Turun ke Free: pemilik memilih 5 karyawan dan 20 diskon yang tetap aktif. Data tidak dihapus.
- Semua batas ditegakkan di server, bukan hanya UI.

## Urutan bangun
0. Semua test SQL jalan (`supabase/tests/run.sh` sekarang hanya menjalankan `mvp_pwa.test.sql`)
1. 01-offline  2. 02-role-pin  3. Batas paket di atas  4. 03-shift-kas
5. 04-bahan-baku  6. 05-kasbon  7. 06-gaji  8. 07-rapor-pesanan-printer-diskon

Satu nomor selesai dan lulus tes sebelum lanjut.

## Absensi Free dan Pro
Free: check-in/out, jadwal, riwayat, filter tanggal. Pro: rekap hadir/telat dan gaji.

## Ditunda (v1.1, jangan dibuat)
Meja, pesanan dapur, multi-outlet, resep di dalam resep, varian/topping, kedaluwarsa, kasbon karyawan otomatis, bantuan AI (OpenRouter). Bantuan v1 = halaman panduan + tombol WhatsApp.

## Selesai berarti
Daftar tes di spec lulus dengan output perintah sebagai bukti; yang butuh perangkat fisik ditulis `BELUM_DIVERIFIKASI`; migration baru, yang lama tidak diedit; setiap error menyebut apa yang gagal, sebabnya, tombol, kode.
