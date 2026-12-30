# Backlog Nuvora (tes E2E, 28 Des 2026)

## Aturan untuk agent
- Baca AGENTS.md dan docs/specs dulu. Bila bentrok, file ini yang terbaru.
- Satu batch per sesi, branch `fix/batch-N` dari main terbaru.
- Tiap item: cari akar masalah (path:line) sebelum mengubah. Tidak ditemukan = tulis NOT_FOUND, jangan mengarang.
- Uang, stok, izin: tulis test dulu. Database hanya lewat migration baru, jangan apply ke remote.
- Teks layar Bahasa Indonesia awam. Error: apa yang gagal, sebabnya, satu tombol, kode kecil.
- Semua layar punya state memuat, kosong, gagal; nyaman di HP 360 px dan desktop.
- Selesai = build semua app terdampak + test lolos, commit, lapor 5 baris + langkah tes manual, lalu BERHENTI. Jangan merge/push main.

## Batch 1: akses dan data
1. **Offline tidak logout** (cek branch fix/offline-session).
   Selesai jika: login, matikan internet, tutup paksa, buka lagi: tetap di Kasir dan bisa jual tunai. Logout hanya oleh tombol Keluar atau penolakan server. Lebih 3 hari offline: login ulang, antrean tidak hilang. Halaman login offline menjelaskan butuh internet.
2. **Karyawan diblokir/nonaktif tidak dihitung** dalam batas (Free: 5 karyawan + pemilik).
   Selesai jika: 5 aktif, blokir 1, bisa tambah 1. Membuka blokir saat sudah 5 aktif ditolak server.
3. **Hapus produk.** Pernah terjual/dipakai resep: arsipkan. Belum pernah: hapus permanen. Dialog menjelaskan yang akan terjadi.
   Selesai jika: laporan lama tetap utuh; produk arsip hilang dari Kasir; gambar produk terhapus permanen ikut dibersihkan.
4. **Logo usaha.** Cek paket akun, storage policy, ukuran/tipe file.
   Selesai jika: Pro bisa unggah PNG/JPG/WebP maks 2 MB, pratinjau tampil, muncul di struk; Free melihat penjelasan "Fitur Pro", bukan gagal diam-diam.

## Batch 2: keuangan
1. Input pengeluaran dan pembelian pindah ke POS (izin `purchase_access` / pemilik). Panel hanya melihat.
2. Sumber uang: laci (default, jadi kas keluar shift) atau uang pemilik.
3. Filter tanggal: hari ini, 7 hari, bulan ini, tahun ini, rentang bebas. Data lama sampai bertahun-tahun bisa dibuka, dimuat per halaman; total dihitung di server, bukan dari halaman yang tampil.
   Selesai jika: input di POS muncul di panel; panel tidak punya tombol tambah/hapus; total cocok dengan rinciannya.

## Batch 3: laporan (POS dan panel)
1. Istilah: "Uang masuk (kotor)", "Modal barang", "Untung bersih"; tiap angka punya penjelasan satu kalimat.
2. Kartu "Hari ini" + grafik omzet dan untung (harian/bulanan), terbaca di HP; data kosong tidak menampilkan grafik palsu.
3. Ekspor .xlsx (angka berupa angka, tanggal berupa tanggal) dan PDF, mengikuti filter. CSV boleh dipertahankan.
   Selesai jika: total di layar = Excel = PDF; fitur Pro tetap terkunci di Free.

## Batch 4: tampilan panel merchant
1. Ganti ikon lama (tanya pemilik file ikon barunya; jangan membuat sendiri).
2. Hapus teks panjang paket Pro di navbar; cukup badge "Pro".
3. Navbar/sidebar tetap di tempat saat scroll dan pindah halaman.
4. Modal (mis. Tambah Produk) mengunci scroll halaman di belakang; isi modal bisa di-scroll.
5. Transaksi: pagination di server (25 per halaman), filter tanggal, cari nomor transaksi, default hari ini.
6. "Persetujuan" menjadi "Verifikasi QRIS" + penjelasan dan status kosong yang jelas.

## Batch 5: fitur
1. Jadwal absensi massal: pilih karyawan, hari kerja, jam, rentang 1 minggu/bulan/tahun, pratinjau, simpan sekaligus, tidak menimpa/menggandakan tanpa konfirmasi.
2. Pengaturan cetak: pilih lebar 58/80 mm, pratinjau struk langsung (logo, alamat, footer), Cari printer, Tes cetak (lihat docs/specs/07).
3. Pasang aplikasi (POS, merchant, absensi): tombol "Pasang aplikasi" bila browser mendukung; bila tidak, panduan bergambar per perangkat (Android, iPhone, komputer). Sembunyikan jika sudah terpasang.

## Batch 6: bersih-bersih
1. Buat daftar file/folder tak terpakai beserta buktinya (reports/, "Work flow ai/", src/ dan api/ lama, setup/scratch). Cek konfigurasi deploy tiap app. TUNGGU "gas" sebelum menghapus.
2. Lengkapi .gitignore. Perbarui README, STATUS, AGENTS sesuai kode nyata; tandai yang belum diuji.

## Batch 7: UX & cetak (dari temuan preview)
3. **Struk rata tengah** — posisi cetak/struk rata tengah, uji di preview cetak.
4. **Navbar mobile lag** — navbar mobile lag saat scroll: ukur dulu penyebabnya (JS main thread, CSS, layout shift).
5. **Tombol "Kirim sekarang" kontras** — tombol "Kirim sekarang" terlihat jelas saat ada antrean offline.
6. **Verifikasi rumus laporan** — jumlah, omzet, untung: test dari data nyata (fixture) di POS dan panel, cocokkan total layar = Excel = PDF.
7. **APK: offline login** — tes tetap login saat offline (service worker + session persist), tepat di HP.

## Nanti (jangan dikerjakan)
8. **Pro: halaman toko online** — seperti olshopin.com (katalog publik, keranjang, checkout QRIS/transfer, invoice, pelacakan).
9. Play Store (TWA), Sentry, PowerSync, ganti stack.
