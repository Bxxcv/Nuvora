# Daftar Fitur MVP Nuvora POS — snapshot historis 20 Des 2026

Dokumen ini merinci kondisi yang tercatat pada 20 Des 2026 dan belum diperbarui mengikuti perubahan kode setelah tanggal itu. Jangan gunakan untuk menentukan status sekarang; cocokkan source `apps/web`, `STATUS.md`, dan `docs/specs/`.

## Akun & Onboarding
- Login dengan email dan password; daftar usaha; lupa/reset password.
- Daftar Usaha: nama usaha, email, password; membuat tenant baru, profil Pemilik, pengaturan awal, dan 7 kategori bawaan (Kopi, Minuman, Snack, Mie / Makanan, Sembako, Rumah Tangga, Lainnya).
- Layar "Daftarkan usaha" untuk akun yang sudah login tetapi belum memiliki profil/tenant.
- Sesi login tersimpan otomatis; logout dari menu profil.
- Dua peran: Pemilik dan Karyawan. Karyawan tidak dapat mengubah harga/diskon produk; hanya Pemilik yang dapat menghapus transaksi.
- Guard akses server (`app_access_context`): akun disuspend/dibanned, sesi diputus admin (`SESI_DIPUTUS`), tenant disuspend/expired, dan maintenance mode ditolak dengan halaman berkode.
- Pesan error tiga bagian (judul, penyebab, tombol) dengan kode `LOGIN-01`, `LOGIN-02`, `LOGIN-03`, `SYNC-01`..`SYNC-04`, `SYS-00`. Catatan: kunci 5 menit dan sesi tunggal untuk pengguna tenant belum diterapkan di server POS (lihat `docs/FITUR.md` L1/L3).
- Validasi form: field wajib, format email, password 6–72 karakter, nama usaha maksimal 120 karakter, harga > 0, stok tidak negatif, pajak 0–100.
- Pemberitahuan saat offline dan indikator status koneksi; tombol login/daftar dinonaktifkan saat offline.
- PWA installable dengan manifest dan service worker (app shell).

## Kerangka Aplikasi
- Sidebar desktop dan drawer mobile dengan logo Nuvora POS.
- Menu utama: Ringkasan, Kasir, Transaksi, Produk, Stok, Pelanggan, Laporan, Chat Layanan, Pengaturan. Menu Laporan dan Pengaturan mengikuti feature flag `panel_pemilik`.
- Banner pengumuman dari admin (dapat ditutup) dan banner maintenance/offline.
- Toast notification: sukses, info, peringatan, error.
- Modal, dialog konfirmasi hapus, loading state, skeleton, dan empty state.
- Warna aksen dapat diganti dari Pengaturan: Biru Nuvora, Emerald, Violet, Oranye, Teal.
- Layout responsif: sidebar di desktop, drawer di mobile, bottom sheet keranjang di mobile.

## Ringkasan
- Banner sapaan sesuai waktu, nama kasir, nama outlet, status koneksi, tombol "Lihat Transaksi" dan "Buka Halaman Kasir".
- Kartu KPI: Penjualan Hari Ini, Jumlah Transaksi, Rata-rata Transaksi, Omzet 14 Hari.
- Grafik Tren Penjualan 14 Hari (omzet harian termasuk pajak, WIB).
- Daftar Produk Terlaris (5 produk) berdasarkan jumlah terjual hari ini, dengan aksi "+ Kasir".
- Daftar Barang Hampir Habis (stok ≤ 10, maksimal 6 produk) dan tombol "Kelola Stok".
- Daftar Transaksi Terbaru (5 transaksi) dengan tombol "Lihat Semua" dan "Lihat Struk".
- Transaksi berstatus pending QRIS tidak dihitung sebagai penjualan; nilai item memakai total setelah diskon.

## Kasir
- Katalog produk dalam bentuk grid kartu: gambar/icon kategori, nama, harga, badge diskon, stok, dan badge jumlah di keranjang.
- Pencarian nama produk, kategori, atau SKU; filter kategori (Semua + kategori tenant).
- Klik produk untuk menambah ke keranjang; produk stok habis diblokir; jumlah dibatasi stok.
- Keranjang: ubah jumlah (+/−), hapus item, kosongkan keranjang.
- Input nama pelanggan opsional (default "Pelanggan Umum").
- Diskon mengikuti `products.discount_percent` per produk dan dihitung per unit: `unit_discount=round(harga*diskon/100)`, `line_discount=unit_discount*qty`, `line_total=(harga-unit_discount)*qty`. Tidak ada diskon manual keranjang.
- Perhitungan subtotal, diskon, PPN dari Pengaturan, dan total pembayaran.
- Metode pembayaran: **Tunai** dan **QRIS manual**.
  - Tunai: input uang diterima dengan tombol cepat Uang pas / Rp20.000 / Rp50.000 / Rp100.000, hitung kembalian, validasi uang kosong/kurang.
  - QRIS: transaksi dibuat dengan `payment_status='menunggu'`, `status='Menunggu Verifikasi QRIS'`, `cash_received=0`; stok belum berkurang sampai kasir memverifikasi pembayaran. Verifikasi memotong stok sekali dan mengisi `verified_at`/`verified_by`.
  - QRIS dapat diblokir flag `FITUR_QRIS_NONAKTIF` dengan kode `FITUR_QRIS_NONAKTIF`.
- Simpan transaksi dengan status menyimpan dan perlindungan retry (idempotency key + request hash di server).
- Setelah sukses: toast, kartu transaksi terakhir, dan tombol "Lihat & Cetak Struk".
- Empty state keranjang dan empty state produk tidak ditemukan.
- Mobile: tombol mengambang keranjang dan panel keranjang bottom sheet.

## Struk
- Modal pratinjau struk bergaya thermal.
- Isi struk: logo, nama aplikasi, nama outlet, alamat, telepon, nomor struk, tanggal/jam, kasir, pelanggan, daftar item, subtotal, diskon, PPN, total, metode, tunai, kembalian, pesan kaki struk. Field tunai/kembalian/QRIS ditampilkan secara kondisional sesuai metode dan status pembayaran.
- Aksi: Cetak Struk, bagikan teks struk via WhatsApp, tutup.
- Belum terverifikasi dengan printer thermal nyata; cetak memakai dialog print browser.

## Produk
- Ringkasan jumlah produk dan kategori aktif.
- Pencarian produk dan filter kategori.
- Tabel produk: gambar, nama, satuan, SKU, kategori, harga, diskon (%), stok (warna habis/menipis/aman), aksi edit dan hapus.
- Modal Tambah/Edit produk: nama, SKU, kategori, harga, diskon persen 0–100, stok, satuan, dan unggah foto produk (JPG/PNG/WebP maksimal 2 MB; fallback icon kategori).
- Diskon persen hanya dapat diubah Pemilik; karyawan tidak dapat mengubah harga/diskon produk yang sudah ada (dijaga juga oleh trigger server).
- Tambah kategori baru dari modal produk; kategori disimpan per tenant.
- Validasi nama (maks 80), SKU (maks 40), kategori, harga (maks 999.999.999.999), diskon 0–100, stok bulat ≥ 0 (maks 1.000.000.000), satuan (maks 20).
- Ubah harga cepat langsung dari tabel (khusus Pemilik).
- Konfirmasi hapus produk dengan modal; foto yang baru diunggah saat batal/ganti dibersihkan.

## Stok
- Kartu ringkasan: Total SKU Aktif, Stok Aman, Stok Menipis, Stok Habis.
- Pencarian produk dan filter Semua / Menipis / Habis (ambang menipis ≤ 10).
- Tabel stok: produk, kategori, stok saat ini, kondisi (Habis / Menipis / Aman), aksi Restok.
- Modal tambah stok: jumlah bulat positif dan tombol cepat +5/+10/+20/+50; divalidasi agar tidak melebihi batas stok.
- Restok disimpan atomik dan idempotent lewat RPC server; perubahan stok (restok, penjualan terverifikasi, koreksi) tercatat di ledger stok append-only (reason, saldo sebelum/sesudah, aktor, idempotency key, request hash).
- Toast sukses setelah stok diperbarui.

## Transaksi
- Kartu ringkasan: Total Transaksi, Item Terjual, Total Penjualan (transaksi pending QRIS dikecualikan).
- Pencarian invoice atau nama pelanggan.
- Tabel riwayat: invoice, waktu (WIB), pelanggan, item, metode, total, status, tombol Detail dan Cetak Struk.
- Modal Detail Transaksi: pelanggan, waktu, metode, status pembayaran, rincian item, subtotal, diskon, pajak, total; aksi verifikasi QRIS untuk transaksi menunggu.
- Ekspor CSV transaksi yang sedang terfilter khusus Paket Pro; pengguna Gratis melihat dialog upgrade.
- Hapus transaksi hanya untuk Pemilik dengan konfirmasi; penghapusan riwayat tidak mengembalikan stok.
- Filter tanggal belum tersedia.

## Laporan
- Hanya untuk Paket Pro; pengguna Gratis melihat panel terkunci. Menu mengikuti flag `panel_pemilik`.
- Pilihan periode: Hari Ini, 7 Hari, 14 Hari (berbasis tanggal WIB).
- Kartu KPI: Total Pendapatan (termasuk PPN), Penjualan Kotor (Subtotal), Total Diskon Diberikan, Pajak Terhimpun (PPN).
- Komposisi Metode Pembayaran (Tunai & QRIS), Performa per Kategori Produk, dan tabel produk dengan penjualan tertinggi.
- Transaksi pending QRIS tidak dihitung; ekspor CSV laporan sesuai periode.

## Pelanggan
- Menu Pelanggan tersedia di navigasi utama.
- Daftar pelanggan dimuat ke state aplikasi dan dikelola per tenant.
- Kartu ringkasan: Total Pelanggan, Member Silver, Member Gold, Total Poin.
- Pencarian nama/telepon, tabel pelanggan, modal tambah/edit (nama, telepon, email, tier Reguler/Silver/Gold).
- Validasi nama (maks 80), telepon (maks 30), dan format email; konfirmasi hapus dengan modal.

## Pengaturan
- Informasi Outlet: nama outlet, alamat, nomor telepon, nama kasir.
- Pajak & Struk: tarif PPN 0–100% dan pesan kaki struk.
- Warna Aksen: 5 pilihan warna; klik langsung menyimpan dengan rollback bila gagal.
- Tombol "Simpan Perubahan" dengan validasi panjang field dan tarif pajak.

## Chat Layanan
- Halaman chat per tenant; pesan hanya terlihat oleh pengguna tenant tersebut dan admin berizin `pengguna`.
- Kirim teks (maks. 2000 karakter) dan/atau lampiran gambar PNG/JPG/WebP atau PDF (maks. 5 MB per file, maks. 3 file per pesan); pesan kosong tanpa lampiran ditolak.
- Lampiran disimpan di bucket privat `support-attachments` dan diakses lewat signed URL; path divalidasi di server.
- Bubble mengetik realtime untuk user dan admin memakai Supabase Realtime Broadcast (`support-typing:<tenantId>:<userId>`), tanpa menyimpan data typing di DB.
- Admin dapat membalas dari menu Chat Layanan di panel admin, termasuk mengirim lampiran.
- Layout chat terkunci di desktop dan scroll internal di mobile; auto-scroll hanya pada area pesan.
- Pertanyaan cepat, status memuat/gagal/terhubung, waktu pesan dalam WIB.
- Saat offline: pesan masih bisa ditulis, tetapi pengiriman dan pertanyaan cepat dinonaktifkan dengan pemberitahuan.

## Paket & flag
- Paket Gratis: 2 pengguna (dijaga trigger `enforce_plan_user_limit`), fitur dasar POS.
- Paket Pro: hingga 10 pengguna, laporan lengkap dan ekspor CSV. Harga Pro di DB (`platform_settings.pro_plan_price=149000`) masih berbeda dari PRD (`399.000/tahun`) dan menunggu keputusan pemilik.
- Flag yang memengaruhi POS: `panel_pemilik`, `FITUR_QRIS_NONAKTIF`; pengumuman admin tampil sebagai banner.

## Batasan Fitur Saat Ini
- Belum ada antrean transaksi offline; transaksi membutuhkan koneksi ke server.
- Belum ada manajemen karyawan, PIN kasir, atau shift kas.
- Belum ada resep bahan baku/HPP, konfirmasi stok kurang, meal karyawan, atau batal/refund berjenjang.
- Belum ada UI riwayat ledger stok; ledger hanya diakses lewat RPC server untuk audit.
- Belum ada multi-outlet, loyalti aktif, atau modul absensi di aplikasi ini.
- Penghapusan tenant yang sudah memiliki ledger stok belum didukung sebagai alur aplikasi (ledger append-only).
- Belum ada CI dan belum ada verifikasi E2E browser untuk fitur terbaru.
