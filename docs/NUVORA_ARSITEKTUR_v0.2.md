# Nuvora — Architecture Blueprint v0.2

**Tanggal:** 15 Desember 2026  
**Status:** Blueprint kandidat berdasarkan keputusan Farid; bukan implementasi final.

> **Status implementasi (20 Des 2026):** yang berjalan saat ini adalah `apps/web` (POS PWA berbasis browser) dan `apps/admin` (Super Admin web) dengan Supabase; belum ada aplikasi desktop Tauri, mobile Expo, absensi, landing, atau toko. Kesenjangan arsitektur (termasuk `/api/v2/*`) dan status aktual ada di `STATUS.md`.

## 1. Bentuk produk

| Produk | Bentuk distribusi | OS/platform | Tujuan |
|---|---|---|---|
| Nuvora POS | Aplikasi desktop terinstal | Windows, macOS, Linux | Transaksi, shift, printer, operasi offline |
| Nuvora Owner Dashboard | Aplikasi desktop terinstal + web | Windows, macOS, Linux + browser | Mengelola dan memantau usaha |
| Nuvora Attendance | Aplikasi mobile | Android, iOS | Check-in/out dan pengelolaan kehadiran |
| Nuvora Super Admin | Web internal | Browser, domain terpisah | Operasional platform oleh Farid/tim berizin |
| Nuvora Landing | Web publik | Browser | Informasi dan akuisisi pelanggan |

Owner Dashboard desktop dan web disarankan berbagi satu implementasi frontend. POS tetap aplikasi terpisah karena memiliki local database, outbox, printer, dan UX transaksi khusus.

## 2. Diagram sistem

```mermaid
flowchart TB
  subgraph EndUserApps[Apps untuk pelanggan]
    POS[Nuvora POS Desktop\nTauri candidate]
    OWEB[Merchant Web\nResponsive]
    ODESK[Owner Dashboard Desktop\nTauri wrapper]
    ATT[Attendance Mobile\nExpo candidate]
  end
  subgraph Internal[Platform internal]
    SA[Super Admin Web\nSeparate domain]
    LP[Public Landing]
  end
  subgraph LocalPOS[Local pada tiap perangkat POS]
    SQLITE[(SQLite local)]
    OUTBOX[Transaction outbox]
    PRINTER[Thermal printer]
    POS --> SQLITE
    POS --> OUTBOX
    POS --> PRINTER
  end
  API[Application API\n/api/v2/*]
  AUTH[Auth + session + permission]
  PG[(Hosted PostgreSQL)]
  SYNC[Sync processor + idempotency]
  OPS[Audit + metrics + backup]

  POS <--> API
  OWEB <--> API
  ODESK <--> API
  ATT <--> API
  SA <--> API
  API <--> AUTH
  API <--> PG
  API <--> SYNC
  SYNC <--> PG
  API --> OPS
  SYNC --> OPS
```

## 3. Pembagian tanggung jawab

### 3.1 Nuvora POS desktop

- Tauri shell untuk installer desktop.
- Web frontend TypeScript untuk UI kasir.
- SQLite local sebagai cache katalog, transaksi lokal, antrean outbox, dan metadata sync.
- Integrasi printer thermal dilakukan melalui spike per OS/model; jangan menganggap satu jalur print kompatibel dengan semua printer.
- Semua operasi cloud melalui `/api/v2/*`.
- POS tidak boleh membawa service-role key.

### 3.2 Owner Dashboard desktop + Merchant Web

- Satu frontend responsif.
- Web deployment untuk akses browser.
- Frontend build yang sama dapat dibungkus Tauri untuk aplikasi desktop.
- Dashboard owner menampilkan konfigurasi usaha, outlet, karyawan, katalog, stok, laporan, persetujuan dan status POS/sync.
- Tidak menggunakan local offline transaction engine milik POS; dashboard memerlukan koneksi untuk membaca data kanonis dan menyimpan pengaturan.

### 3.3 Attendance mobile

- Expo/TypeScript sebagai kandidat stack Android/iOS.
- Pengguna karyawan/team leader sesuai permission.
- Data attendance terhubung dengan employee, tenant, outlet, jadwal, dan shift.
- PRD v3.1 melarang selfie/GPS di MVP; tetap demikian sampai keputusan baru.
- Perilaku offline attendance belum menjadi bagian keputusan full offline dan perlu keputusan terpisah.

### 3.4 Backend

- PostgreSQL hosted melalui Supabase menjadi kandidat sesuai PRD v3.1.
- `/api/v2/*` adalah gerbang data bisnis.
- RLS tenant wajib aktif.
- Server memeriksa tenant, outlet, actor, permission, dan idempotency.
- API runtime belum final: Supabase Edge Functions vs service TypeScript/Node. Putuskan lewat ADR sebelum implementasi.

## 4. Offline POS: alur minimum

```mermaid
sequenceDiagram
  participant Cashier as Kasir
  participant POS as Nuvora POS
  participant DB as SQLite Lokal
  participant API as API Cloud
  participant PG as PostgreSQL

  Cashier->>POS: Buat transaksi saat offline
  POS->>DB: Simpan sale + outbox dalam satu transaksi lokal
  DB-->>POS: Tersimpan lokal
  POS-->>Cashier: Menunggu sinkronisasi
  Note over POS,API: Internet kembali
  POS->>API: Kirim transaksi + idempotency key + request hash
  API->>PG: Validasi dan insert atomik
  PG-->>API: ID kanonis / hasil yang sudah ada
  API-->>POS: ACK + status
  POS->>DB: Tandai tersinkron
  POS-->>Cashier: Tersinkron
```

### Aturan sync wajib

1. Satu transaksi lokal dan outbox disimpan atomik.
2. Idempotency key unik untuk konteks outlet, actor, operation, dan request hash.
3. Retry request tidak boleh membuat transaksi/ledger ganda.
4. Server menentukan harga, stok, permission, dan status kanonis saat sync.
5. Konflik tidak boleh di-overwrite diam-diam; pindahkan ke status `needs_review`.
6. Simpan outbox sampai server mengirim ACK yang valid.
7. Sediakan status bagi kasir: Lokal tersimpan, Menunggu sinkronisasi, Sedang sinkron, Tersinkron, Perlu diperiksa, Gagal—coba lagi.
8. Uji 50 transaksi offline, restart app, retry, dan koneksi putus di tengah pengiriman.

### Batas yang tidak boleh diasumsikan

- Tidak ada jaminan sinkronisasi antar dua POS yang sama-sama offline tanpa koneksi cloud atau LAN/local hub.
- Login awal dan provisioning perangkat diasumsikan membutuhkan internet sampai kebijakan offline auth disetujui.
- QRIS manual ketika offline belum diputuskan; aturan lama menyatakan QRIS belum terverifikasi tidak memotong stok.
- Offline tidak otomatis berlaku untuk Owner Dashboard dan Attendance.

## 5. Kandidat teknologi dan batas verifikasi

| Komponen | Kandidat | Bukti/hal yang harus diuji |
|---|---|---|
| Desktop shell | Tauri 2 | Dokumentasi menyebut binary desktop Windows/macOS/Linux; frontend berjalan pada WebView OS. Uji package, updater, printer, dan lifecycle. |
| Local DB desktop | SQLite via Tauri SQL plugin atau library lain | Plugin SQL Tauri mencantumkan dukungan Windows/Linux/macOS serta mobile; pilih setelah spike dan uji transaksi atomik, backup, migrasi, dan enkripsi. |
| Attendance | Expo + TypeScript | Dokumentasi Expo mendukung Android/iOS. Uji build perangkat nyata, notifikasi, dan lifecycle background. |
| Local DB Attendance | Belum dipilih | Full offline tidak berlaku otomatis untuk attendance. Jangan menambah library tanpa kebutuhan. |
| Cloud DB | Supabase hosted/PostgreSQL | Pertahankan kandidat v3.1; audit schema/F2 dan RLS sebelum implementasi. |
| API runtime | Pending | Putuskan Edge Functions atau service TypeScript/Node untuk `/api/v2/*`. |
| CI | GitHub Actions | Runner Windows/macOS/Linux untuk desktop builds; artifact perlu smoke test. |

Sumber resmi:
- https://v2.tauri.app/blog/tauri-20/
- https://v2.tauri.app/plugin/sql/
- https://docs.expo.dev/
- https://docs.expo.dev/versions/latest/sdk/sqlite/

## 6. Struktur repo target (kandidat)

Gunakan struktur existing setelah audit, jangan memindahkan file hanya agar sama dengan contoh.

```text
nuvora/
  apps/
    pos/          # Tauri POS Desktop + UI kasir + local sync
    panel/        # Merchant Web; dapat dibungkus sebagai Owner Dashboard desktop
    absensi/      # Expo Attendance Android/iOS
    admin/        # Super Admin web, domain terpisah
    landing/      # Website publik Nuvora
    toko/         # Landing toko, Fase 2
  packages/
    shared/       # tipe, kontrak API, validasi, permission, error codes
    ui/           # komponen UI bersama, bukan menyamakan workflow POS dan panel
  supabase/
    migrations/
    functions/    # hanya jika arsitektur API memilih Supabase Functions
  docs/
```

## 7. Keputusan teknis yang masih pending

- API runtime dan cara deployment production.
- Kebijakan offline auth, sesi revoked, cache izin/katalog, serta batas lama operasi tanpa server.
- QRIS manual ketika POS offline.
- Offline multi-device melalui LAN/local hub.
- Enkripsi SQLite/local backup/recovery ketika perangkat hilang.
- Cara final membungkus Owner Dashboard menjadi aplikasi desktop terpisah.
- Daftar printer target dan metode koneksi yang benar-benar diuji.
- Pilot vertical pertama untuk acceptance test.

## 8. Urutan proof sebelum implementasi penuh

1. Audit repository baru dan identifikasi frontend/F2 yang benar-benar akan dipakai.
2. Spike Tauri Desktop + SQLite: simpan transaksi lokal, tutup dan buka ulang app, pastikan data tetap ada.
3. Spike sync: kirim request dua kali dengan idempotency key yang sama, pastikan hanya satu transaksi di server.
4. Spike print: uji minimal dua printer nyata di OS target pertama.
5. Tentukan API runtime dan kebijakan offline auth.
6. Setelah spike lulus, implementasikan fondasi M1; jangan memulai landing page sebagai pengganti POS.

