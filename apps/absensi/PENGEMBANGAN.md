# Panduan pengembangan Nuvora

## Menjalankan proyek
Gunakan `npm ci --legacy-peer-deps`, lalu `npm start`. Pemeriksaan TypeScript: `npm run check`. Ekspor web, iOS, dan Android sekaligus: `npm run build`. Tahap terakhir menyiapkan font, ikon, dan berkas aplikasi agar dapat dibuka kembali tanpa jaringan. Akses kamera dan GPS browser membutuhkan HTTPS atau localhost serta persetujuan pengguna.

## Batas demo
Akun Arya Pratama langsung aktif. Dua belas hari riwayat awal adalah data contoh, bukan absensi karyawan sungguhan. Lokasi simulasi diberi label; nilai GPS asli tidak diganti diam-diam saat pengguna menolak izin. Nama profil dan data demo tersimpan di perangkat. Tidak ada dashboard administrator.

### Login pada tahap berikutnya
Versi ini tetap langsung memakai akun demo. Untuk produksi, akun karyawan akan dibuat atau dinonaktifkan secara manual oleh admin; karyawan hanya masuk dengan email dan kata sandi, tanpa pendaftaran mandiri. Verifikasi kredensial dan peran harus dilakukan di server, bukan dari AsyncStorage. Layar login produksi serta panel admin belum diaktifkan dalam build ini.

## Komponen utama
- `screens/Workspace.tsx`: beranda, riwayat dengan pencarian/filter, dan kalender kerja.
- `screens/Attendance.tsx`: tombol absen membuka kamera dan meminta GPS otomatis. Potret langsung mencatat absensi setelah koordinat perangkat tersedia; tidak ada unggah foto atau lokasi simulasi untuk catatan baru.
- `components/PhotoCapture.web.tsx` dan `PhotoCapture.tsx`: kamera langsung di browser dan kamera depan native (expo-camera), kompresi JPEG, serta pelepasan kamera dan salinan sementara setelah dipakai.
- `components/PermissionSetup.tsx`: setelah intro, cek izin tanpa membuka sensor. Bila izin belum siap, tampilkan penjelasan dengan pilihan Siapkan izin / Nanti saja. Permintaan kamera dan lokasi dijalankan berurutan setelah persetujuan; uji browser tidak menyimpan foto/koordinat dan stream kamera langsung dihentikan. Pengaturan bisa dibuka lagi dari profil. Tidak meminta mikrofon, galeri, atau lokasi latar belakang.
- `lib/model.ts`: keterlambatan dihitung dari waktu absen masuk yang valid terhadap awal shift 08:00 WIB pada hari kerja yang sama (presisi menit). Waktu pulang tidak memengaruhinya. Contoh 17:37 WIB: 9 jam 37 menit, bukan 577 menit. Akhir pekan dilabeli Di luar jadwal.
- `lib/store.web.ts` / `lib/store.ts`: kontrak penyimpanan yang sama untuk IndexedDB / SQLite. Foto dan metadata dipisahkan; penulisan keduanya berlangsung dalam satu transaksi.
- `lib/useConnection.ts`: status antarmuka jaringan dan pemeriksaan koneksi tanpa cache pada web.
- `lib/sync.ts`, `api/attendance.js`, dan `server/database.cjs`: antrean pengiriman dan penyimpanan PostgreSQL opsional untuk web.

## Retensi foto
Foto diperkecil hingga 640 piksel, dengan batas sekitar 220 KiB per foto. Setiap pembacaan memeriksa masa berlaku 90 hari. Foto kedaluwarsa tidak ditampilkan, sedangkan tanggal, jam, dan lokasi tetap tersedia dengan ikon pengguna.

Database lokal membersihkan foto kedaluwarsa saat aplikasi dibuka, kembali aktif, serta setiap menit selama berjalan. Browser yang ditutup tidak dapat menjalankan penghapusan lokal; penghapusan dilanjutkan saat dibuka kembali. Service worker hanya menyimpan berkas aplikasi, bukan foto absensi.

## Mengaktifkan database bersama
1. Sediakan PostgreSQL privat dengan dukungan `pg_cron`. Jalankan `database/schema.sql` menggunakan akun pengelola database. Pastikan tugas `nuvora-expire-photos` terdaftar dan berjalan.
2. Atur `DATABASE_URL` ke endpoint connection pooler dan `SESSION_SECRET` ke nilai acak kuat pada environment server Vercel. Jangan memakai awalan `EXPO_PUBLIC_` untuk kredensial ini.
3. Deploy ulang. Tanpa konfigurasi tersebut, demo tetap bekerja secara lokal. Ketika server tersedia, unggahan web dilakukan berurutan setelah transaksi lokal berhasil, termasuk saat koneksi kembali. Aplikasi native pada versi demo bersifat lokal.
4. Pembersihan **server** berjalan setiap menit meskipun semua klien ditutup. Penghapusan bertahap menggunakan indeks kedaluwarsa dan `SKIP LOCKED`. Sesuaikan retensi cadangan database, pantau antrean pembersihan dan autovacuum, serta tetapkan kebijakan arsip metadata organisasi.

## Absensi serentak
Kunci unik karyawan–tanggal–jenis absensi mencegah pencatatan ganda saat pengiriman diulang. Tiap instance membatasi transaksi yang menunggu dan menggunakan pool dengan maksimal dua koneksi. Ketika penuh, server mengembalikan 503; batas per akun memakai 429. Klien menyimpan data terlebih dahulu dan mengulang dengan jeda bertahap serta variasi acak. Antrean klien tidak mengirim seluruh foto sekaligus.

## Batas memori dan kesiapan rilis
- Beranda membaca maksimal enam metadata masuk/pulang untuk tiga hari terbaru. Riwayat lengkap memakai halaman delapan hari, dengan kursor tanggal yang stabil, bukan daftar tanpa batas. Pencarian dan rentang tanggal berlaku untuk seluruh arsip lokal; pemindaian berlangsung per 64 metadata dan dibatalkan ketika filter berubah. Foto hanya dibaca saat membuka detail atau menyinkronkan satu catatan.
- Migrasi IndexedDB v1 → v2 mempertahankan data dan membuat outbox berisi ID catatan belum terkirim. Maksimal delapan ID diproses per giliran, satu foto per permintaan. Retry mematuhi `Retry-After`, backoff, dan jitter; antrean kosong tidak menghubungi server. Respons 400/413/422 disimpan sebagai penanda `syncIssue` untuk pemeriksaan tanpa menghapus catatan atau memblokir catatan lain. Hanya balasan `saved: true` setelah commit menandai cadangan berhasil. Pembersihan lokal dibatasi 64 foto per transaksi tanpa memuat isi fotonya.
- Backend membatasi 32 permintaan aktif per instance, pool dua koneksi per instance, dan 32 slot transaksi tulis global melalui advisory lock PostgreSQL yang dilepas otomatis. Permintaan yang tidak mendapat slot kembali ke antrean klien. Endpoint pooler dengan batas koneksi global tetap diperlukan, beserta pembatasan trafik di edge sebelum parsing request. Tidak ada jaminan kapasitas produksi tanpa pengujian di lingkungan nyata.
- **Panel admin belum dibuat.** Indeks `(work_day DESC, id DESC)` disiapkan untuk pagination layanan admin di masa depan. Sebelum peluncuran, petakan `employee` ke identitas karyawan terverifikasi, tambahkan tenant/organisasi, RBAC server-side, MFA admin dan audit untuk baca/ubah/ekspor. Sesi demo tidak boleh memperoleh akses lintas pengguna. Data demo lokal tidak otomatis menjadi data karyawan produksi.
- Gate rilis: konfigurasi database privat, pooling, cron retensi, batas CDN, uji pemulihan backup, serta observasi latensi p95/p99, jumlah 429/503, penggunaan koneksi, umur antrean, dan sisa ruang foto. Uji perangkat fisik serta beban produksi sebelum membuka akses organisasi. Tidak ada endpoint publik untuk membaca semua karyawan.

## Verifikasi yang dijalankan
- `npm run check`: lulus.
- `npm run build`: ekspor web, Android, iOS lulus.
- `python scripts/smoke.py` (Playwright Chromium): kamera otomatis, GPS terkontrol, potret langsung untuk absen masuk/pulang, riwayat, profil, jadwal, notifikasi, membuka ulang aplikasi saat offline, dan penghapusan fisik foto kedaluwarsa pada IndexedDB. Tata letak diuji pada lebar 320, 390, 768, 1024, dan 1440 piksel.
- `scripts/db-integration.cjs`: integrasi lokal dengan PostgreSQL sementara. **1.001 sesi** mengirim absensi bersamaan ke handler. Pengiriman yang terkena batas antrean dicoba kembali sampai berhasil. Tercatat 1.001 entri unik beserta foto, tanpa duplikasi sewaktu dikirim ulang. Pengujian pembersihan menghapus 1.001 foto kedaluwarsa tanpa menghapus 1.001 metadata. Batas laju dan penolakan sesi tidak sah juga diuji.
- Untuk mengulang uji database, pasang `embedded-postgres` di lingkungan pengujian terpisah, lalu set `EPHEMERAL_PG` ke path absolut `embedded-postgres/dist/index.js` sebelum menjalankan `node scripts/db-integration.cjs`. Tes hanya menggunakan database sementara di loopback, bukan produksi.

Hasil serentak tersebut adalah uji handler/database lokal, bukan jaminan kapasitas jaringan produksi. Sebelum penggunaan organisasi, ganti sesi demo dengan login karyawan, hubungkan identitas tenant, tambahkan pemulihan lintas perangkat, verifikasi waktu offline, pembatasan di edge, pemantauan, dan uji beban pada infrastruktur sebenarnya.
