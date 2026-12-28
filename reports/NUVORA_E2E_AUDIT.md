# NUVORA E2E AUDIT

Tanggal: 20 Desember 2026 · Auditor: opencode (sesi AI) · Pemilik proyek: Muhammad Farid
Status: **audit selesai, tidak ada perbaikan yang dilakukan** (sesuai batasan tugas).

## 1. Ringkasan kondisi

- Source Nuvora ada di mesin ini (`/public/nuvora-kit`) dan **ketiga aplikasi aktif dapat dijalankan**: `apps/web` (POS/Panel), `apps/admin` (Super Admin), `apps/landing`.
- Login akun demo **PASS** dan alur POS inti **PASS** di browser nyata (Playwright + Chromium): transaksi tunai, status QRIS manual, konsistensi stok, persistensi setelah reload.
- Build + lint + typecheck ketiga aplikasi **PASS**.
- Tidak ditemukan bug P0/P1/P2 pada lingkup yang diuji. Dua temuan P3 (landing 320px overflow, pesan validasi bahasa Inggris) dan beberapa item BLOCKED/NOT TESTED karena keterbatasan akun/environment.
- **Penyimpangan lingkungan**: mesin ini bukan VPS InstaBox seperti `docs/SERVER-AUDIT.md`. Ini lingkungan Linux aarch64 (Alpine 3.21 di atas mount Android), disk 48.7 GB dengan **hanya 2.1 GB bebas**, tanpa Docker/pnpm/Playwright/Chromium bawaan.

## 2. Versi source

| Item | Nilai |
|---|---|
| Path | `/public/nuvora-kit` |
| Remote | `https://github.com/Bxxcv/Nuvora.git` |
| Branch | `main` |
| HEAD | `d707024` docs: perbarui catatan branch landing |
| Commit | 15 |
| Untracked (13) | `.opencode/`, `Desain landing page/`, `api/`, `eslint.config.js`, `index.html`, `package.json`, `public/`, `src/`, `tsconfig*.json`, `vercel.json`, `vite.config.ts` |

Working tree **tidak identik** dengan isi git: aplikasi root (src/, index.html, package.json, vite.config.ts, dst.) belum di-track. Tidak dilakukan `git fetch/reset/clean/push` apa pun.

## 3. Lokasi workspace

- Source: `/public/nuvora-kit` (dipakai in-place, read-only untuk source).
- Workspace QA terisolasi: `/tmp/opencode/nuvora-qa` (skrip, env 600, artefak, hasil JSON).
- Laporan + artefak: `/public/nuvora-kit/reports/` dan `reports/artifacts/`.

**Kenapa tidak menyalin ke `/data/workspace/nuvora-e2e`?** Source sudah berada di VPS/mesin yang sama (tidak ada pemindahan antar mesin), disk hanya ~2.1 GB bebas, dan `du` tiga aplikasi ±720 MB (termasuk node_modules yang tidak boleh disalin). Duplikasi + instalasi ulang dependency berisiko menghabiskan disk. Ini penyimpangan terdokumentasi dari instruksi staging, bukan klaim pemindahan.

## 4. Kondisi lingkungan dan dependency

| Item | Aktual |
|---|---|
| OS/arsitektur | Alpine Linux 3.21.10, aarch64 (proot Android, hostname `localhost`) |
| CPU / RAM | 8 vCPU / 3.7 GB total (≈900 MB available) |
| Disk | 48.7 GB, 2.1 GB bebas saat mulai (96% terpakai) → 1.4 GB bebas setelah instalasi browser |
| Node / npm | v22.23.5 / 10.9.1 |
| pnpm / Docker | tidak tersedia |
| Git | 2.47.3 |
| Playwright | tidak ada → dipasang `@playwright/test` 1.66.1 di workspace QA |
| Chromium | tidak ada → dipasang `chromium 136.0.7103.113` via apk (`/usr/bin/chromium`) |
| Port saat mulai | tidak ada yang mendengarkan |
| Proses lain | tidak ada (dev server hanya yang dijalankan audit ini) |

Catatan getifaddrs: sandbox memblokir `os.networkInterfaces()` sehingga semua dev server dijalankan dengan `--host 127.0.0.1`.

## 5. Aplikasi yang berhasil dijalankan

| Aplikasi | Port | Status | Bukti |
|---|---|---|---|
| `apps/web` | 5173 | RUN, HTTP 200 | log dev + screenshot 01/02 |
| `apps/admin` | 5174 | RUN, HTTP 200 | log dev + screenshot 50 |
| `apps/landing` | 5175 | RUN, HTTP 200 | log dev + screenshot 60 |

Login demo (`E2E_DEMO_EMAIL`/`E2E_DEMO_PASSWORD` dari env rahasia): **PASS** — UI masuk ke dashboard "Kasir · demo", tenant demo, paket GRATIS.

## 6. Build dan lint

| Aplikasi | Build (`tsc -b && vite build`) | Lint |
|---|---|---|
| web | PASS (PWA precache 22 entri) | PASS |
| admin | PASS (peringatan chunk >500 kB) | PASS |
| landing | PASS | PASS |

`npm ci` **tidak dijalankan**: node_modules sudah ada dan berfungsi; reinstalasi ±700 MB berisiko penuh disk (prinsip "jangan mengulang setup yang berhasil"). Lockfile tersedia di ketiga aplikasi.

## 7. Route yang diuji

**POS web**: guard `#/kasir` tanpa login, Login, Ringkasan, Kasir, Transaksi, Produk, Stok, Pelanggan, Laporan, Chat Layanan, Pengaturan, responsive 320/390/768/1920.
**Admin**: Login, guard `/tenants` tanpa login, login dengan akun merchant (harus ditolak).
**Landing**: hero, anchor `#fitur/#solusi/#harga/#unduh/#faq`, modal demo, modal lead, responsive 320/390/768.

## 8. Hasil skenario E2E

### POS (PASS)
- Guard akses: tanpa login, `#/kasir` menampilkan form login, nav dashboard tidak terlihat.
- 9 halaman dimuat dengan data nyata; **0 console error, 0 request gagal, 0 respons HTTP ≥400** sepanjang run.
- Transaksi tunai uji: `TRX-261220-333F0A`, Air Mineral 600ml ×1, Rp 4.000, pelanggan `E2E-NUVORA-...`, status **Tersinkronisasi**.
- Stok konsisten dengan ledger: 80 → **79** setelah transaksi tunai (dicek ulang di halaman Stok).
- Ringkasan ikut terbarui (2 transaksi lunas, Rp 20.000) dan data bertahan setelah reload (tetap login).
- QRIS manual: transaksi `TRX-261220-060222` (×2, Rp 8.000) berstatus **Menunggu Verifikasi QRIS**, tombol Verifikasi tersedia, dan **stok tetap 79** (belum terverifikasi tidak memotong stok, sesuai PRD).
- Keranjang: tambah produk, `+` jumlah (2 item, Rp 8.000), total dihitung ulang.
- Responsive Ringkasan: tanpa overflow horizontal pada 320/390/768/1920.

### Admin (PASS sebagian)
- Halaman login tampil; `/tenants` tanpa login dialihkan ke `/login` (guard PASS).
- Login dengan akun merchant demo **DITOLAK** (403 dari `/api/admin?resource=auth`, tetap di halaman login). Pemisahan auth admin vs merchant PASS.
- Modul Super Admin: **NOT TESTED** (tidak ada kredensial admin).

### Landing
- Hero, semua anchor, modal demo: PASS.
- Form lead: modal terbuka, validasi kosong memakai validasi native HTML5 (6 field invalid) → **P3**: pesan browser berbahasa Inggris ("Please select an item in the list."), tidak memakai format error Nuvora (apa gagal, penyebab, langkah, kode).
- Kirim lead sukses: **NOT TESTED** — endpoint `/api/v2/landing/leads` tidak tersedia di dev server (POST 404), dan pengiriman data valid ke API production sengaja tidak dilakukan.
- Responsive: 390 dan 768 PASS; **320 FAIL** (overflow horizontal, `scrollWidth` 360 vs viewport 320, sumber: header).

## 9. Bug

| ID | Pri | Aplikasi | Ringkasan | Bukti |
|---|---|---|---|---|
| NUV-001 | P3 | landing | Overflow horizontal di viewport 320px (header right=360px) | `artifacts/65-landing-320-culprit.png` |
| NUV-002 | P3 | landing | Validasi form lead memakai pesan native browser (Inggris), bukan format error 3 bagian + kode | `artifacts/67-lead-submit-dev-error.png` |
| NUV-003 | P3 | landing (dev) | Endpoint leads 404 saat dev → alur error/sukses form tidak bisa diuji lokal; bukan bug produksi | hasil JSON `landing-api-leads-dev` |
| NUV-004 | Info | repo | Source aplikasi root belum di-track git (tanpa riwayat/backup) | `git status` |

Tidak ada bug P0/P1/P2 yang ditemukan pada lingkup yang diuji.

## 10. Logic ambigu

| Fitur | Logic saat ini | Masalah | Aturan PRD | Keputusan dibutuhkan |
|---|---|---|---|---|
| Stok negatif | Kasir memblokir produk stok habis dan qty maksimal = stok | Bertentangan dengan "stok boleh negatif, ditandai" | PRD §15 #3 | `PENDING_OWNER_DECISION` |
| QRIS pending | Transaksi "Menunggu Verifikasi" tanpa aturan kedaluwarsa/batal; siapa boleh menekan Verifikasi belum eksplisit di UI | Pending bisa menggantung selamanya | Verifikasi manual kasir | `PENDING_OWNER_DECISION` |
| Diskon | Preset 0/5/10 + kustom | Izin siapa yang boleh memberi diskon belum jelas | "diskon sesuai izin" | `PENDING_OWNER_DECISION` |
| Hapus transaksi | Pemilik bisa menghapus riwayat | Bertentangan dengan ledger append-only; bagaimana penghapusan dicatat? | FITUR-MVP vs AGENTS.md | `PENDING_OWNER_DECISION` |
| Laporan dasar | Paket GRATIS → halaman Laporan full upsell Pro, ekspor CSV PRO | Isi "laporan dasar" gratis belum dirinci | PRD §12 | `PENDING_OWNER_DECISION` |

## 11. Fitur belum tersedia di source ini

Aplikasi Absensi terpisah, Panel Merchant terpisah, POS desktop Tauri / Owner Dashboard desktop, Landing Toko. (Hanya ada `apps/web`, `apps/admin`, `apps/landing`.)

## 12. Belum dapat diuji

Role Karyawan (tidak ada akun uji) · modul Super Admin yang butuh login · isolasi lintas tenant (hanya 1 akun demo) · sesi kedaluwarsa / LOGIN-02 (5 salah) / LOGIN-03 (sesi lain menutup) · printer thermal & kirim WhatsApp · mode offline PWA (dev server online) · CRUD Produk/Pelanggan/Pengaturan/Chat yang mengubah data · chat realtime & lampiran · landing leads sukses · `supabase/tests/run.sh` (**BLOCKED**: butuh Docker, tidak tersedia; script sudah dibaca, tidak dijalankan).

## 13. Bukti

- Saat audit ini dibuat, folder berisi 13 screenshot dan tiga JSON (`pos-results.json`, `pos-qris-results.json`, `admin-landing-results.json`). Setelah cleanup, screenshot yang masih dirujuk Markdown dipertahankan; dua gambar temuan di atas tetap tersedia.
- Kredensial uji hanya ada di `/tmp/opencode/nuvora-qa/e2e.env` (chmod 600), tidak ditulis ke laporan, screenshot, atau git.
- Data uji yang dibuat di tenant demo: 2 transaksi (tunai Rp 4.000 lunas; QRIS Rp 8.000 menunggu verifikasi) + pelanggan berprefix `E2E-NUVORA-`. Tidak ada data yang dihapus/diubah/di-refund.

## 14. Masalah lingkungan

- Mesin bukan InstaBox VPS; dokumentasi server lama tidak cocok (tidak ada `/data/workspace/nuvora`, `/data/home/TokoLink`, `/data/home/qa`).
- Disk hampir penuh (2.1 GB → 1.4 GB bebas); Chromium apk (±600 MB) adalah konsumsi terbesar.
- `os.networkInterfaces()` diblokir sandbox → dev server wajib `--host 127.0.0.1`.
- Tanpa Docker → test database Supabase tidak bisa dijalankan.
- Tanpa kredensial Super Admin.

## 15. Risiko keamanan/data

- `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai server (`apps/admin/api/admin.js`), tidak ditemukan di client `apps/web/src` maupun `apps/landing/src`: **PASS (statis)**.
- `.env.local` di ketiga lokasi tidak ter-track git: **PASS**.
- RLS didefinisikan di migration Supabase (21 migration), tetapi **uji lintas tenant belum dilakukan** → belum bisa diklaim aman.
- Repo root berisi `.env.local` dan kredensial lain di luar repo; tidak ada secret yang dicetak selama audit.
- Kredensial demo sempat diketik pemilik di chat; disarankan rotasi setelah pengujian selesai (akun demo).

## 16. Rekomendasi urutan perbaikan

1. Perbaiki overflow landing 320px (NUV-001) dan pesan validasi form (NUV-002).
2. Sediakan akun uji role Karyawan + kredensial Super Admin uji agar modul admin/role bisa diuji.
3. Putuskan ambigu stok negatif, lifecycle QRIS pending, izin diskon, dan hapus transaksi.
4. Track source aplikasi root ke git (NUV-004).
5. Jalankan `supabase/tests/run.sh` di mesin dengan Docker dan uji RLS lintas tenant sebelum klaim keamanan.
6. Uji ulang sesi/kunci akun, printer, mode offline PWA, dan CRUD di putaran berikutnya.

**STOP**: menunggu persetujuan pemilik sebelum tahap perbaikan.
