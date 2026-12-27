# Offline v1 (Free dan Pro)

## Masalah di kode sekarang
- `create_sale` menghitung ulang harga/diskon/PPN dan memakai `now()`; transaksi offline bisa ditolak (`UANG_KURANG`) atau salah tanggal.
- Invoice dibuat server. Layar kasir memanggil `create_sale_v2` langsung. PWA tidak menyimpan produk (`runtimeCaching` kosong).

## Perubahan
- Migration baru: `create_sale_v3` menerima salinan harga, diskon, tarif PPN, waktu kejadian, nomor invoice. Simpan juga waktu diterima server. Versi lama tetap ada untuk klien lama.
- Antrean dikirim lewat `/api/v2/sync`.
- IndexedDB bawaan (tanpa dependency): `catalog`, `settings`, `session`, `outbox`.

## Cakupan
Offline: buka kasir, lihat produk, tunai, QRIS dicatat menunggu, cetak struk, lihat antrean, void, pembelian bahan, shift, simpan pesanan (perangkat yang sama).
Butuh internet: login pertama, verifikasi QRIS, ubah produk/harga/diskon, kelola karyawan, buat bahan/resep, kasbon, gaji, laporan.

## Alur
1. Bayar: tulis ke `outbox` dulu (online maupun offline). Gagal tulis = transaksi gagal.
2. Baris outbox: idempotency UUID, user, tenant, invoice, waktu, item+harga+diskon, PPN, metode, uang diterima, status, percobaan, error. Tanpa token. Payload dibekukan setelah dibuat.
3. Kirim satu per satu urut waktu: saat online, saat app dibuka, tombol "Kirim sekarang". Sukses baru dihapus. Gagal jaringan: backoff. Ditolak server: simpan, tandai, lanjut yang lain.
4. Antrean milik satu user hanya dikirim dengan sesi user itu.
5. Invoice memuat penanda perangkat, mis. `TRX-261227-A3-0007`.
6. Stok boleh minus dan ditandai.

## Kepercayaan
Harga mengikuti struk. Server menerima lalu menandai bila: harga/PPN beda, izin dicabut/akun nonaktif, waktu di masa depan atau lebih tua dari 7 hari. Usaha disuspend tetap ditolak (data tetap di HP).
Login ulang wajib setelah 3 hari tidak online; antrean tetap tersimpan.
Keluar akun / hapus data saat antrean ada: peringatan berisi jumlah. Jumlah antrean tampil di layar kasir.

## Error
SYNC-01 internet putus (Coba lagi); SYNC-02 bentrok (Lihat detail); SYNC-03 respons server salah (Coba lagi); SYNC-04 alamat server ditolak (Muat ulang). Semua menyebut data aman di perangkat.

## Tes
- [ ] Mode pesawat 10 transaksi, online: tepat 10 di server
- [ ] Putus setelah server menyimpan: kirim ulang tidak dobel
- [ ] Harga berubah saat offline: total sama dengan struk, ditandai
- [ ] Jual 23.50, sinkron besok: tanggal kejadian
- [ ] Dua HP jual stok terakhir: dua-duanya masuk, minus ditandai
- [ ] Izin dicabut saat offline: masuk dan ditandai
- [ ] Tutup paksa, buka tanpa internet: produk dan antrean ada
- [ ] QRIS menunggu tidak mengurangi stok
- [ ] Login user lain: antrean user lama tidak terkirim
