# POS QA Checklist (apps/web)

Status per item saat dites: `[ ]` belum · `[x]` PASS · `[!]` FAIL · `[~]` BLOCKED
Akun uji: demo@gmail.com (Pemilik). Akun Karyawan: perlu dibuat di panel.

## 1. Login & sesi
- [ ] Login email + sandi benar -> masuk Ringkasan.
- [ ] Sandi salah -> LOGIN-01 dengan tombol langkah berikut.
- [ ] 5 kali salah -> LOGIN-02 terkunci 5 menit.
- [ ] Login di perangkat/tab kedua -> sesi lama menerima LOGIN-03.
- [ ] Lupa sandi / reset -> tautan/email.
- [ ] Keluar akun -> kembali ke login, sesi hilang.
- [ ] Pasang ulang / buka ulang -> tetap login tanpa terkunci.

## 2. Ringkasan
- [ ] KPI Penjualan Hari Ini, Jumlah Transaksi, Rata-rata, Omzet 14 Hari cocok dengan data Transaksi.
- [ ] Grafik tren 14 hari tampil.
- [ ] Produk Terlaris sesuai penjualan hari ini.
- [ ] Barang Hampir Habis (stok ≤ 10) tampil dan "Kelola Stok" berfungsi.
- [ ] Transaksi terbaru + "Lihat Struk".
- [ ] Tombol "Lihat Transaksi" dan "Buka Halaman Kasir" berfungsi.

## 3. Kasir
- [ ] Cari produk (nama/kategori/SKU) dan filter kategori.
- [ ] Klik produk -> masuk keranjang; klik lagi -> qty bertambah.
- [ ] Ubah qty +/- dan hapus item; tombol + berhenti di batas stok.
- [ ] Produk stok habis tidak bisa ditambahkan.
- [ ] Diskon preset 0/5/10% dan kustom; total dihitung ulang benar.
- [ ] PPN dari Pengaturan ikut dihitung.
- [ ] Tunai: uang pas, kembalian, uang kurang ditolak.
- [ ] Bayar tunai -> struk + "Transaksi baru"; transaksi muncul di Transaksi.
- [ ] QRIS manual: transaksi "Menunggu Verifikasi", stok TIDAK berkurang.
- [ ] Verifikasi QRIS di Transaksi -> lunas, stok berkurang satu kali.
- [ ] Klik Bayar dua kali cepat -> tidak ada transaksi ganda (idempotent).
- [ ] Keranjang kosong -> tombol Bayar menolak dengan pesan jelas.
- [ ] Mobile: tombol keranjang mengambang dan bottom sheet bekerja.

## 4. Struk
- [ ] Pratinjau struk berisi logo, outlet, nomor, tanggal/jam, kasir, pelanggan, item, subtotal, diskon, PPN, total, metode, tunai, kembalian, footer.
- [ ] Cetak struk (printer thermal) berhasil.
- [ ] Bagikan struk via WhatsApp.
- [ ] Tutup struk -> kembali ke layar jual.

## 5. Produk
- [ ] Daftar, cari, filter kategori.
- [ ] Tambah produk (nama, SKU, kategori, harga, satuan, stok awal, foto) -> tampil di Kasir.
- [ ] Validasi: nama kosong, harga 0/negatif, stok negatif ditolak.
- [ ] Edit produk -> perubahan tampil di Kasir.
- [ ] Ubah harga cepat dari tabel (hanya Pemilik).
- [ ] Karyawan tidak bisa mengubah harga.
- [ ] Hapus produk dengan konfirmasi; ledger tetap tercatat.
- [ ] Tambah kategori baru dari modal produk.
- [ ] Foto JPG/PNG/WebP ≤ 2 MB diterima; format lain ditolak.

## 6. Stok
- [ ] Ringkasan Total SKU/Aman/Menipis/Habis benar.
- [ ] Filter Semua/Menipis/Habis.
- [ ] Restok +5/+10/+20/+50 -> stok bertambah, tercatat di ledger.
- [ ] Klik restok dua kali -> tidak dobel (idempotency key).
- [ ] Nilai stok tidak bisa melebihi batas sistem.

## 7. Transaksi
- [ ] Daftar memuat semua transaksi; cari invoice/pelanggan.
- [ ] Detail transaksi menampilkan item, subtotal, diskon, pajak, total.
- [ ] Cetak struk dari detail.
- [ ] Ekspor CSV yang sedang difilter (Pro).
- [ ] Hapus transaksi hanya Pemilik, dengan konfirmasi; stok tidak kembali.

## 8. Pelanggan
- [ ] Daftar, cari nama/telepon.
- [ ] Tambah pelanggan (nama, telepon, email, tier).
- [ ] Validasi email/telepon; edit; hapus dengan konfirmasi.
- [ ] Pelanggan muncul di Kasir (input nama) dan transaksi.

## 9. Laporan
- [ ] Periode Hari Ini/7 Hari/14 Hari.
- [ ] KPI pendapatan, penjualan kotor, diskon, PPN cocok dengan transaksi.
- [ ] Komposisi metode pembayaran.
- [ ] Performa per kategori dan produk teratas.
- [ ] Ekspor CSV sesuai periode (Pro).
- [ ] Paket Gratis: halaman terkunci dengan upsell yang jelas (bukan data setengah).

## 10. Pengaturan
- [ ] Ubah informasi outlet (nama, alamat, telepon) -> tampil di struk.
- [ ] Ubah PPN 0-100% dan footer struk -> berlaku di transaksi berikutnya.
- [ ] Ganti warna aksen -> tersimpan dan tetap setelah reload.
- [ ] Validasi input panjang/pajak; gagal -> rollback, bukan setengah tersimpan.

## 11. Chat Layanan
- [ ] Kirim pesan -> masuk daftar.
- [ ] Saat offline: menulis boleh, kirim dinonaktifkan dengan penjelasan.
- [ ] Balasan admin muncul (realtime) setelah dibalas dari admin.
- [ ] Lampiran/unggah pesan gagal -> pesan error jelas.

## 12. Role & izin
- [ ] Menú Karyawan: tanpa Laporan/Pengaturan (sesuai izin).
- [ ] Endpoint server menolak aksi di luar izin meski UI dimanipulasi.
- [ ] Capability supervisor absensi hanya dari Pemilik.

## 13. Kondisi gagal & offline
- [ ] Matikan internet -> banner offline, data lama tetap terlihat.
- [ ] Transaksi saat offline -> pesan jelas (antrean offline belum ada di web).
- [ ] Server error 500/400 -> pesan berkode, bukan layar kosong.
- [ ] Reload saat offline -> tidak kehilangan data tersimpan.
