# Nuvora — Product Requirements Document

**Versi:** 0.2 — revisi visi produk dan arsitektur  
**Tanggal:** 15 Desember 2026  
**Status:** Draft kerja berdasarkan keputusan Farid; belum menggantikan `docs/PRD.md` v3.1 di repository sampai direview dan disetujui.  
**Pemilik:** Muhammad Farid (Farid)  
**Brand:** Nuvora  
**Target pasar:** UMKM Indonesia, lintas jenis usaha.

> Dokumen ini menggabungkan kebutuhan dari `nuvora-kit` v3.1 dan keputusan visi terbaru pemilik. Bedakan keputusan yang telah dikonfirmasi, aturan yang diwarisi dari PRD v3.1, rekomendasi teknis, dan item `PENDING_OWNER_DECISION`. Jangan mengubah item pending menjadi keputusan tanpa persetujuan Farid.

> **Status implementasi (20 Des 2026):** dokumen ini masih draft dan belum menggantikan `docs/PRD.md` v3.1. Implementasi aktif ada di `apps/web` dan `apps/admin`; status aktual ada di `STATUS.md` dan `docs/FITUR.md`.

---

## 0. Keputusan pemilik yang sudah dikonfirmasi

| Area | Keputusan Farid | Implikasi produk |
|---|---|---|
| Cakupan pasar | Semua UMKM sejak awal | Fondasi produk harus lintas jenis usaha; bukan aplikasi khusus FnB. Pilot pertama tetap perlu dipilih. |
| Desktop | POS dan dashboard owner sama-sama tersedia sebagai aplikasi yang dapat diinstal | Ada dua pengalaman desktop: POS yang fokus transaksi dan dashboard owner untuk mengelola usaha. Keduanya target Windows, macOS, dan Linux. |
| Web | Tetap diperlukan sebagai panel usaha | Owner tetap dapat mengakses panel melalui browser; dashboard desktop tidak menghapus panel web. |
| Offline | Full offline untuk transaksi POS: transaksi disimpan lokal dan disinkronkan otomatis saat internet pulih | POS harus memiliki penyimpanan lokal persisten, antrean sinkronisasi, idempotency, dan UI status sinkronisasi. |
| Mobile | Mobile diprioritaskan untuk absensi | Aplikasi mobile utama adalah Ruang Karyawan/Attendance untuk Android dan iOS. POS mobile bukan target MVP yang dikonfirmasi. |
| Bentuk produk | Satu ekosistem terintegrasi | POS, dashboard, web, absensi, dan Super Admin memakai identitas, API, model bisnis, dan aturan izin yang konsisten. |

### Interpretasi yang tidak boleh dilebihkan

1. **Full offline** dalam keputusan ini berarti transaksi POS tetap dapat dicatat pada perangkat saat internet putus, tersimpan setelah aplikasi ditutup, lalu otomatis disinkronkan ketika koneksi kembali. Ini belum berarti beberapa perangkat dapat berbagi transaksi melalui server lokal/LAN tanpa internet.
2. Offline POS tidak otomatis membuat dashboard web, dashboard desktop, atau absensi tetap berfungsi penuh tanpa internet.
3. Aktivasi perangkat, login pertama, pengambilan katalog awal, dan pembaruan izin kemungkinan membutuhkan koneksi. Kebijakan sesi/cache ketika offline masih `PENDING_OWNER_DECISION` dan harus dirancang aman.
4. “Semua UMKM” adalah cakupan pasar dan arah arsitektur, bukan izin untuk membangun seluruh workflow retail, FnB, laundry, barbershop, dan jasa sekaligus dalam rilis pertama.
5. POS mobile Android/iOS tidak dimasukkan ke target MVP berdasarkan keputusan “mobile: attendance”. Dapat dibuka kembali sebagai keputusan produk terpisah.

---

## 1. Ringkasan produk

Nuvora adalah ekosistem operasional usaha untuk UMKM Indonesia. Produk utamanya adalah POS desktop yang dapat diinstal, dapat bekerja offline untuk transaksi, dan tersambung dengan dashboard owner, panel web usaha, serta aplikasi absensi mobile.

Tujuan bisnisnya adalah menyediakan biaya penggunaan yang lebih rendah daripada solusi pembanding untuk kebutuhan sebanding, sambil menyertakan fungsi yang berguna bagi UMKM pada paket gratis atau paket berbayar yang lebih terjangkau. Klaim harga dan fitur kompetitor harus terus diverifikasi; jangan mengklaim fitur “belum ada di kompetitor” tanpa bukti.

### 1.1 Prinsip produk

- Satu ekosistem, banyak permukaan aplikasi.
- Pengalaman POS dibuat sangat cepat dan sederhana untuk kasir.
- Dashboard owner dibuat untuk mengatur dan mengawasi usaha, bukan untuk melakukan transaksi kasir.
- Web panel tetap tersedia walaupun dashboard owner juga bisa diinstal di desktop.
- Fitur dasar lintas UMKM menjadi fondasi; workflow khusus jenis usaha hadir sebagai modul yang dapat diaktifkan.
- Offline adalah karakter inti POS, bukan mode darurat yang ditempelkan belakangan.
- Kesederhanaan di atas jumlah fitur; fitur lanjutan disembunyikan sampai dibutuhkan.
- Setiap kegagalan harus memberi penjelasan dan langkah berikutnya.
- Tidak ada klaim dukungan perangkat sebelum build dan pengujian perangkat nyata selesai.

### 1.2 Bukan tujuan MVP

- POS mobile Android/iOS.
- Menyamakan dashboard owner dengan layar POS.
- Sistem akuntansi penuh atau ERP.
- Payroll dengan perhitungan nominal final sebelum formula disetujui Farid.
- QRIS/e-wallet otomatis atau payment gateway yang belum dipilih.
- PPOB, marketplace, loyalty aktif, fitur AI, multi-gudang, dan fitur Fase 2 yang belum tervalidasi.
- Offline multi-device melalui server LAN/local hub; belum diputuskan.
- Distribusi resmi macOS/iOS/Windows sebelum kebutuhan dan biaya signing/notarization diperhitungkan.

---

## 2. Pengguna dan cakupan UMKM

### 2.1 Cakupan pasar

Nuvora ditujukan untuk beragam UMKM Indonesia. Fondasi universal meliputi:

- Profil usaha dan outlet.
- Karyawan dan izin akses.
- Katalog barang atau jasa.
- Harga dan transaksi.
- Pembayaran dan bukti transaksi.
- Shift dan pencatatan kas.
- Laporan operasional.
- Kehadiran karyawan.

### 2.2 Modul menurut jenis usaha

Gunakan fondasi dan model data yang sama, lalu aktifkan kemampuan tambahan sesuai konfigurasi usaha. Ini menghindari pembuatan aplikasi berbeda untuk setiap vertikal.

| Jenis usaha | Kebutuhan khusus yang mungkin menjadi modul | Status |
|---|---|---|
| Retail/warung/toko | Barcode, satuan, variasi, persediaan, pembelian, stok opname | Kandidat modul; prioritas pilot belum dipilih |
| FnB/kuliner | Meja/pesanan, dapur, resep, bahan baku, HPP, meal karyawan | Sebagian sudah tercantum pada PRD v3.1; perlu validasi alur nyata |
| Laundry | Penerimaan item, status pengerjaan, pelunasan/pengambilan | Belum dispesifikasikan; jangan implementasikan tanpa discovery |
| Barbershop/salon/jasa | Katalog layanan, petugas, durasi/jadwal, komisi jika disetujui | Belum dispesifikasikan; jangan implementasikan tanpa discovery |

**PENDING_OWNER_DECISION:** jenis usaha untuk pilot pertama dan urutan modul vertikal. Produk boleh dirancang universal, tetapi acceptance test awal tetap memerlukan satu atau dua alur nyata.

### 2.3 Hipotesis masalah

PRD v3.1 menyebut hipotesis bahwa UMKM membutuhkan sistem yang lebih mudah dipahami, biaya total lebih rendah, serta pengelolaan transaksi, stok, staf, dan kehadiran dalam satu sistem. Hipotesis ini belum dianggap fakta pasar. Validasi melalui wawancara dan pilot tetap diperlukan.

---

## 3. Produk dan platform

### 3.1 Matriks aplikasi yang diperbarui

| Kode | Produk | Pengguna | Platform | Fungsi utama |
|---|---|---|---|---|
| A | **Nuvora POS** | Kasir, pemilik sesuai izin | Aplikasi desktop terinstal: Windows, macOS, Linux | Transaksi, shift, kas, struk, katalog cache, dan transaksi offline |
| B | **Nuvora Owner Dashboard Desktop** | Pemilik/manajer sesuai izin | Aplikasi desktop terinstal: Windows, macOS, Linux | Ringkasan usaha, pengaturan, staf, katalog, laporan, persetujuan |
| C | **Nuvora Merchant Web** | Pemilik/manajer/karyawan sesuai izin | Web responsif | Fungsi pengelolaan usaha dari browser; berbagi API dan domain model dengan dashboard desktop |
| D | **Nuvora Attendance / Ruang Karyawan** | Karyawan dan pengelola absensi | Android dan iOS | Jadwal, check-in/out, riwayat, dan rekap sesuai izin |
| E | **Nuvora Super Admin** | Farid dan operator internal berizin | Web, domain terpisah | Mengelola tenant, pengguna, paket, audit, dan kesehatan platform |
| F | **Nuvora Landing** | Calon pelanggan | Web publik | Penjelasan produk, paket, unduhan, kontak, dan pendaftaran |
| G | **Landing Toko** | Pembeli pelanggan Nuvora | Web publik per toko | Katalog publik merchant; Fase 2 |

### 3.2 Pengalaman aplikasi desktop

**Nuvora POS** dan **Nuvora Owner Dashboard** merupakan dua pengalaman produk berbeda:

- POS menggunakan layout kasir: area produk, pencarian, keranjang, total, metode pembayaran, status printer, status shift, dan status sync.
- Owner Dashboard menggunakan layout administrasi: ringkasan, outlet, karyawan, katalog, persediaan, laporan, dan pengaturan.
- Keduanya harus dapat diinstal dan dijalankan sebagai aplikasi desktop.
- Merchant Web tetap tersedia di browser.
- Komponen UI, tipe data, validasi, dan kontrak API dapat dibagikan; workflow dan navigasinya tidak harus disamakan.

**Rekomendasi implementasi:** gunakan frontend web yang sama untuk Merchant Web dan Owner Dashboard Desktop, lalu kemas build frontend tersebut dengan Tauri. Dengan demikian owner mendapat web panel dan aplikasi desktop tanpa memelihara dua implementasi UI yang berbeda. POS tetap menjadi aplikasi terpisah dengan fokus transaksi dan kemampuan lokal/offline.

`PENDING_OWNER_DECISION`: apakah dashboard desktop harus mempunyai installer/identitas aplikasi tersendiri atau cukup satu paket desktop yang memuat modul sesuai role. Kebutuhan produk adalah dashboard dapat diinstal; detail packaging bisa diputuskan setelah prototype.

### 3.3 Prinsip lintas perangkat

- Target desktop POS dan Owner Dashboard: Windows, macOS, Linux.
- Target aplikasi Attendance: Android dan iOS.
- Merchant Web harus responsif untuk browser desktop dan mobile.
- Dukungan printer ditentukan per OS, koneksi, driver, dan model printer yang benar-benar diuji.
- “Support all device” tidak boleh dipakai sebagai klaim rilis sebelum matriks perangkat dan hasil QA tersedia.

---

## 4. Arsitektur sistem yang dituju

### 4.1 Diagram konteks

```mermaid
flowchart TB
  subgraph Clients[Permukaan Nuvora]
    POS[Nuvora POS Desktop\nTauri candidate]
    OWNERD[Owner Dashboard Desktop\nTauri wrapper candidate]
    OWNERW[Merchant Web\nResponsive web]
    ATT[Attendance Mobile\nExpo candidate]
    ADMIN[Super Admin Web\nSeparate domain]
    LAND[Public Landing]
  end

  subgraph Device[Perangkat POS]
    LOCAL[(Local SQLite\nCatalog cache + sales + outbox)]
    PRINT[Thermal Printer]
  end

  API[Application API\n/api/v2/*]
  AUTH[Authentication + Sessions]
  DB[(Hosted PostgreSQL\nTenant business data)]
  JOBS[Sync / Background Jobs]
  AUDIT[Audit + Monitoring + Backup]

  POS <--> LOCAL
  POS --> PRINT
  POS <--> API
  OWNERD <--> API
  OWNERW <--> API
  ATT <--> API
  ADMIN <--> API
  API <--> AUTH
  API <--> DB
  API <--> JOBS
  API --> AUDIT
  JOBS <--> DB
```

### 4.2 Lapisan arsitektur

1. **Client layer:** POS desktop, Owner Dashboard desktop, Merchant Web, Attendance mobile, Super Admin, dan landing publik.
2. **Shared contracts:** tipe data, kontrak API, format error, definisi izin, validasi input, dan design tokens yang dapat digunakan lintas aplikasi.
3. **Application API:** semua operasi data bisnis lewat `/api/v2/*`. API memeriksa identitas, tenant, outlet, role/permission, dan aturan bisnis.
4. **Authentication:** satu identitas pengguna lintas aplikasi; sesi dan perangkat dikelola terpusat. PIN kasir bukan pengganti otorisasi server.
5. **Cloud data:** PostgreSQL hosted menjadi sumber data kanonis untuk data tenant dan transaksi yang sudah tersinkron.
6. **Local POS storage:** database lokal persisten untuk cache dan transaksi yang belum tersinkron.
7. **Sync service:** menerima antrean lokal, memvalidasi idempotency, mencatat operasi secara atomik, dan mengembalikan status kanonis.
8. **Platform operations:** audit log, monitoring API, monitoring antrean sync, backup, restore test, dan metrik penggunaan.

### 4.3 Kandidat teknologi dari PRD v3.1

Pilihan berikut adalah rekomendasi awal karena sesuai dengan keputusan platform. Jangan mengganti teknologi yang sudah ada di repository sebelum audit terhadap kode dan lockfile.

| Lapisan | Kandidat | Alasan dan batas |
|---|---|---|
| POS desktop | Tauri 2 + TypeScript frontend | Membungkus UI web menjadi executable desktop untuk Windows/macOS/Linux. UI berjalan di WebView OS dan berkomunikasi dengan core Tauri/Rust. Bukan UI native terpisah yang ditulis ulang untuk tiap OS. |
| Owner Dashboard desktop | Tauri 2 membungkus build Merchant Web | Berbagi implementasi dengan web panel; packaging dan integrasi desktop diverifikasi lewat spike. |
| Merchant Web | Lanjutkan frontend yang ada; TypeScript | Framework final mengikuti repository yang benar-benar tersedia. Jangan menebak framework. |
| Attendance mobile | Expo + TypeScript | Kandidat aplikasi Android/iOS; sesuai arah PRD v3.1. |
| Database cloud | PostgreSQL melalui Supabase hosted | Dipertahankan dari PRD v3.1; RLS wajib aktif dan dites per tenant/role. |
| API | `/api/v2/*` | Kontrak wajib dari AGENTS.md; runtime API dan lokasi deployment perlu keputusan teknis setelah audit. |
| Local POS database | SQLite | Kandidat untuk cache, transaksi offline, dan outbox. Pilih library/driver setelah spike Tauri dan cek kompatibilitas versi. |
| CI | GitHub Actions | Build installer desktop sesuai OS target dan jalankan test. Build macOS memerlukan runner macOS. |

Catatan verifikasi dokumentasi resmi:
- Tauri 2 berjalan dengan frontend web di WebView sistem operasi dan menyediakan binary desktop macOS/Linux/Windows: https://v2.tauri.app/blog/tauri-20/.
- Plugin SQL Tauri mendukung SQLite dan mencantumkan Windows, Linux, macOS, Android, serta iOS; dokumentasi saat diperiksa mensyaratkan Rust minimal 1.94: https://v2.tauri.app/plugin/sql/.
- Expo mendukung aplikasi Android dan iOS serta proyek TypeScript: https://docs.expo.dev/.
- `expo-sqlite` menyediakan SQLite persisten lintas Android/iOS dan platform lain; pemakaian untuk Attendance belum diputuskan: https://docs.expo.dev/versions/latest/sdk/sqlite/.

### 4.4 Batas layanan backend yang belum diputuskan

PRD v3.1 menyebut Supabase hosted dan AGENTS.md mewajibkan akses melalui `/api/v2/*`, tetapi belum menetapkan apakah API tersebut dijalankan sebagai:

- Supabase Edge Functions;
- service TypeScript/Node tersendiri;
- atau kombinasi keduanya dengan pembagian tanggung jawab yang eksplisit.

**PENDING_OWNER_DECISION / technical ADR:** tetapkan runtime API, autentikasi server-to-server, observability, dan lokasi production hosting sebelum implementasi backend. VPS InstaBox yang dijelaskan dalam laporan DeepSeek adalah sandbox development, bukan otomatis production.

---

## 5. Arsitektur offline POS

### 5.1 Perilaku yang wajib dirasakan pengguna

Kasir yang sudah menyiapkan perangkat dan mempunyai data usaha tersimpan harus dapat tetap mencatat transaksi ketika internet putus. Transaksi tidak boleh hilang ketika aplikasi ditutup atau perangkat dimulai ulang. Ketika internet kembali, sistem melakukan sinkronisasi otomatis dan mencegah transaksi ganda.

### 5.2 Alur transaksi offline

1. Saat online, POS mengambil katalog dan data minimum yang diperlukan untuk operasional outlet.
2. POS menyimpan snapshot lokal bertanggal, termasuk data produk/harga yang diperlukan untuk checkout dan metadata perangkat/outlet.
3. Kasir membuat transaksi.
4. Dalam satu transaksi database lokal, POS menyimpan transaksi dan satu record outbox dengan idempotency key unik.
5. POS menampilkan status “Menunggu sinkronisasi” dan tetap dapat mencetak struk lokal bila printer tersedia.
6. Sync worker mendeteksi koneksi dan mengirim item outbox ke `/api/v2/*`.
7. Server memvalidasi tenant, outlet, actor, izin yang berlaku, payload hash, dan aturan transaksi.
8. Server menerapkan transaksi secara atomik. Pengiriman ulang dengan idempotency key dan request hash yang sama tidak membuat transaksi baru.
9. Server mengirim pengakuan dan ID kanonis. POS menandai transaksi “Tersinkron”.
10. Konflik atau penolakan tidak boleh menghapus data lokal; transaksi masuk status “Perlu diperiksa” dengan alasan yang bisa dimengerti pengguna.

### 5.3 Status sinkronisasi minimal

| Status | Makna bagi pengguna |
|---|---|
| Lokal tersimpan | Transaksi sudah tersimpan aman di perangkat, belum dikirim |
| Menunggu sinkronisasi | Ada antrean yang akan dikirim saat koneksi tersedia |
| Sedang sinkron | POS sedang mengirim data ke server |
| Tersinkron | Server telah mengakui transaksi |
| Perlu diperiksa | Server mendeteksi konflik atau aturan yang butuh tindakan |
| Gagal, coba lagi | Pengiriman gagal sementara; data lokal tetap dipertahankan |

### 5.4 Aturan data dan idempotency

- Server adalah sumber kebenaran untuk harga, stok, dan izin sesuai PRD v3.1.
- Cache lokal memiliki waktu pembaruan yang dapat ditampilkan/diamati.
- Stok dan kas memakai ledger append-only; jangan mengedit saldo historis secara langsung.
- Idempotency key mengikuti konteks outlet, actor, operation, key, dan request hash sesuai AGENTS.md.
- Pengiriman berulang tidak boleh menggandakan transaksi, mutasi kas, atau mutasi stok.
- Selisih tidak ditimpa diam-diam; tandai untuk ditinjau.
- PRD v3.1 mengizinkan stok negatif dan menandainya untuk diperiksa pemilik. Aturan ini tetap berlaku sampai Farid mengubahnya.
- Transaksi offline dan perubahan status sync harus dapat diaudit.
- Data outbox lokal tidak boleh dihapus sebelum server mengakui transaksi dan kebijakan retensinya terpenuhi.

### 5.5 Batas offline yang harus jelas

- Full offline transaksi POS tidak berarti aktivasi perangkat atau login pertama dilakukan offline.
- Tanpa LAN/local hub, dua perangkat POS yang sama-sama offline tidak otomatis saling mengetahui penjualan perangkat lain. Masing-masing memiliki data lokal sendiri sampai tersambung ke cloud.
- Bila internet pulih, konflik stok atau perubahan katalog harus diselesaikan dengan aturan server; UI tidak boleh mengubah data lokal secara diam-diam.
- Kebijakan berapa lama cache katalog/izin boleh digunakan saat offline belum ditentukan.
- Kebijakan login ulang, sesi dicabut saat offline, perangkat hilang, dan pemulihan data lokal belum ditentukan.

### 5.6 Pembayaran ketika offline

- Tunai adalah jalur offline paling jelas untuk MVP.
- PRD v3.1 menyebut QRIS manual dan menetapkan QRIS yang belum terverifikasi tidak boleh mengurangi stok.
- **PENDING_OWNER_DECISION:** apakah transaksi QRIS manual boleh dibuat ketika POS offline, bagaimana kasir membuktikan pembayaran, dan kapan stok/penjualan dianggap final. Jangan menyimpulkan pembayaran berhasil hanya dari screenshot atau input kasir tanpa aturan yang disetujui.

### 5.7 Kriteria penerimaan offline

- 50 transaksi tunai dibuat saat internet terputus dan tersimpan setelah aplikasi ditutup/dibuka ulang.
- Setelah internet pulih, semua 50 transaksi tersinkron tanpa hilang dan tanpa duplikasi.
- Pengiriman ulang request yang sama tidak menggandakan transaksi.
- Gangguan koneksi di tengah sync dapat dicoba kembali tanpa merusak data.
- Konflik menghasilkan status yang terlihat dan dapat ditindaklanjuti.
- Struk lokal dapat dicetak offline pada model printer yang diuji.
- Test mencakup force close, restart perangkat, listrik mati terkontrol, dan kapasitas disk hampir penuh.

---

## 6. Domain bisnis dan data utama

Ini adalah peta domain konseptual, bukan skema database final.

| Domain | Entitas/konsep | Konsumen utama |
|---|---|---|
| Identity | user, session, device | Semua aplikasi |
| Tenant | business, outlet, membership | POS, Owner Dashboard, Web, Attendance |
| Authorization | role display, permission/capability, outlet scope | Semua endpoint dan menu |
| Catalog | product/service, category, price, unit, variant | POS dan panel |
| Sales | sale, line item, payment, receipt | POS, laporan |
| Cash | shift, opening cash, cash in/out, closing, variance ledger | POS dan panel |
| Inventory | stock movement ledger, ingredient, recipe, opname | POS dan panel |
| Workforce | employee, schedule, attendance event | Attendance, panel, aturan shift |
| Sync | device snapshot, outbox, idempotency record, sync result | POS dan API |
| Reporting | sales/cash/stock/attendance aggregates | Owner Dashboard, Web, Super Admin terbatas |
| Platform operations | subscription, feature flag, audit, system health, backup status | Super Admin |

Aturan penting: setiap data bisnis memiliki `tenant_id` dan jika relevan `outlet_id`. Foreign key, policy, API, dan query harus menjaga batas ini.

---

## 7. Role, tenant, dan akses

### 7.1 Role tampilan

Dua role utama yang tampil kepada pengguna:

- **Pemilik**
- **Karyawan**

Manager, team leader, kasir, dan dapur bukan role utama baru di UI; mereka adalah kombinasi paket izin/capability yang diberikan pemilik per orang.

**Super Admin** hanya untuk Farid dan operator internal yang secara eksplisit kelak disetujui.

### 7.2 Aturan otorisasi

- Server memeriksa izin pada setiap operasi; menyembunyikan menu saja tidak cukup.
- Request harus memverifikasi tenant dan scope outlet pada objek yang dibaca/diubah untuk mencegah IDOR.
- RLS aktif untuk semua tabel bisnis yang terekspos dan diuji per role serta lintas tenant.
- Perubahan izin berlaku pada request berikutnya.
- Capability supervisor absensi diberikan/dicabut oleh pemilik dan dicek pada setiap operasi.
- Satu sesi aktif per akun; login baru menutup sesi lama dan sesi lama menerima `LOGIN-03` sesuai PRD v3.1.
- Lima kali salah PIN/password berturut-turut mengunci 5 menit (`LOGIN-02`); tidak ada kunci IP.
- PIN/password di-hash; rate limit diterapkan di server.
- Super Admin read-only ke data tenant, nomor HP disamarkan, 2FA, alasan tertulis untuk setiap akses data, dan audit log tidak dapat dihapus dari panel.

---

## 8. Kebutuhan fungsional per aplikasi

### 8.1 Akun, login, role, dan error

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| L1 | Satu sesi aktif per akun | Login kedua menutup sesi pertama dengan `LOGIN-03` |
| L2 | Tidak mengunci berdasarkan IP | Login dari IP berbeda dan pasang ulang tetap dapat berhasil dengan kredensial benar |
| L3 | Lockout sementara | Lima salah berturut-turut mengunci 5 menit; setelah masa kunci, login benar berhasil |
| L4 | Notifikasi perangkat baru | Satu catatan per perangkat baru, tanpa duplikasi untuk device yang sama |
| L5 | PIN kasir pada perangkat toko | Ganti kasir dalam maksimal 3 ketukan |
| R1 | Dua role + paket izin | Endpoint menolak operasi tanpa izin meskipun UI dimanipulasi |
| E1 | Error tiga bagian dan kode | Pesan memuat apa yang gagal, sebab sehari-hari, tindakan berikut, dan kode |
| E2 | Alur sukses | Setiap aksi penting memberi tombol “Selanjutnya”; tidak ada layar buntu |

Kode baku dari PRD v3.1: `LOGIN-01`, `LOGIN-02`, `LOGIN-03`, `SYS-00`.

### 8.2 POS Desktop

| ID | Kebutuhan | Kriteria penerimaan | Target |
|---|---|---|---|
| P1 | Login perangkat dan PIN kasir | Kasir dari outlet lain ditolak oleh server | M1 |
| P2 | Buka/tutup shift, kas masuk/keluar | Selisih tercatat per shift dan kasir; shift mengikuti aturan check-in | M1 |
| P3 | Transaksi, diskon sesuai izin, tunai, QRIS manual | QRIS belum terverifikasi tidak mengurangi stok | M1; kebijakan offline QRIS pending |
| P4 | Struk thermal dan kirim WhatsApp | Cetak berhasil pada minimal 2 model printer nyata; fallback pengiriman tersedia | M1 |
| P5 | Stok, resep bahan baku, HPP | Pembayaran sukses memotong stok sekali | M2 |
| P6 | Konfirmasi stok kurang | Pengonfirmasi dan jumlah tercatat; offline menyusul saat online | M2 |
| P7 | Transaksi offline + sync otomatis | 50 transaksi tersinkron tanpa hilang/dobel | **M1 — dimajukan karena keputusan offline penuh** |
| P8 | Build CI desktop | Artefak Windows, macOS, dan Linux dihasilkan dan diuji per target | M1 bertahap |
| P9 | Meal karyawan | Bahan tercatat di ledger | M2 |
| P10 | Batal/refund | Kasir mengajukan, pemilik menyetujui; refund tidak mengubah stok | M2 |

Anti-goal UX dari PRD v3.1: transaksi biasa maksimal 3 ketukan setelah produk ditemukan/ditambahkan sesuai desain interaksi final; jangan menambah konfirmasi yang tidak diperlukan.

### 8.3 Attendance Mobile

| ID | Kebutuhan | Kriteria penerimaan | Target |
|---|---|---|---|
| H1 | Jadwal manual oleh team leader | Histori jadwal tidak tertimpa | M3 |
| H2 | Check-in/out per jadwal | Duplikat ditolak database; satu check-in dan satu check-out per jadwal; banyak shift sehari diperbolehkan | Minimum untuk shift di M1; fitur lengkap M3 |
| H3 | Rekap hadir dan terlambat | Angka rekap cocok dengan data mentah | M3 |
| H4 | Shift kas butuh check-in | Override pemilik tercatat | Minimum M1; lengkap M3 |

PRD v3.1 menyatakan tanpa selfie/GPS di MVP. Jangan menambahkan pengumpulan lokasi atau foto tanpa keputusan baru dan analisis privasi.

### 8.4 Merchant Web dan Owner Dashboard Desktop

| ID | Kebutuhan | Kriteria penerimaan | Target |
|---|---|---|---|
| M1 | Outlet, karyawan, izin | Perubahan izin berlaku pada request berikutnya | Setup minimum M1; panel lengkap M3 |
| M2 | Produk, bahan, stok, opname | Selisih opname berstatus `pending_review` | M2/M3 |
| M3 | Laporan penjualan, kas, stok, kehadiran; ekspor CSV | Total laporan cocok dengan transaksi/data sumber | M3 |
| M4 | Persetujuan batal/refund | Tercatat siapa menyetujui dan kapan | M3 |
| D1 | Owner Dashboard dapat diinstal | Build Windows/macOS/Linux menggunakan workflow UI panel yang sama | M3 |
| D2 | Owner Dashboard dapat dibuka melalui browser | Fitur sesuai permission dan responsive | Setup minimum M1; lengkap M3 |

### 8.5 Landing dan Super Admin

| ID | Kebutuhan | Kriteria penerimaan | Target |
|---|---|---|---|
| W1 | Landing Nuvora: fitur, harga, unduhan, kontak | Web statis; target muat di bawah 3 detik pada koneksi 4G yang diuji | M3 |
| S1 | Tenant/pengguna: cari, suspend, reset | Setiap aksi masuk audit log | M4 |
| S2 | Paket/langganan/masa aktif/riwayat | Perubahan tercatat | M4 |
| S3 | Metrik bisnis tenant aktif dan transaksi/hari | Angka cocok dengan data sumber | M4 |
| S4 | Kesehatan API, gagal sinkron, status backup | Status backup terakhir terlihat | M4 |
| S5 | Akses data tenant read-only | Wajib 2FA, alasan tertulis, nomor HP disamarkan | M4 |
| S6 | Feature flag, versi minimum, pengumuman | Setiap perubahan tercatat | M4 |
| S7 | Audit log tidak dapat dihapus dari panel | Tidak tersedia endpoint delete untuk audit log | M4 |
| T1 | Landing toko merchant | Hanya produk yang diizinkan pemilik menjadi publik | Fase 2 |

---

## 9. Kebutuhan non-fungsional dan keamanan

### 9.1 Keamanan

- RLS aktif pada semua tabel bisnis yang terekspos.
- Uji akses lintas tenant dan per role pada database dan API.
- Semua operasi bisnis melewati `/api/v2/*`.
- Service-role key hanya di server; tidak pernah masuk aplikasi desktop, mobile, atau browser.
- Secret hanya di secret manager/environment server; tidak di repository, build log, prompt, screenshot, atau pesan error.
- Validasi input di batas API; query parameterized.
- Otorisasi object-level untuk setiap operasi bisnis.
- Audit log untuk aktivitas sensitif: perubahan izin, persetujuan refund, perubahan paket, suspend tenant, akses data pelanggan.
- Rate limit untuk login dan operasi yang rentan abuse.
- PIN/password di-hash dan sesi dapat dicabut.
- Data absensi dikumpulkan seperlunya sesuai UU PDP 27/2022; tanpa selfie/GPS di MVP menurut PRD v3.1.

### 9.2 Data lokal POS

- Database lokal harus persisten dan tahan restart aplikasi.
- Tulis record penjualan dan outbox secara atomik.
- Sediakan migrasi skema lokal yang dapat diuji dan pemulihan jika migrasi gagal.
- Evaluasi enkripsi at-rest dan manajemen kunci per OS; jangan menganggap file SQLite biasa otomatis terenkripsi.
- Jangan simpan service-role secret, credential server, atau token jangka panjang yang memberi akses luas di database lokal.
- Tentukan kebijakan backup/restore perangkat lokal dan penghapusan data saat perangkat dicabut.

### 9.3 Backup dan operasi

- Backup harian di luar server utama.
- Restore diuji sebelum pelanggan nyata menggunakan sistem.
- Monitoring kesehatan API, antrean sync tertunda/gagal, dan status backup.
- VPS InstaBox yang saat ini dipakai untuk development tetap dianggap sandbox; production hosting diputuskan terpisah.

### 9.4 Performa dan UX

- Aktivasi awal: pengguna dapat mencetak transaksi pertama dalam target 15 menit (ukuran sukses PRD v3.1).
- UI POS mendahulukan keterbacaan, tombol besar, status transaksi jelas, dan alur singkat.
- Owner Dashboard dapat menampilkan ringkasan utama tanpa memaksa pengguna memahami istilah akuntansi.
- Seluruh status offline/sync harus terlihat dalam bahasa Indonesia sehari-hari.
- Error tidak menampilkan stack trace, nama tabel, query, atau detail internal.

---

## 10. Aturan bisnis yang diwarisi dari PRD v3.1 dan AGENTS.md

Aturan berikut tetap mengikat sampai Farid mengubahnya secara eksplisit:

1. Shift kas hanya dibuka setelah check-in, dengan override pemilik yang tercatat.
2. Stok boleh negatif dan ditandai untuk diperiksa pemilik.
3. Stok kurang membutuhkan konfirmasi dapur; saat offline, konfirmasi dapat menyusul ketika online.
4. QRIS manual yang belum terverifikasi tidak mengurangi stok.
5. Batal/refund diajukan kasir dan disetujui pemilik.
6. Refund tidak mengubah stok, sesuai keputusan dalam AGENTS.md.
7. Stok dan kas menggunakan ledger append-only.
8. Idempotency wajib menyertakan outlet, actor, operation, key, dan request hash.
9. Meal karyawan Rp10.000 atau tarif yang ditetapkan pemilik; bahan dicatat di ledger.
10. Payroll tidak menghitung nominal final sebelum formula disetujui pemilik.
11. Absensi: satu check-in dan satu check-out per jadwal; banyak shift sehari diperbolehkan.
12. Istilah UI: “uang di laci”, “barang hampir habis”, dan “Masuk kerja”.
13. Migration F2 yang sudah ada tidak boleh diedit; perubahan skema harus melalui migration baru.
14. Tidak ada akses database bisnis dari client menggunakan service-role key.

---

## 11. Paket dan strategi harga

PRD v3.1 mencantumkan:

- Gratis: 1 outlet, 2 pengguna, struk tanpa watermark, kasir desktop, absensi dasar.
- Pro: Rp399.000/tahun, 10 pengguna, bahan baku/HPP, laporan lengkap, ekspor.

Angka tersebut dicatat sebagai **rancangan harga dalam PRD v3.1**, bukan harga final yang sudah tervalidasi dengan biaya server, dukungan, printer, signing, dan akuisisi pengguna. Tujuan Farid adalah lebih murah daripada Kasir Pintar untuk kebutuhan sebanding.

Sebelum harga dipublikasikan, hitung total cost per tenant dan uji kemauan membayar pada pilot. Bandingkan bundle fitur sebanding, bukan hanya harga paket dasar.

---

## 12. Roadmap yang disesuaikan dengan keputusan terbaru

Roadmap ini mengubah urutan PRD v3.1 hanya pada titik yang diperlukan oleh keputusan desktop-both, full offline POS, mobile attendance, dan satu ekosistem. Status tiap item tetap perlu dibuktikan di repository.

| Fase | Hasil | Batas utama | Selesai jika |
|---|---|---|---|
| M0 — Product/technical proof | PRD dan arsitektur disepakati; audit sumber frontend/F2; spike Tauri, SQLite, printer, dan offline sync | Tidak membangun fitur produk penuh | Keputusan stack/API dan bukti printer + outbox/sync tersedia; blocker ditandai |
| M1 — POS foundation | POS desktop, login/PIN, shift, kas, transaksi tunai, struk, local DB/outbox, sync dasar; attendance check-in minimum untuk aturan shift; setup usaha minimum di web | Tidak termasuk seluruh modul vertikal atau Super Admin | POS bisa dipakai pilot; transaksi online/offline tidak hilang/dobel; cetak diuji pada 2 model printer; satu usaha memakai 7 hari berturut-turut |
| M2 — Inventory and operational controls | Stok ledger, resep/bahan, HPP, konfirmasi stok kurang, meal, refund approval, penguatan konflik sync | Tidak termasuk payroll nominal final, automated QRIS | Acceptance test P5/P6/P9/P10 PASS dan stok konsisten |
| M3 — Connected ecosystem | Attendance mobile lengkap, Merchant Web lengkap, Owner Dashboard desktop installer, laporan, ekspor, landing Nuvora | Bukan Super Admin platform | 3 pedagang menggunakan sistem 14 hari; alur izin dan lintas aplikasi konsisten |
| M4 — Platform operations | Super Admin, subscription, audit, monitoring, backup | Akses data tenant sangat dibatasi | 1 pedagang membayar; backup restore diuji; tindakan admin diaudit |
| M5/Fase 2 | Signing/distribusi resmi, landing toko, modul vertikal tambahan, multi-outlet lanjutan | Berdasarkan kebutuhan dan biaya yang nyata | Ada permintaan pengguna dan biaya operasional telah dihitung |

### Dependencies yang harus diselesaikan sebelum M1

- Aturan shift bergantung pada check-in. Karena aplikasi Attendance penuh sebelumnya ditempatkan di M3, minimum check-in/out perlu dimajukan ke M1 atau aturan shift perlu diubah secara eksplisit oleh Farid. Draft ini memilih opsi rekomendasi: **check-in/out minimum masuk M1, sedangkan jadwal, rekap lengkap, dan workflow lanjutan tetap M3**.
- Offline penuh memengaruhi model data dan transaksi; P7 dimajukan dari M2 ke M1.
- Desktop Owner Dashboard memerlukan Merchant Web. Bangun satu web panel, lalu kemas sebagai desktop setelah alur panel stabil.
- Printer dan sinkron offline harus dibuktikan lewat spike sebelum POS diperlakukan siap rilis.

---

## 13. Ukuran sukses

Warisi ukuran pada PRD v3.1, dengan tambahan ukuran offline:

- Aktivasi: struk/transaksi pertama dalam 15 menit.
- Retensi: minimal separuh pilot masih bertransaksi pada hari ke-30.
- Kemauan membayar: minimal 3 dari 10 pilot bersedia membayar; bila kurang, hentikan penambahan fitur dan evaluasi segmen/masalah.
- Offline: 50 transaksi tunai offline tersinkron tanpa kehilangan atau duplikasi.
- Printer: cetak struk berhasil pada minimal dua model printer fisik yang ditentukan dalam test matrix.
- Keamanan: tidak ada akses lintas tenant pada test suite; seluruh endpoint sensitif memeriksa permission di server.
- Ekosistem: akun, tenant, outlet, dan permission yang sama berlaku konsisten pada POS, web, dashboard desktop, dan Attendance.

---

## 14. PENDING_OWNER_DECISION

| ID | Keputusan yang belum final | Mengapa penting |
|---|---|---|
| D1 | Segmen pilot pertama walau pasar target semua UMKM | Menentukan acceptance test dan urutan modul vertikal |
| D2 | Offline multi-device melalui LAN/local hub diperlukan atau tidak | Mengubah arsitektur distribusi data saat beberapa kasir offline bersamaan |
| D3 | Kebijakan login pertama, sesi expired, revoked session, dan lama cache izin/katalog saat offline | Menentukan keamanan dan kelangsungan transaksi saat outage |
| D4 | QRIS manual boleh dibuat ketika POS offline atau harus menunggu online | Menghindari klaim pembayaran sukses yang tidak terverifikasi |
| D5 | Enkripsi database lokal, backup lokal, dan prosedur kehilangan perangkat | Melindungi transaksi dan data pelanggan di perangkat |
| D6 | API runtime: Supabase Edge Functions atau service TypeScript tersendiri | Menentukan hosting, secrets, deployment, observability, dan batas layanan |
| D7 | Apakah Owner Dashboard desktop harus menjadi installer terpisah dari POS | Menentukan packaging dan identitas aplikasi, bukan kebutuhan panel web |
| D8 | Urutan vertikal retail, FnB, laundry, jasa | Menentukan modul lanjutan setelah POS inti |
| D9 | Harga final Free/Pro setelah unit economics dan pilot | Mencegah harga jual di bawah biaya dukungan/infrastruktur |
| D10 | Nama/domain production dan strategi signing/distribusi | Diperlukan sebelum peluncuran publik |

---

## 15. Hal yang jangan dilakukan agent tanpa instruksi

- Jangan mulai landing page sebelum alur produk, fitur, dan harga yang benar-benar siap dijual disepakati.
- Jangan membuat absensi sebagai sistem terpisah dengan database/identitas sendiri.
- Jangan membuat POS dan dashboard owner menjadi satu UI yang membingungkan peran kasir dan pemilik.
- Jangan mengimplementasikan POS mobile sebagai target MVP.
- Jangan mengklaim offline penuh hanya karena transaksi dapat disimpan sementara di memory; data harus persisten dan diuji setelah restart.
- Jangan menambah fitur vertikal yang belum tertulis/diotorisasi.
- Jangan mengubah migration F2, branch F2, PR #2, atau data produksi tanpa izin.
- Jangan deploy production dari VPS development.
- Jangan mengganti framework, database, atau provider hanya karena preferensi agent.

---

## 16. Sumber dokumen dan dasar teknis

### Sumber proyek

- `nuvora-kit/README.md` v3.1.
- `nuvora-kit/AGENTS.md`.
- `nuvora-kit/docs/PRD.md` v3.1.
- `nuvora-kit/docs/FITUR.md` v3.1.
- `nuvora-kit/docs/plans/2026-12-15-login-error-flow.md`.
- `nuvora-kit/docs/prompts/02-spike-pos.md`.
- Keputusan pemilik dalam percakapan 15 Desember 2026: desktop = POS + Owner Dashboard; offline = transaksi lokal dan auto-sync; mobile = attendance; cakupan = ecosystem; pasar = semua UMKM.

### Dokumentasi teknis resmi yang diperiksa

- Tauri 2 architecture and platforms: https://v2.tauri.app/blog/tauri-20/
- Tauri SQL plugin and supported platforms: https://v2.tauri.app/plugin/sql/
- Expo platform overview: https://docs.expo.dev/
- Expo SQLite: https://docs.expo.dev/versions/latest/sdk/sqlite/

---

## 17. Catatan persetujuan

Dokumen ini adalah draft arsitektur dan PRD v0.2 yang menerjemahkan keputusan visi Farid. Bagian “Keputusan pemilik yang sudah dikonfirmasi” dapat diperlakukan sebagai keputusan produk. Rekomendasi teknis tetap perlu dibuktikan dengan spike dan audit repository. Item pada bagian `PENDING_OWNER_DECISION` tidak boleh dianggap disetujui.
