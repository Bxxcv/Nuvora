# Nuvora — Diagram Sistem dan Alur (Mermaid)

Tanggal: 20 Desember 2026 · Pemilik: Muhammad Farid
Sumber: `AGENTS.md`, `docs/PRD.md` (v3.1), `docs/PRD_Nuvora_v0.2.md`, `docs/FITUR.md`, `docs/FITUR-MVP.md`, `docs/NUVORA_ARSITEKTUR_v0.2.md`, `STATUS.md`, migration `supabase/migrations/`, source `apps/*`.

Legenda status: **[ADA]** ada di repo dan build lolos · **[RENCANA]** target PRD, belum ada di repo · **[BELUM DIVERIFIKASI]** belum ada bukti segar

> Catatan akurasi: di repo saat ini ada 5 aplikasi (`apps/web`, `apps/admin`, `apps/panel`, `apps/landing`, `apps/absensi`). Aplikasi desktop Tauri, `/api/v2/*` sebagai lapisan API umum, dan Landing Toko belum ada. Diagram di bawah membedakan kondisi nyata dan target.

---

## 1. Peta aplikasi dan pengguna

```mermaid
flowchart TB
  subgraph Pengguna
    P["Pemilik"]
    K["Karyawan"]
    SA["Super Admin (Farid)"]
    CAL["Calon pelanggan"]
    PEM["Pembeli toko"]
  end

  subgraph Aplikasi["Aplikasi Nuvora"]
    WEB["apps/web<br/>POS + Dashboard Merchant [ADA]"]
    PANEL["apps/panel<br/>Panel Merchant [ADA]"]
    ABS["apps/absensi<br/>Ruang Karyawan (Expo) [ADA]"]
    ADM["apps/admin<br/>Super Admin [ADA]"]
    LAND["apps/landing<br/>Landing publik [ADA]"]
    TOKO["Landing Toko per merchant [RENCANA / Fase 2]"]
    POSD["POS Desktop (Tauri) [RENCANA]"]
    OWD["Owner Dashboard Desktop (Tauri) [RENCANA]"]
  end

  P --> WEB
  P --> PANEL
  P --> OWD
  K --> WEB
  K --> ABS
  K --> POSD
  SA --> ADM
  CAL --> LAND
  PEM --> TOKO

  subgraph Roles["Role di layar"]
    R1["Pemilik"]
    R2["Karyawan"]
    R3["Super Admin"]
  end
  R1 -.-> P
  R2 -.-> K
  R3 -.-> SA
```

Manager, team leader, kasir, dapur bukan role baru di layar: itu paket izin yang diberikan pemilik per orang.

## 2. Arsitektur runtime (kondisi nyata sekarang)

```mermaid
flowchart LR
  subgraph Klien
    WEB["apps/web<br/>React + Vite + PWA"]
    PANEL["apps/panel<br/>React + Vite"]
    ABS["apps/absensi<br/>Expo React Native"]
    ADM["apps/admin<br/>React + Vite"]
    LAND["apps/landing<br/>React + Vite"]
  end

  subgraph Server["Server"]
    ADMINAPI["/api/admin<br/>Vercel serverless<br/>service-role di server"]
    LEADAPI["/api/v2/landing/leads<br/>Vercel serverless"]
  end

  subgraph Supabase["Supabase hosted"]
    AUTH["Auth + sesi"]
    PG[("PostgreSQL")]
    RLS["RLS per tenant"]
    RPC["RPC / fungsi bisnis"]
  end

  WEB --> AUTH
  WEB --> RPC
  PANEL --> AUTH
  PANEL --> RPC
  ABS --> AUTH
  ABS --> RPC
  ADM --> ADMINAPI
  ADMINAPI --> PG
  LAND --> LEADAPI
  LEADAPI --> PG
  RPC --> RLS
  RLS --> PG
  AUTH --> PG
```

Aturan keras: service-role key hanya di server (`/api/admin`), tidak pernah di klien. Target PRD: semua operasi bisnis lewat `/api/v2/*`; kondisi sekarang web/panel memakai Supabase JS + RPC ber-RLS, dan itu tercatat sebagai deviasi.

## 3. Zona kepercayaan dan keamanan

```mermaid
flowchart TB
  subgraph Z1["Zona 1: Klien (tidak dipercaya)"]
    C1["POS web, panel, absensi, admin UI, landing"]
  end
  subgraph Z2["Zona 2: Server aplikasi"]
    S1["/api/admin (service role)"]
    S2["/api/v2/landing/leads"]
  end
  subgraph Z3["Zona 3: Database"]
    D1[("PostgreSQL")]
    D2["RLS + policy per tenant"]
    D3["Ledger stok & kas (append-only)"]
    D4["Audit log platform"]
  end
  C1 -- "JWT pengguna + anon key" --> D1
  C1 --> S1
  C1 --> S2
  S1 -- "service role (server saja)" --> D1
  S2 --> D1
  D2 --- D1
  D3 --- D1
  D4 --- D1
```

## 4. Peta root aplikasi (struktur repo)

```mermaid
flowchart LR
  ROOT["nuvora-kit"]
  ROOT --> APPS["apps/"]
  ROOT --> SUP["supabase/ (migration, tests)"]
  ROOT --> DOCS["docs/ (PRD, FITUR, arsitektur)"]
  ROOT --> PKG["packages/shared, packages/ui [RENCANA]"]
  ROOT --> REP["reports/ (hasil audit)"]
  APPS --> A1["web"]
  APPS --> A2["admin"]
  APPS --> A3["panel"]
  APPS --> A4["landing"]
  APPS --> A5["absensi"]
  SUP --> M["21 migration SQL"]
  SUP --> T["tests (run.sh butuh Docker)"]
```

---

## 5. Identitas, login, dan sesi

### 5.1 Login pemilik (email + password)

```mermaid
sequenceDiagram
  actor Pemilik
  participant WEB as POS / Panel
  participant AUTH as Supabase Auth
  participant DB as PostgreSQL (profiles, tenants)
  Pemilik->>WEB: Masukkan email + password
  WEB->>AUTH: signInWithPassword
  AUTH-->>WEB: Sesi + JWT
  WEB->>DB: Baca profil + tenant + paket
  DB-->>WEB: Data profil / outlet / paket
  alt Akun/tenant normal
    WEB-->>Pemilik: Dashboard
  else Suspend / banned / expired / maintenance
    WEB-->>Pemilik: Halaman akses ditolak + alasan + tombol keluar
  end
```

### 5.2 Login karyawan PIN di perangkat toko

```mermaid
sequenceDiagram
  actor Karyawan
  participant POS as Perangkat toko
  participant AUTH as Auth / Session
  Karyawan->>POS: Pilih nama
  Karyawan->>POS: Masukkan PIN
  POS->>AUTH: Verifikasi PIN
  alt PIN benar
    AUTH-->>POS: Sesi karyawan (izin sesuai paket)
    POS-->>Karyawan: Layar Kasir
  else PIN salah
    AUTH-->>POS: LOGIN-01
    POS-->>Karyawan: Pesan: apa gagal, penyebab, tombol, kode
  end
```

### 5.3 State sesi dan akses akun

```mermaid
stateDiagram-v2
  [*] --> BelumLogin
  BelumLogin --> Aktif: Login berhasil
  Aktif --> TerkunciSementara: 5 kali salah (LOGIN-02)
  TerkunciSementara --> Aktif: 5 menit lalu kredensial benar
  Aktif --> SesiLamaDitutup: Login baru di perangkat lain (LOGIN-03)
  SesiLamaDitutup --> BelumLogin
  Aktif --> Ditangguhkan: Admin suspend akun/tenant
  Aktif --> Diblokir: Admin ban
  Aktif --> Kedaluwarsa: Masa aktif habis
  Aktif --> Pemeliharaan: Maintenance aktif
  Ditangguhkan --> Aktif: Admin aktifkan
  Diblokir --> Aktif: Admin aktifkan
  Kedaluwarsa --> Aktif: Perpanjangan
  Pemeliharaan --> Aktif: Maintenance selesai
  Aktif --> BelumLogin: Logout
```

Aturan: tanpa kunci IP; pasang ulang tidak mengunci akun; satu sesi aktif per akun.

### 5.4 Kontrak error (tiga bagian + kode)

```mermaid
flowchart TD
  E["Terjadi kegagalan"] --> F["Identifikasi kode"]
  F --> L{"Jenis?"}
  L -->|"Kredensial"| C1["LOGIN-01<br/>PIN/password salah"]
  L -->|"Terkunci"| C2["LOGIN-02<br/>Terkunci 5 menit"]
  L -->|"Sesi"| C3["LOGIN-03<br/>Sesi ditutup (login perangkat lain)"]
  L -->|"Sinkron"| C4["SYNC-01 koneksi/timeout<br/>SYNC-02 konflik server<br/>SYNC-03 respons tidak valid<br/>SYNC-04 alamat server ditolak"]
  L -->|"Lain"| C5["SYS-00 tak dikenal"]
  C1 --> U["Tampilan: apa gagal, penyebab sehari-hari, tombol langkah berikut, kode"]
  C2 --> U
  C3 --> U
  C4 --> U
  C5 --> U
```

---

## 6. Alur POS (apps/web)

### 6.1 Transaksi tunai

```mermaid
sequenceDiagram
  actor Kasir
  participant POS as POS
  participant SRV as Supabase RPC
  participant DB as PostgreSQL
  Kasir->>POS: Pilih produk / cari / filter kategori
  POS->>POS: Masukkan ke keranjang, ubah qty
  POS->>POS: Subtotal, diskon, PPN, total
  Kasir->>POS: Isi uang diterima (atau "Uang pas")
  POS->>POS: Hitung kembalian / validasi uang kurang
  Kasir->>POS: Tekan Bayar
  POS->>SRV: Simpan transaksi (idempotency key + request hash)
  SRV->>DB: Validasi tenant/izin/stok, tulis transaksi + mutasi stok (atomik)
  DB-->>SRV: Hasil kanonis
  SRV-->>POS: ID transaksi
  POS-->>Kasir: Toast sukses + "Lihat & Cetak Struk" + "Transaksi baru"
```

### 6.2 QRIS manual (pending → verifikasi)

```mermaid
flowchart TD
  A["Kasir pilih QRIS"] --> B["Tampilkan QRIS toko"]
  B --> C["Kasir tekan Bayar"]
  C --> D["Transaksi dibuat: Menunggu Verifikasi QRIS"]
  D --> E["Stok TIDAK berkurang<br/>Laporan belum mencatat lunas"]
  E --> F{"Dana masuk?"}
  F -->|"Belum"| G["Tetap pending<br/>(aturan kedaluwarsa: PENDING_OWNER_DECISION)"]
  F -->|"Sudah, bukti diperiksa"| H["Kasir menekan Verifikasi"]
  H --> I["Transaksi lunas<br/>Stok berkurang satu kali"]
```

Aturan PRD: QRIS belum terverifikasi tidak memotong stok; pembayaran sukses = dasar pengurangan stok.

### 6.3 Transaksi offline dan sinkronisasi (target PRD; [RENCANA] untuk POS desktop)

```mermaid
sequenceDiagram
  participant POS as POS + SQLite lokal
  participant SYNC as Sync worker
  participant API as Server API
  participant DB as PostgreSQL
  POS->>POS: Kasir buat transaksi saat offline
  POS->>POS: Simpan transaksi + outbox (atomik, idempotency key)
  POS-->>POS: Status "Menunggu sinkronisasi", struk lokal bisa dicetak
  SYNC->>API: Kirim item outbox saat koneksi pulih
  API->>DB: Validasi tenant, actor, izin, payload hash
  DB-->>API: Terapkan atomik / tolak konflik
  API-->>SYNC: ACK + ID kanonis
  SYNC-->>POS: Status "Tersinkron"
  API-->>POS: Jika konflik: "Perlu diperiksa" (data lokal tetap)
```

### 6.4 Status sinkronisasi

```mermaid
stateDiagram-v2
  [*] --> LokalTersimpan
  LokalTersimpan --> MenungguSinkronisasi
  MenungguSinkronisasi --> SedangSinkron: koneksi tersedia
  SedangSinkron --> Tersinkron: server ACK
  SedangSinkron --> GagalCobaLagi: gangguan jaringan
  GagalCobaLagi --> SedangSinkron: coba lagi
  SedangSinkron --> PerluDiperiksa: konflik / ditolak aturan
  PerluDiperiksa --> Tersinkron: pemilik meninjau
```

### 6.5 Idempotency (anti transaksi ganda)

```mermaid
sequenceDiagram
  participant K as Klien
  participant S as Server
  participant D as DB
  K->>S: Request A (outlet, actor, operation, key, hash)
  S->>D: Cari key
  alt Key belum ada
    D-->>S: Kosong
    S->>D: Simpan hasil + key (atomik)
    S-->>K: Sukses
  else Key sudah ada, hash sama
    S-->>K: Kembalikan hasil lama (tanpa tulis baru)
  else Key sudah ada, hash beda
    S-->>K: Tolak (konflik)
  end
```

### 6.6 Ledger stok (append-only)

```mermaid
flowchart LR
  subgraph Sumber["Sumber mutasi"]
    S1["Penjualan lunas"]
    S2["Restok"]
    S3["Stok opname"]
    S4["Koreksi / penyesuaian"]
    S5["Meal karyawan (bahan)"]
  end
  S1 --> L[("stock_movements<br/>append-only<br/>reason, saldo sebelum/sesudah, aktor, key")]
  S2 --> L
  S3 --> L
  S4 --> L
  S5 --> L
  L --> B["Saldo stok diturunkan dari ledger"]
  B --> UI["Layar Stok: aman / menipis / habis"]
  L -. "tidak boleh" .-> X["UPDATE / DELETE baris lama"]
```

### 6.7 Shift kas dan "uang di laci"

```mermaid
sequenceDiagram
  actor Kasir
  actor Pemilik
  participant ABS as Absensi
  participant POS as POS
  participant DB as DB
  Kasir->>ABS: "Masuk kerja" (check-in)
  ABS-->>POS: Check-in tercatat
  alt Tanpa check-in
    POS-->>Kasir: Shift ditolak
    Pemilik->>POS: Override pemilik (tercatat)
  end
  Kasir->>POS: Buka shift + kas awal
  Kasir->>POS: Transaksi, kas masuk/keluar
  Kasir->>POS: Tutup shift, hitung uang di laci
  POS-->>Kasir: Selisih (lebih/kurang)
  POS-->>Pemilik: Selisih besar ditandai untuk ditinjau
```

### 6.8 Batal / refund

```mermaid
sequenceDiagram
  actor Kasir
  actor Pemilik
  participant POS as POS
  participant DB as DB
  Kasir->>POS: Ajukan batal/refund transaksi
  POS->>DB: Simpan pengajuan (status menunggu)
  Pemilik->>POS: Setujui / tolak
  alt Disetujui
    POS->>DB: Catat persetujuan (siapa, kapan)
    DB-->>POS: Refund tercatat, stok TIDAK berubah
  else Ditolak
    DB-->>POS: Transaksi tetap
  end
```

### 6.9 Meal karyawan

```mermaid
flowchart TD
  A["Karyawan ambil meal"] --> B["Nominal Rp10.000 atau tarif pemilik"]
  B --> C["Bahan tercatat di ledger"]
  C --> D["Muncul di rekap"]
  D --> E["Payroll nominal final: PENDING_OWNER_DECISION (formula belum disetujui)"]
```

---

## 7. Absensi (apps/absensi)

```mermaid
flowchart TD
  subgraph Jadwal
    J1["Team leader membuat jadwal manual"] --> J2[("attendance_schedules")]
    J2 --> J3[("attendance_schedule_history<br/>histori tidak tertimpa")]
  end
  subgraph Harian
    H1["Karyawan buka Ruang Karyawan"] --> H2["Check-in per jadwal"]
    H2 --> H3["Check-out per jadwal"]
    H3 --> H4["Rekap hadir + telat"]
  end
  J2 --> H2
  H4 --> R1["Pemilik: rekap kehadiran"]
  H2 --> S1["Shift kas POS butuh check-in"]
  S1 --> S2["Override pemilik tercatat"]
```

Aturan: satu check-in dan satu check-out per jadwal; banyak shift sehari boleh; duplikat ditolak database; tanpa selfie/GPS di MVP (data pribadi UU PDP 27/2022).

---

## 8. Panel Merchant (apps/panel + apps/web)

```mermaid
flowchart LR
  subgraph Panel["Panel Merchant"]
    M1["Outlet, karyawan, izin"]
    M2["Produk, bahan, stok, opname"]
    M3["Laporan: penjualan, kas, stok, kehadiran + ekspor"]
    M4["Persetujuan batal/refund"]
  end
  M1 --> P1["Izin berlaku di request berikutnya<br/>(server tetap memeriksa)"]
  M2 --> P2["Selisih opname: pending_review"]
  M3 --> P3["Total laporan = total transaksi sumber"]
  M4 --> P4["Tercatat siapa menyetujui"]
```

## 9. Super Admin (apps/admin)

### 9.1 Modul dan permission

```mermaid
flowchart TB
  L["Login admin (email/password)"] --> G{"Punya izin?"}
  G -->|"Ya"| MOD["Modul sesuai permission"]
  G -->|"Tidak"| DEN["Akses modul ditolak + pesan"]
  MOD --> R["ringkasan"]
  MOD --> U["usaha"]
  MOD --> PG["pengguna"]
  MOD --> LG["langganan"]
  MOD --> KM["komisi"]
  MOD --> AU["audit"]
  MOD --> FL["flag"]
  MOD --> SI["sistem"]
  MOD --> PS["pengaturan"]
  MOD --> AD["admin/operator"]
  MOD --> LP["laporan"]
  SA["Super Admin"] -->|"semua modul"| MOD
```

### 9.2 Lifecycle tenant

```mermaid
stateDiagram-v2
  [*] --> Aktif
  Aktif --> Ditangguhkan: suspend
  Ditangguhkan --> Aktif: aktifkan
  Aktif --> Diblokir: ban
  Diblokir --> Aktif: aktifkan
  Aktif --> Kedaluwarsa: masa aktif habis
  Kedaluwarsa --> Aktif: perpanjangan
  Aktif --> Maintenance: mode pemeliharaan
  Maintenance --> Aktif: selesai
```

### 9.3 Langganan, pembayaran, pajak, komisi

```mermaid
flowchart LR
  T["Tenant"] --> S[("subscriptions<br/>paket, masa aktif, riwayat")]
  T --> P[("payments")]
  S --> F{"Paket"}
  F --> G["Gratis: 1 outlet, 2 pengguna, absensi dasar"]
  F --> PR["Pro: Rp399.000/tahun<br/>10 pengguna, HPP, laporan lengkap, ekspor"]
  P --> PPN[("ppn_history")]
  P --> KOM[("commission_configs / commission_reports")]
  S --> SA["Super Admin: ubah status + audit log"]
```

### 9.4 Audit log dan feature flag

```mermaid
sequenceDiagram
  actor Admin
  participant API as /api/admin
  participant DB as PostgreSQL
  Admin->>API: Aksi sensitif (suspend, ubah paket, akses data)
  API->>DB: Validasi sesi admin + permission
  API->>DB: Terapkan perubahan
  API->>DB: Tulis audit log (tidak bisa dihapus dari panel)
  API-->>Admin: Hasil
  Admin->>API: Ubah feature flag / pengumuman
  API->>DB: Simpan + audit
  DB-->>API: Flag dipakai aplikasi tenant
```

## 10. Support chat

```mermaid
sequenceDiagram
  actor U as Pengguna tenant
  participant APP as Web / Panel / Admin
  participant DB as support_messages
  actor A as Admin
  U->>APP: Kirim pesan (+ lampiran)
  APP->>DB: Simpan (tenant-scoped)
  A->>DB: Baca inbox tenant
  A-->>U: Balasan
  Note over APP,DB: Lampiran via signed URL,<br/>bukan file publik
```

## 11. Landing publik dan lead

```mermaid
flowchart TD
  V["Pengunjung"] --> F["Form minat / pertanyaan"]
  F --> V1{"Validasi"}
  V1 -->|"Gagal"| E["Pesan error + perbaikan"]
  V1 -->|"Lolos"| API["POST /api/v2/landing/leads"]
  API --> DB[("landing_leads")]
  DB --> R["Respons + access_key"]
  R --> C["Halaman konfirmasi"]
  C --> ED["Ubah/hapus data via id + access_key"]
  D["Demo interaktif POS/Absensi"] --> V
```

Catatan hasil audit: di dev server Vite endpoint ini tidak tersedia (POST 404), jadi alur sukses hanya bisa diuji di deployment Vercel.

## 12. Model data inti (hanya relasi yang terbukti dari constraint)

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "user_id"
  TENANTS ||--o{ PROFILES : "tenant_id"
  TENANTS ||--o{ CATEGORIES : "tenant_id"
  TENANTS ||--o{ PRODUCTS : "tenant_id"
  TENANTS ||--o{ CUSTOMERS : "tenant_id"
  TENANTS ||--o{ TRANSACTIONS : "tenant_id"
  TENANTS ||--o{ STOCK_MOVEMENTS : "tenant_id"
  TENANTS ||--o{ SETTINGS : "tenant_id"
  TENANTS ||--o{ SUBSCRIPTIONS : "tenant_id"
  TENANTS ||--o{ PAYMENTS : "tenant_id"
  TENANTS ||--o{ SUPPORT_MESSAGES : "tenant_id"
  TENANTS ||--o{ ATTENDANCE_SCHEDULES : "tenant_id"
  ATTENDANCE_SCHEDULES ||--o{ ATTENDANCE_EVENTS : "schedule_id"
  ATTENDANCE_SCHEDULES ||--o{ ATTENDANCE_SCHEDULE_HISTORY : "schedule_id"
  PLATFORM_ADMINS ||--o{ ADMIN_SESSIONS : "admin_id"

  PROFILES {
    uuid user_id PK
    uuid tenant_id FK
  }
  TENANTS {
    uuid id PK
  }
  PRODUCTS {
    uuid id PK
    uuid tenant_id FK
  }
  TRANSACTIONS {
    uuid id PK
    uuid tenant_id FK
  }
  STOCK_MOVEMENTS {
    uuid id PK
    uuid tenant_id FK
  }
  ATTENDANCE_SCHEDULES {
    uuid id PK
    uuid tenant_id FK
  }
  ATTENDANCE_EVENTS {
    uuid id PK
    uuid schedule_id FK
    uuid employee_id FK
  }
```

Tabel lain yang ada di migration: `operation_idempotency`, `daily_metrics`, `feature_flags`, `announcements`, `notifications`, `platform_admins`, `admin_sessions`, `platform_audit_logs`, `platform_settings`, `ppn_history`, `commission_configs`, `commission_reports`, `system_health`, `tenant_admin_meta`, `tenant_notes`, `tenant_user_admin`, `tenant_user_login_history`, `attendance_schedule_history`.

## 13. Paket Gratis vs Pro

```mermaid
flowchart TB
  subgraph Gratis["Paket Gratis"]
    G1["1 outlet"]
    G2["2 pengguna"]
    G3["Struk tanpa watermark"]
    G4["Kasir desktop/web"]
    G5["Absensi dasar"]
  end
  subgraph Pro["Pro Rp399.000/tahun (hipotesis harga)"]
    P1["10 pengguna"]
    P2["Bahan baku / HPP"]
    P3["Laporan lengkap"]
    P4["Ekspor CSV"]
    P5["Absensi lanjutan"]
  end
  Gratis -->|"Upgrade"| Pro
  Pro -->|"Downgrade"| Gratis
  N["Catatan: harga final menunggu unit economics + pilot<br/>(PENDING_OWNER_DECISION D9)"]
```

## 14. Roadmap PRD (target, bukan status implementasi)

```mermaid
flowchart LR
  M0["M0 Audit repo, F2, frontend, Expo, panel<br/>wawancara 10 pedagang"] --> M1["M1 POS: login, shift, tunai, struk<br/>1 warung pakai 7 hari"]
  M1 --> M2["M2 Offline, stok, resep, QRIS manual<br/>build CI semua platform"]
  M2 --> M3["M3 Absensi, Panel Merchant, Landing<br/>3 pedagang pakai 14 hari"]
  M3 --> M4["M4 Super Admin, langganan, backup<br/>1 pedagang membayar"]
  M4 --> M5["M5 Signing/distribusi resmi, Landing Toko<br/>jika ada permintaan nyata"]
```

Status repo 20 Des 2026: web, admin, panel, landing, dan absensi (H1-H3) ada dan build lolos; POS desktop Tauri, offline penuh, QRIS di POS desktop, dan Landing Toko belum ada. Klaim milestone tetap mengikuti bukti, bukan diagram ini.

## 15. Aturan bisnis yang harus selalu tampil di UI

```mermaid
mindmap
  root((Aturan Nuvora))
    Uang
      Ledger append-only
      Selisih opname pending review
      Refund tidak mengubah stok
    Stok
      Boleh negatif dan ditandai
      Stok kurang butuh konfirmasi dapur
      QRIS belum verifikasi tidak potong stok
    Orang
      Shift kas butuh check-in
      Override pemilik tercatat
      Satu check-in/check-out per jadwal
    Akses
      Dua role: Pemilik dan Karyawan
      Server selalu memeriksa izin
      Service-role hanya di server
```
