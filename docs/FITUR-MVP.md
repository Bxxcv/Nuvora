# Daftar Fitur MVP Nuvora POS

## Akun & Onboarding
- Login dengan email dan password.
- Daftar Usaha: nama usaha, email, password; membuat tenant baru, profil Pemilik, pengaturan awal, dan 7 kategori bawaan (Kopi, Minuman, Snack, Mie / Makanan, Sembako, Rumah Tangga, Lainnya).
- Layar "Daftarkan usaha" untuk akun yang sudah login tetapi belum memiliki profil/tenant.
- Sesi login tersimpan otomatis; logout dari menu profil.
- Dua peran: Pemilik dan Karyawan.
- Karyawan tidak dapat mengubah harga produk.
- Hanya Pemilik yang dapat menghapus transaksi.
- Pesan error tiga bagian: judul masalah, penyebab, dan tombol langkah berikut, dengan kode LOGIN-01 / SYS-00.
- Validasi form: field wajib, format email, minimal password 6 karakter, harga > 0, stok tidak negatif, pajak 0–100.
- Pemberitahuan saat offline dan indikator status koneksi.
- PWA installable dengan manifest dan service worker (app shell).

## Kerangka Aplikasi
- Sidebar desktop dan drawer mobile dengan logo Nuvora POS.
- Menu utama: Ringkasan, Kasir, Transaksi, Produk, Stok, Laporan.
- Rute Pelanggan dan Pengaturan tersedia, tetapi item menunya disembunyikan.
- Footer sidebar: status koneksi dan versi aplikasi.
- Header: breadcrumb outlet/halaman, tanggal, subjudul halaman, tombol notifikasi (status koneksi), menu profil (nama, email, peran, outlet, info akun, keluar), tombol menu mobile.
- Toast notification: sukses, info, peringatan, error.
- Modal, dialog konfirmasi hapus, loading state, skeleton, dan empty state.
- Warna aksen dapat diganti dari Pengaturan: Biru Nuvora, Emerald, Violet, Oranye, Teal.
- Layout responsif: sidebar di desktop, drawer di mobile, bottom sheet keranjang di mobile.

## Ringkasan
- Banner sapaan sesuai waktu, nama kasir, nama outlet, dan tombol "Buka Kasir".
- Status sistem online/offline.
- Total omzet 14 hari terakhir.
- Kartu KPI: Penjualan Hari Ini, Jumlah Transaksi, Rata-rata Transaksi, Produk Terlaris.
- Grafik Penjualan 7 Hari Terakhir.
- Daftar Produk Terlaris (5 produk).
- Daftar Transaksi Terakhir (5 transaksi) dengan tautan "Lihat semua".
- Daftar Stok Menipis (stok ≤ 10) dan tombol "Kelola Stok".

## Kasir
- Katalog produk dalam bentuk grid kartu: gambar, nama, harga, stok, dan badge jumlah di keranjang.
- Pencarian nama produk.
- Filter kategori (Semua + kategori tenant).
- Klik produk untuk menambah ke keranjang; produk stok habis diblokir; jumlah dibatasi stok.
- Keranjang: ubah jumlah (+/−), hapus item, kosongkan keranjang.
- Input nama pelanggan opsional (default "Pelanggan Umum").
- Diskon preset 0% / 5% / 10% dan input diskon kustom 0–100%.
- Perhitungan subtotal, diskon, PPN dari Pengaturan, dan total pembayaran.
- Metode pembayaran Tunai saja.
- Input uang diterima dengan tombol cepat: Uang pas, Rp20.000, Rp50.000, Rp100.000.
- Perhitungan kembalian dan validasi uang kurang.
- Simpan transaksi dengan status menyimpan dan perlindungan retry (idempotency).
- Setelah sukses: toast, kartu transaksi terakhir, dan tombol "Lihat & Cetak Struk".
- Empty state keranjang dan empty state produk tidak ditemukan.
- Mobile: tombol mengambang "Lihat Keranjang" dan panel keranjang bottom sheet.

## Struk
- Modal pratinjau struk bergaya thermal.
- Isi struk: logo, nama aplikasi, nama outlet, alamat, telepon, nomor struk, tanggal/jam, kasir, pelanggan, daftar item, subtotal, diskon, PPN, total, metode, tunai, kembalian, pesan kaki struk.
- Aksi: Cetak Struk, bagikan teks struk via WhatsApp, tutup.

## Produk
- Ringkasan jumlah produk dan kategori aktif.
- Pencarian produk dan filter kategori.
- Tabel produk: gambar, nama, satuan, SKU, kategori, harga, stok (warna habis/menipis/aman), aksi edit dan hapus.
- Modal Tambah/Edit produk: nama, SKU, kategori, harga, stok, satuan, dan pemilih 7 gambar preset.
- Validasi nama, harga, dan stok.
- Karyawan tidak dapat mengubah harga saat mengedit produk.
- Konfirmasi hapus produk dengan modal.

## Stok
- Kartu ringkasan: Total SKU, Total Stok, Stok Menipis (termasuk jumlah habis), Nilai Persediaan.
- Pencarian produk dan toggle "Hanya stok menipis" (≤ 10).
- Tabel stok diurutkan dari stok paling sedikit: produk, kategori, bar level stok (Habis / Menipis / Aman), stok, nilai, aksi tambah stok.
- Tambah stok cepat +20 atau jumlah kustom.
- Toast sukses setelah stok diperbarui.

## Transaksi
- Kartu ringkasan: Total Transaksi, Tersimpan di Server, Item Terjual, Total Penjualan.
- Pencarian invoice atau nama pelanggan.
- Ekspor CSV transaksi yang sedang terfilter.
- Tabel riwayat: invoice, waktu, pelanggan, jumlah item, metode, total, status, tombol Detail.
- Modal Detail Transaksi: pelanggan, waktu, metode, status, rincian item, subtotal, diskon, pajak, total.
- Aksi di detail: Lihat Struk, Tutup, dan Hapus (hanya Pemilik).

## Laporan
- Pilihan periode: 7 Hari, 14 Hari, Hari Ini.
- Kartu KPI: Total Pendapatan, Jumlah Transaksi, Rata-rata / Transaksi, Produk Terjual.
- Grafik Pendapatan per hari.
- Donut Metode Pembayaran (saat ini hanya Tunai).
- Tabel 6 produk dengan penjualan tertinggi: jumlah terjual, bar kontribusi, total pendapatan.
- Ekspor CSV laporan sesuai periode.

## Pelanggan (rute tersembunyi)
- Menu disembunyikan; halaman tersedia di `/pelanggan`.
- Daftar pelanggan belum dimuat ke state aplikasi, sehingga tampilan daftar saat ini kosong.
- UI tersedia: kartu ringkasan (Total Pelanggan, Member Silver, Member Gold, Total Poin), pencarian nama/telepon, tabel pelanggan, modal tambah/edit (nama, telepon, email, tier Reguler/Silver/Gold), validasi nama/email, dan konfirmasi hapus.

## Pengaturan (rute tersembunyi)
- Menu disembunyikan; halaman tersedia di `/pengaturan`.
- Informasi Outlet: nama outlet, alamat, nomor telepon, nama kasir.
- Pajak & Struk: tarif PPN 0–100% dan pesan kaki struk.
- Warna Aksen: 5 pilihan warna; klik langsung menyimpan.
- Tombol "Simpan Perubahan" dengan validasi nama outlet dan tarif pajak.

## Batasan Fitur Saat Ini
- Pembayaran hanya Tunai; QRIS, e-wallet, dan kartu belum tersedia.
- Belum ada antrean transaksi offline; transaksi membutuhkan koneksi ke server.
- Belum ada manajemen karyawan, PIN kasir, atau shift kas.
- Gambar produk hanya dipilih dari 7 preset; belum ada upload gambar.
- Belum ada multi-outlet, loyalti aktif, atau modul absensi di aplikasi ini.
