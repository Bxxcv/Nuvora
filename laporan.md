# Laporan Proyek Nuvora — 17 Desember 2026

> **Pembaruan status 20 Des 2026:** laporan di bawah adalah arsip M0 POC per 17 Des 2026 dan tidak lagi menggambarkan kondisi repo. Kondisi terkini: `apps/web` (POS PWA) dan `apps/admin` (Super Admin) sudah ada; migration terbaru `20261220000005_support_admin_attachments.sql`; fitur terbaru mencakup diskon persen per produk, Tunai + QRIS manual, gating paket Pro/CSV, Chat Layanan dengan lampiran dan bubble mengetik realtime. Build + lint web/admin dan `node --check apps/admin/api/admin.js` lulus 20 Des 2026. **Belum selesai:** push ke `main` (workspace bukan repo git), E2E browser, CI, absensi/landing/shift/offline. Sumber status terkini: `STATUS.md` dan `docs/FITUR.md`.

Dokumen ini untuk dilaporkan dan direview Claude/GPT. Ditulis berdasarkan verifikasi segar
pada 17 Des 2026 WIB (UTC 16 Des 2026 19:27). Tidak memuat secret apa pun.
Dokumen ini memperbarui laporan 15 Desember 2026.

## 1. Ringkasan eksekutif

- **Fase saat ini:** M0 proof-of-concept. Kode aplikasi produksi di `apps/*` belum ada; `main`
  masih berisi aturan + dokumentasi. Tiga spike POC ada di branch terpisah.
- **`main`:** commit `2bd2f34` (merge PR #1) berisi `AGENTS.md`, `docs/PRD.md`,
  `docs/FITUR.md`, arsitektur v0.2, dan dokumen audit/rencana.
- **F2 — TIDAK ADA di repo ini.** PR #2 yang ada adalah **POC Tauri + SQLite**, bukan F2.
  Tidak ada branch/tag/commit F2, tidak ada `supabase/`, auth, session, permission, atau
  migration F2 di seluruh riwayat yang bisa dijangkau. Ini sudah tercatat di `docs/AUDIT.md`
  (15 Des 2026) dan merupakan blocker M1/login/error/menu. Bukti lengkap di §1.1.
- **PR #2 — POC Tauri + SQLite:** branch `spike/m0-tauri-sqlite` commit `6abdc2c`, open,
  sudah di-push. Tidak diubah pada pekerjaan Issue #5.
- **PR #4 — POC outbox + mock API:** branch `spike/m0-sync-outbox` commit `25ebf30`, open,
  sudah di-push. Tidak diubah pada pekerjaan Issue #5.
- **Issue #5 — integrasi Tauri UI + SQLite outbox + mock API offline sync:** **selesai di kode
  dan terverifikasi** pada branch `spike/m0-pos-offline`, commit `ee02e83`, sudah di-push.
  Working tree bersih; 38 file baru semuanya di dalam `spikes/m0-pos-offline/`.
- **Draft PR untuk Issue #5 belum dibuat:** blocker akses GitHub API. `gh` ada di VPS
  (`2.102.0`) tetapi belum login; `GH_TOKEN`/`GITHUB_TOKEN`/`GITHUB_PAT` tidak tersedia.
  Push via SSH deploy key berhasil. Bandingkan/buat PR di:
  `https://github.com/Bxxcv/Nuvora/compare/main...spike/m0-pos-offline?expand=1`
- **Bukti Issue #5 (segar):** Rust 2 unit + 7 integration test PASS; JS 5 test PASS;
  `cargo fmt --check` PASS; `cargo clippy --all-targets` PASS 0 warning;
  `cargo build --release` PASS; E2E UI Xvfb 7 skenario PASS; 12 screenshot tersimpan.
- **Status printer thermal:** **PENDING hardware** — tidak ada printer fisik/USB/Bluetooth/CUPS
  di VPS; tidak ada klaim PASS. Printer adalah non-goal Issue #5.
- **Blocker/risiko utama:** F2 tidak ada di repo ini (blocker M1); Draft PR Issue #5 belum
  dibuat; PAT GitHub lama yang pernah ditempel di chat wajib di-revoke; API key InstaBox/rotasi
  SSH masih pending; POC bukan produksi (tanpa TLS/auth/RLS, DB lokal belum terenkripsi,
  tanpa installer).

## 1.1 Status F2 — tidak ada di repo ini (diverifikasi 17 Des 2026)

**Jawaban singkat: F2 tidak ada di repo `Bxxcv/Nuvora` ini.** PR #2 yang sekarang ada bukan
F2; head PR #2 adalah `6abdc2c` = `spike: bukti Tauri 2 + SQLite lokal untuk M0`.

Bukti:

- Remote refs hanya berisi `main`, `docs/prd-architecture-v0.2`, dan tiga branch spike
  (`m0-tauri-sqlite`, `m0-sync-outbox`, `m0-pos-offline`). PR refs yang terlihat hanya
  `refs/pull/1/head`, `refs/pull/2/head` (`6abdc2c`), dan `refs/pull/4/head` (`25ebf30`).
- Commit awal `096aa74` hanya berisi `README.md`; total commit yang bisa dijangkau = 9.
- Pencarian seluruh riwayat untuk path `auth`, `session`, `permission`, `supabase`,
  `migration`, `login`, `F2` tidak menemukan kode F2; yang ada hanya dokumen rencana login
  dan penyebutan F2 di docs.
- `docs/AUDIT.md` (15 Des 2026) sudah menulis: fondasi F2 (auth/owner/employee/session/
  permission, branch/PR #2) **tidak ada di repo ini**, dan merekomendasikan penyediaan
  branch/PR #2 atau repo F2 sebelum M1.
- `docs/DEVELOPMENT-ENVIRONMENT.md` juga mencatat belum ada branch/PR F2 (#2).

Kesimpulan: repo ini dimulai dari baseline dokumentasi tanpa F2. Tidak ada branch/tag/ref F2
yang bisa dijangkau untuk dijadikan HEAD M1. Jika catatan pemilik menyebut PR #2 adalah F2,
sumbernya berada di repo/branch lain atau PR #2 lama tidak pernah masuk ke repo ini. Ini
**bukan** akibat pekerjaan Issue #5 dan tidak boleh "diperbaiki" dengan membangun ulang auth
tanpa keputusan pemilik. Status: **PENDING_OWNER_DECISION — sumber F2 harus disediakan atau
baseline baru diputuskan.** Login, error, menu, dan M1 tidak boleh dimulai sebelum ini jelas.

## 2. Pekerjaan yang sudah selesai

### 2.1 Dokumentasi dan aturan proyek (`main`)

- `AGENTS.md` aturan kerja + batasan proyek.
- `docs/PRD.md`, `docs/FITUR.md`, `docs/ARCHITECTURE`/`NUVORA_ARSITEKTUR_v0.2.md`.
- Dokumen audit environment, rencana login/error, prompt, dan draft PRD v0.2.
- Merge PR #1 ke `main` pada `2bd2f34`.

### 2.2 Spike POC Tauri + SQLite (PR #2, branch `spike/m0-tauri-sqlite`)

Diselesaikan pada sesi sebelumnya; tidak diubah oleh Issue #5.

- Aplikasi desktop Tauri 2 + SQLite bundled (`rusqlite`) untuk menyimpan transaksi lokal.
- Frontend statis form + daftar transaksi; window 960x720; data bertahan setelah restart.
- Konfigurasi POC: `withGlobalTauri: true`, `csp: null`, `bundle.active: false`.
- Bukti saat pengerjaan: `cargo test` 2/2 PASS, JS test 4/4 PASS, GUI smoke Xvfb berhasil,
  file DB lokal terbentuk.
- Remote branch terverifikasi tetap di `6abdc2c` setelah push Issue #5.

### 2.3 Spike POC outbox + mock API (PR #4, branch `spike/m0-sync-outbox`)

Diselesaikan pada sesi sebelumnya; tidak diubah oleh Issue #5.

- SQLite `sales` + `outbox` atomik; status `pending/failed/synced/needs_review`.
- Sync idempotent dengan `Idempotency-Key` + `X-Request-Hash` SHA-256; mock API Rust.
- Fault injection: HTTP 500, timeout, ACK hilang, konflik, putus mid-batch.
- Bukti saat pengerjaan: 2 unit + 6 integration test PASS; `cargo fmt --check`, clippy,
  release build PASS; manual 50 transaksi `committed=50`, `distinct_keys=50`,
  `total_amount=750000`; resend tidak menggandakan.
- Dokumen `PRINTER-AUDIT.md` dan `HARDENING-NOTES.md` dihasilkan di spike ini.
- Remote branch terverifikasi tetap di `25ebf30` setelah push Issue #5.

### 2.4 Issue #5 — POC terintegrasi (`spike/m0-pos-offline`, commit `ee02e83`)

POC baru di `spikes/m0-pos-offline/`, **tidak mengubah kedua spike sumber**.

**Isi aplikasi:**

- Satu aplikasi desktop Tauri 2:
  - UI form transaksi (`Nama transaksi`, `Nominal (Rp)`), tombol **Simpan transaksi**.
  - Tombol **Tambah 50 transaksi uji** (khusus POC: 50 x Rp15.000).
  - Kartu ringkasan: **Menunggu**, **Gagal — coba lagi**, **Perlu diperiksa**,
    **Tersinkron**, **Transaksi lokal** + total nominal.
  - Daftar transaksi lokal: ID, nama, nominal, status, jumlah percobaan, server ID,
    error terakhir.
  - Input URL mock API (default `http://127.0.0.1:7878`) dan timeout (default `1000` ms),
    tombol **Sync sekarang**.
  - Path DB lokal dan mesin SQLite ditampilkan di UI.
- Backend Rust:
  - `LocalDb` membuka `nuvora-pos.db` dengan WAL + `synchronous=FULL` + foreign key.
  - `add_sale` menyimpan `sales` dan `outbox` dalam **satu transaksi SQLite**; gagal salah
    satu → rollback keduanya (diuji dengan trigger kegagalan).
  - `list_sales` join sales+outbox; `status` menghitung semua state + total nominal.
  - `sync_pending` mengambil `pending`/`failed` urut `id ASC`:
    - 2xx + `server_id` → `synced`;
    - 409 → `needs_review` (tidak di-retry otomatis);
    - HTTP error lain → `failed`, batch berhenti;
    - timeout/network error → `failed` + `network_stopped`, batch berhenti.
  - `client.rs` memvalidasi URL hanya `http://127.0.0.1` / `http://localhost` sebelum
    menyentuh outbox; host lain ditolak dengan `SYNC-04`. `localhost` dipetakan ke
    `127.0.0.1`.
  - `idem_key = outlet:actor:operation:client_sale_id`; `request_hash = SHA-256(payload)`.
- Mock API terpisah (`nuvora-mock-api`):
  - `POST /api/v2/transactions` dengan header `Idempotency-Key` + `X-Request-Hash`.
  - Dedup key+hash: key baru → 201 + `server_id`; key sama + hash sama → 200 duplicate
    dengan `server_id` sama; key sama + hash beda → 409.
  - `GET /__test__/stats` untuk `requests/committed/distinct_keys/duplicate_requests/
    conflicts/total_amount`.
  - `GET/POST /__test__/faults` (test-only, localhost) untuk `fail_next`,
    `drop_response_next`, `delay_next_ms`, `drop_after`, `reject_next`, `clear`.
  - Flag CLI: `--port`, `--fail-next`, `--drop-response-next`, `--delay-next-ms`,
    `--drop-after`, `--reject-next`.
- Keamanan/konfigurasi:
  - CSP eksplisit di `src-tauri/tauri.conf.json`:
    `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' ipc: http://ipc.localhost; object-src 'none'; base-uri 'self'`.
  - Tidak ada plugin HTTP Tauri, tidak ada remote HTTP config, tidak ada token/secret,
    tidak ada Supabase/production API.
  - Mock API hanya bind `127.0.0.1`; tanpa auth/RLS/TLS dan hanya untuk test.
- Dokumentasi di dalam spike:
  - `README.md`: cara run mock API dan desktop terpisah, skenario fault manual, kontrak
    sync, test/build, batas POC, `PENDING_OWNER_DECISION`.
  - `HARDENING-NOTES.md`: CSP, batas localhost, packaging, larangan pakai POC di produksi.
  - `PRINTER-AUDIT.md`: audit printer; semua matrix **PENDING hardware**.
  - `E2E-RESULTS.txt`: output mentah run E2E terakhir.
  - `screenshots/`: 12 screenshot bukti UI nyata.

## 3. Status Issue #5 terhadap Definition of Done

| Item DoD | Status | Bukti |
|---|---|---|
| Satu POC Tauri dengan SQLite lokal, sales+outbox atomik | **PASS** | `src-tauri/src/db.rs`; unit test `transaksi_lokal_dan_outbox_tersimpan_bersama` dan `kegagalan_outbox_membatalkan_transaksi_lokal` PASS |
| UI form lokal + daftar lokal | **PASS** | `dist/*`; screenshot `05-form-single-pending.png`, `02-50-pending.png`; E2E form manual PASS |
| Hitungan pending/failed/synced/needs_review | **PASS** | Kartu status UI; screenshot `02/04/06/09/12`; nilai diverifikasi lewat SQLite + E2E |
| Tombol sync manual ke mock API localhost | **PASS** | Tombol **Sync sekarang**; E2E semua skenario sync PASS |
| Status berubah tanpa menghapus data lokal | **PASS** | E2E: 50 → synced tetap 50; konflik 1 lokal tetap 1; retry/needs_review tidak overwrite |
| Simulasi offline/server mati | **PASS** | E2E skenario 7: gagal `SYNC-01`, server hidup → retry synced, `committed=1` |
| Simulasi HTTP 500 + retry | **PASS** | E2E skenario 2: gagal saat `committed=0`, retry sukses `committed=1`; integration test `server_500_diulang_setelah_server_pulih` |
| Simulasi ACK hilang | **PASS** | E2E skenario 3: gagal saat server `committed=1`, retry synced, `duplicate_requests=1`; integration test `respons_hilang_setelah_commit_dipulihkan_dengan_idempotency_key` |
| Simulasi timeout | **PASS** | E2E skenario 4: gagal saat server `committed=1`, retry synced, `duplicate_requests=1`; integration test `timeout_setelah_server_menerima_tidak_menggandakan_transaksi` |
| Simulasi konflik | **PASS** | E2E skenario 5: `needs_review=1`, `committed=0`, data lokal tetap, sync ulang tidak menambah request; integration test `konflik_menjadi_needs_review_bukan_overwrite` |
| Simulasi retry/putus mid-batch | **PASS** | E2E skenario 6: 10 synced + 1 failed, lanjut → 50 synced, distinct 50, total 750000; integration test `koneksi_putus_di_tengah_batch_aman_diulang` |
| 50 transaksi lewat UI, tutup/buka app, sync tanpa hilang/dobel | **PASS** | E2E skenario 1: sebelum sync 50 pending; setelah restart 50; sync `committed=50`, `distinct_keys=50`, `total_amount=750000`; sync ulang tidak menambah request (tetap 50), sales tetap 50 |
| Instruksi menjalankan mock API dan desktop terpisah | **PASS** | `README.md` bagian "Menjalankan manual (dua terminal terpisah)" |
| Hanya localhost/mock; tanpa secret; tanpa klaim TLS/auth/RLS | **PASS** | Validasi host Rust + JS (`SYNC-04`), mock bind 127.0.0.1, CSP eksplisit, review config; tidak ada token/secret di kode/log |
| Tidak memakai Supabase/production API/remote HTTP config | **PASS** | `Cargo.toml` tanpa plugin HTTP Tauri; tidak ada Supabase; `client.rs` hanya `TcpStream` localhost |
| Tidak menyentuh spike sumber/PR #2/#4 | **PASS** | `git diff origin/main...HEAD` 38 file, semua di `spikes/m0-pos-offline/`; remote head `spike/m0-tauri-sqlite=6abdc2c`, `spike/m0-sync-outbox=25ebf30` tidak berubah |
| Verifikasi UI manual via screenshot/rekaman atau desktop test | **PASS** | E2E UI nyata Xvfb + xdotool + scrot; 12 screenshot; `E2E-RESULTS.txt` |
| Rust/JS tests, fmt, clippy, release build PASS | **PASS** | Output segar di bagian 4 |
| Diff hanya folder spike baru | **PASS** | 38 file, semua `spikes/m0-pos-offline/` |
| Draft PR dengan batas/bukti | **BLOCKED** | Branch sudah di-push `ee02e83`; Draft PR belum bisa dibuat karena tidak ada auth GitHub API di VPS |
| Printer thermal (non-goal Issue #5) | **PENDING hardware** | `PRINTER-AUDIT.md`; tidak ada perangkat di VPS |

## 4. Bukti verifikasi segar (17 Des 2026 WIB)

### 4.1 Git dan branch

```text
Repo VPS: /data/workspace/nuvora
Branch aktif: spike/m0-pos-offline...origin/spike/m0-pos-offline
Commit: ee02e833712682da6498548983780acdf9fcc9ed
Pesan: spike: gabungkan UI Tauri dengan outbox sync offline (Issue #5)
git status: bersih
git diff --name-only origin/main...HEAD: 38 file
Semua file diff berada di bawah spikes/m0-pos-offline/
Remote heads terverifikasi:
  ee02e8337126  refs/heads/spike/m0-pos-offline
  25ebf302107f  refs/heads/spike/m0-sync-outbox
  6abdc2c440be  refs/heads/spike/m0-tauri-sqlite
Push via SSH deploy key berhasil; remote menyarankan URL PR baru.
```

### 4.2 Rust test

Perintah (dari `spikes/m0-pos-offline/src-tauri`):

```bash
cargo test -- --test-threads=1
```

Hasil: **exit 0; 2 unit test + 7 integration test PASS**.

Unit test (`src/lib.rs` via `db::tests`):

- `transaksi_lokal_dan_outbox_tersimpan_bersama` — PASS
- `kegagalan_outbox_membatalkan_transaksi_lokal` — PASS

Integration test (`tests/offline_sync.rs`):

- `lima_puluh_transaksi_offline_restart_lalu_sync_tanpa_duplikasi` — PASS
- `timeout_setelah_server_menerima_tidak_menggandakan_transaksi` — PASS
- `respons_hilang_setelah_commit_dipulihkan_dengan_idempotency_key` — PASS
- `koneksi_putus_di_tengah_batch_aman_diulang` — PASS
- `server_500_diulang_setelah_server_pulih` — PASS
- `konflik_menjadi_needs_review_bukan_overwrite` — PASS
- `server_selain_localhost_ditolak_tanpa_mengubah_outbox` — PASS

Test non-localhost memastikan URL `example.com`, `https://...`, IP LAN, dan host
`127.0.0.1.evil.test` ditolak `SYNC-04` tanpa menambah `attempts`/request; `localhost`
tetap diterima.

### 4.3 JS test, format, clippy, release build

```text
node --test tests/validate.test.mjs
  tests 5, pass 5, fail 0  (exit 0)

cargo fmt --check
  exit 0

cargo clippy --all-targets
  exit 0, WARNINGS=0

cargo build --release
  exit 0
  target/release/nuvora-pos-offline   13M
  target/release/nuvora-mock-api       3.8M
```

### 4.4 E2E UI nyata (Xvfb + xdotool + scrot)

Perintah:

```bash
cd /data/workspace/nuvora/spikes/m0-pos-offline
xvfb-run -a -s "-screen 0 1280x1024x24" bash scripts/ui_e2e.sh
```

Hasil: **exit 0; semua 7 skenario PASS**. Ringkasan output:

| Skenario | Hasil |
|---|---|
| 1. 50 transaksi via tombol bulk → tutup/buka app → sync | 50 pending; setelah restart tetap 50; sync `committed=50`, `distinct_keys=50`, `total_amount=750000`; sync ulang tidak menambah `requests` (tetap 50), `committed=50`, sales=50 |
| 2. Form manual + HTTP 500 + retry | 1 sale; sync pertama gagal (`committed=0`); retry synced (`committed=1`, `total_amount=15000`) |
| 3. ACK hilang setelah commit | sync pertama gagal tetapi server `committed=1`; retry synced; `distinct_keys=1`, `duplicate_requests=1` |
| 4. Timeout setelah server commit | sync pertama gagal tetapi server `committed=1`; retry synced; `duplicate_requests=1` |
| 5. Konflik 409 | `needs_review=1`, server `committed=0`; data lokal tetap 1; sync ulang tidak menambah `requests`; state tetap `needs_review` |
| 6. Putus mid-batch 50 | sync pertama: 10 synced + 1 failed, server `committed=10`; clear lalu sync lanjut: 50 synced, `committed=50`, `distinct_keys=50`, `total_amount=750000` |
| 7. Server mati / connection refused | sync gagal, error memuat `SYNC-01`; server dihidupkan lalu retry: synced, `committed=1`, `total_amount=5000` |

Output lengkap ada di `spikes/m0-pos-offline/E2E-RESULTS.txt`.

Screenshot (semua di `spikes/m0-pos-offline/screenshots/`):

1. `01-initial-empty.png` — aplikasi kosong, form + ringkasan status.
2. `02-50-pending.png` — 50 transaksi uji, semua Menunggu, total Rp750.000.
3. `03-restart-50-pending.png` — setelah app ditutup/dibuka, 50 tetap ada.
4. `04-50-synced.png` — setelah sync: 50 Tersinkron, server ID `srv-*` terisi.
5. `05-form-single-pending.png` — form manual, 1 transaksi pending.
6. `06-http-500-failed.png` — HTTP 500, status Gagal.
7. `07-lost-ack-failed-server-committed.png` — ACK hilang, status Gagal.
8. `08-timeout-failed.png` — timeout, status Gagal.
9. `09-needs-review.png` — konflik, status Perlu diperiksa + error `SYNC-02`.
10. `10-mid-batch-interrupted.png` — putus mid-batch: 10 Tersinkron, 1 Gagal.
11. `11-mid-batch-resumed-50.png` — setelah lanjut: 50 Tersinkron.
12. `12-offline-refused-failed.png` — server mati, status Gagal + error `SYNC-01`.

Screenshot diperiksa secara visual: UI memuat ringkasan, status berubah sesuai skenario,
error tampil dengan kode dan langkah berikut, dan CSP eksplisit tidak memblokir aplikasi.

### 4.5 Pemeriksaan kebersihan diff dan target

```text
git diff --name-only origin/main...HEAD | wc -l  -> 38
grep -v "^spikes/m0-pos-offline/"               -> kosong (semua di folder spike baru)
.gitignore spike: src-tauri/target/, src-tauri/gen/, screenshots/*.tmp
Cargo.lock ikut di-commit (binary app Rust)
Target build tidak di-commit.
```

Ukuran `spikes/m0-pos-offline/src-tauri/target` saat ini 5.7 GiB (gitignored). Disk VPS:
`/` sisa 9.5 GiB (37% terpakai), `/data` sisa 8.6 GiB (57% terpakai). Jika ruang dibutuhkan,
`cargo clean` dapat dilakukan, tetapi rebuild release akan memakan waktu lagi.

## 5. Lingkungan

| Item | Lokal (Alpine/aarch64) | VPS `dev` (Debian 13/x86_64) |
|---|---|---|
| OS | Linux 4.14 aarch64 | Debian GNU/Linux 13 (trixie), kernel 6.18.60-instabox |
| Peran | kerja dokumen/edit | build, test, run GUI Xvfb |
| git | 2.47.3 (laporan sebelumnya) | 2.47.3 |
| node | v22.23.5 (laporan sebelumnya) | v22.23.3 |
| rustc / cargo | tidak ada | 1.99.0 / 1.99.0 |
| python3 | tidak ada (terverifikasi) | 3.13.x, tersedia |
| `file` | tidak ada (terverifikasi) | tersedia |
| gh | — | 2.102.0, ada di `/usr/bin/gh`, belum login GitHub |
| WebKitGTK | — | `libwebkit2gtk-4.1-0` 2.54.3-1~deb13u1 |
| sqlite3 | tidak ada | 3.46.1 |
| Xvfb/xdotool/scrot | — | tersedia di `/usr/bin` |
| curl/python3 | — | tersedia |
| WebKitWebDriver / tauri-driver | — | tidak ada |
| xwd / import / ffmpeg sistem | — | tidak ada |
| Playwright ffmpeg | — | ada di `/data/home/.cache/ms-playwright/ffmpeg-1013/ffmpeg-linux` |
| Akses VPS | SSH token InstaBox di `/public/.config/instabox/ssh.env` | `$SSH_CMD`; write key `/data/home/.ssh/nuvora_vps_write` |
| Repo kerja | — | `/data/workspace/nuvora` |

Catatan: `scrot` dipakai untuk screenshot (tidak butuh `import`/ffmpeg sistem). E2E
mengandalkan Xvfb 1280x1024, jendela 1000x860, dan koordinat relatif jendela.

## 6. Yang belum ada / belum dikerjakan

- **Draft PR Issue #5 belum dibuat** karena tidak ada kredensial GitHub API di VPS.
- **Belum di-merge** PR #2/#4/#5; sesuai aturan, agent tidak merge PR sendiri.
- **Belum ada kode aplikasi produksi** di `apps/pos`, `apps/absensi`, `apps/panel`,
  `apps/admin`, `apps/landing`, `apps/toko`; belum ada `packages/*`.
- **F2 tidak ada di repo** (bukan sekadar "belum diubah"): tidak ada branch/PR/migration/auth/
  session/permission F2; lihat §1.1. Ini memblokir M1/login/error/menu sampai sumber F2
  disediakan atau baseline baru diputuskan.
- **Belum ada fitur POS lengkap** (login, katalog, stok, kas shift, QRIS, refund, absensi,
  payroll) — memang non-goal POC. Login/error/menu belum ada satu baris pun.
- **Wawancara 10 pedagang** (syarat M0) belum dilakukan dan belum ada catatannya.
- **Windows dan Android belum dibangun/diuji.** Semua bukti UI baru Linux/Xvfb; klaim
  "semua platform" tidak boleh dibuat. Build Windows + APK Android via GitHub Actions belum
  ada (usulan berikutnya, bukan hasil).
- **Belum ada installer/packaging** (`bundle.active: false`); belum diuji Windows/macOS.
- **Belum ada enkripsi DB lokal, backup/recovery, atau migrasi schema berversi.**
- **Belum ada aksi UI untuk menyelesaikan `needs_review`** (hanya ditampilkan; data tetap lokal).
- **Belum ada pengujian printer fisik**; hardware tidak tersedia.
- **CSP produksi** belum memuat host API final karena runtime API belum diputuskan.
- **`gh` belum login**; token/secret tidak disimpan di repo.

## 7. Risiko dan catatan

- **Draft PR blocker:** buat Draft PR dari compare URL di atas, atau login `gh` langsung di
  VPS secara aman (jangan menempel token di chat/prompt). Setelah auth tersedia, PR dapat
  dibuat dengan judul/lampiran bukti dari `README.md` dan `E2E-RESULTS.txt`.
- **Secret hygiene:** PAT GitHub lama yang pernah ditempel di chat wajib di-revoke; API key
  InstaBox dan token SSH perlu rotasi/revoke setelah sesi; secret hanya di
  `/public/.config/instabox/*.env` (di luar repo) dan write key di `/data/home/.ssh/`.
  Dokumen ini dan repo tidak memuat nilai secret.
- **POC bukan produksi:** mock API tanpa auth/RLS/TLS; kontrol fault test-only di localhost;
  validasi localhost adalah pembatas POC, bukan pengganti keamanan server. Jangan pakai
  konfigurasi POC sebagai rilis.
- **`needs_review` tidak di-retry otomatis** dan belum ada alur penyelesaian; state ini
  sengaja dipertahankan agar tidak overwrite. Untuk reset uji manual, gunakan data dir baru.
- **State mock API di memori:** restart mock API untuk statistik bersih; data lokal tetap di
  SQLite. DB POC memakai WAL + `synchronous=FULL`.
- **E2E bergantung layout:** script memakai koordinat relatif jendela; perubahan UI harus
  diikuti update koordinat atau pindah ke automation berbasis selector.
- **Ukuran target 5.7 GiB** di `/data`; masih ada 8.6 GiB bebas. `cargo clean` bisa dipakai
  bila perlu ruang, dengan konsekuensi rebuild lebih lama.
- **PR #2/#4 tetap open dan tidak diubah**; hash remote sudah diverifikasi.
- **Hardware printer:** audit jalur USB/LAN/Bluetooth dan matrix sudah ada, tetapi semua
  eksekusi fisik PENDING; belum ada klaim hasil cetak.

## 8. Keputusan yang dibutuhkan (PENDING_OWNER_DECISION)

**Blocker utama:**

1. **Sumber F2:** sediakan branch/PR F2 + migration, atau putuskan baseline baru. Tanpa ini
   M1/login/error/menu tidak boleh dimulai.

**Sudah diputuskan / abaikan:**

- **Supabase MVP:** hosted (PRD §15 #5). Docker data-root belum perlu; abaikan sampai ada
  kebutuhan stack lokal.
- **Runtime API:** ikuti stack F2 yang sudah ada; jangan putuskan terpisah sebelum F2 jelas.

**Lakukan sekarang (aksi pemilik):**

- **Draft PR Issue #5:** buat lewat compare link di browser (agent tidak punya auth GitHub API).
- **Git identity VPS** dan **revoke PAT GitHub lama**, rotasi API key InstaBox + token SSH.
- **Cek independen:** buka 2–3 screenshot dan jalankan `cargo test` sendiri.

**Usulan yang perlu persetujuan:**

- **Alur `needs_review`:** pemilik memeriksa; pilihan "terima / kirim ulang / batalkan";
  semua aksi tercatat. (Usulan, belum disetujui.)
- **Offline auth/sesi:** sesi terakhir tetap berlaku offline dengan batas waktu yang
  ditetapkan pemilik. (Usulan, belum disetujui.)
- **QRIS offline:** verifikasi manual tetap berlaku, ditandai "belum terverifikasi".
  (Usulan, belum disetujui.)
- **Printer:** perlu jawaban pemilik/pedagang — printer apa yang benar-benar dimiliki?
  Tanpa itu model/SKU tidak bisa diputuskan.

**Ditunda:**

- **Offline multi-device / LAN hub** dan **enkripsi lokal + backup/recovery**: setelah M2.
- **Wawancara 10 pedagang:** syarat M0 yang belum dikerjakan; jadwalkan sebelum klaim M0
  selesai.

## 9. Langkah berikut yang disarankan

1. **Selesaikan sumber F2 lebih dulu** (branch/PR + migration atau baseline baru). Ini
   menentukan apakah login/error/menu bisa dikerjakan; jangan bangun ulang auth tanpa
   keputusan pemilik.
2. Buat Draft PR untuk `spike/m0-pos-offline`; review bersama PR #2/#4. Jangan merge sendiri.
3. Cek independen: buka `04-50-synced.png`, `09-needs-review.png`,
   `12-offline-refused-failed.png`, lalu jalankan `cargo test` di VPS.
4. Setelah F2 jelas, kerjakan login/error/menu (plan `docs/plans/2026-12-15-login-error-flow.md`)
   dan putuskan runtime API mengikuti stack F2.
5. Tambah CI build Windows + APK Android via GitHub Actions **setelah** scope mobile jelas;
   saat ini belum ada klaim platform selain Linux/Xvfb.
6. Uji printer di mesin dengan perangkat nyata; lengkapi matrix `PRINTER-AUDIT.md` hanya
   dengan bukti fisik. Jadwalkan wawancara 10 pedagang untuk melengkapi M0.
7. Revoke/rotate secret yang masih pending; siapkan akses GitHub API yang aman untuk PR
   berikutnya.

## 10. Riwayat singkat sesi

- **15 Des 2026:** audit VPS, resume lingkungan, akses SSH, clone repo, merge docs/aturan
  (`AGENTS.md`, PRD, arsitektur) ke `main`; verifikasi tool browser/SQLite.
- **Sesi sebelumnya (16 Des 2026):**
  - POC Tauri + SQLite selesai di `spike/m0-tauri-sqlite` (`6abdc2c`), PR #2 open.
  - POC outbox + mock API selesai di `spike/m0-sync-outbox` (`9d6f672`, `25ebf30`),
    PR #4 open; audit printer dan hardening notes dibuat.
- **17 Des 2026 (WIB):**
  - Issue #5 dikerjakan di branch baru `spike/m0-pos-offline` dari `main`.
  - Membuat POC terintegrasi (UI + SQLite sales/outbox + mock API + fault controls +
    test + E2E script + 12 screenshot + dokumen).
  - Verifikasi segar: Rust 2+7 PASS, JS 5 PASS, fmt/clippy(0 warning)/release PASS,
    E2E 7 skenario PASS.
  - Commit `ee02e83` (38 file di `spikes/m0-pos-offline/`) di-push ke `origin`.
  - Draft PR belum dibuat: `gh` belum login dan token API tidak tersedia.
  - Verifikasi ulang F2: **tidak ada** branch/PR/migration F2; PR #2 head `6abdc2c`
    adalah POC Tauri. `docs/AUDIT.md` sudah mencatat F2 tidak ada sejak 15 Des.
  - Laporan ini diperbarui; `STATUS.md` 34 baris dibuat; kode `SYNC-01..04` ditambahkan
    ke `AGENTS.md` kit dan branch repo `docs/agents-sync-codes` (`7e58154`, sudah di-push;
    PR belum dibuat karena blocker auth yang sama).

## 11. Aturan proyek yang mengikat pekerjaan berikutnya

Diambil dari `AGENTS.md` dan skill `nuvora`:

- Acuan `docs/PRD.md` dan `docs/FITUR.md`; tidak tertulis di PRD = jangan dibuat.
- Jawaban singkat; baca dulu, diff sekecil mungkin; temuan di luar lingkup dilaporkan, tidak
  dikerjakan; jangan mengarang API/flag/fungsi.
- Logika uang/auth/stok/sinkron dan bug: test dulu, lihat gagal, baru implementasi.
- Klaim "selesai/PASS" hanya dengan bukti segar; tanpa bukti tulis "belum diverifikasi".
- Role Pemilik/Karyawan; izin diperiksa server, menu hanya tampilan.
- QRIS manual: belum terverifikasi = stok tidak berkurang; pembayaran sukses = dasar
  pengurangan stok; refund tidak mengubah stok; batal/refund diajukan kasir dan disetujui
  pemilik.
- Stok dan kas berbentuk ledger (tambah baris, bukan edit); idempotency wajib: outlet, actor,
  operation, key, request hash.
- Migration F2 tidak diedit; skema baru lewat migration baru di `supabase/migrations/`.
- Semua akses data lewat `/api/v2/*`; dilarang CRUD legacy dengan service-role key;
  service-role tidak pernah di klien; RLS aktif dan diuji per role/tenant; jangan longgarkan
  auth/permission/RLS atau menghapus/melewati test agar "jalan".
- Absensi: satu check-in dan satu check-out per jadwal; banyak shift sehari boleh.
- Payroll tidak menghitung nominal final tanpa formula yang disetujui pemilik.
- Secret hanya di env server; tidak di kode, log, commit, prompt, atau pesan error.
- Setiap error ke pengguna: apa yang gagal, penyebab sehari-hari, tombol langkah berikut,
  kode; kode baku `LOGIN-01` (salah PIN/password), `LOGIN-02` (terkunci sementara 5 salah,
  5 menit), `LOGIN-03` (sesi ditutup karena login di perangkat lain), `SYS-00` (tak dikenal),
  `SYNC-01` (koneksi/timeout; antrean tetap lokal), `SYNC-02` (konflik; data tetap lokal,
  pemilik memeriksa), `SYNC-03` (respons/HTTP error; antrean tetap lokal), `SYNC-04` (alamat
  server ditolak); dilarang pesan "Terjadi kesalahan" tanpa penjelasan.
- Istilah UI: "uang di laci" (kas shift), "barang hampir habis" (stok minimum), "Masuk kerja".
- Branch baru dari HEAD; jangan merge PR sendiri; jangan ubah PR #2 dan branch F2;
  jangan ubah spike sumber Issue #5 (`spike/m0-tauri-sqlite`, `spike/m0-sync-outbox`).
- Struktur target `apps/{pos,absensi,panel,admin,landing,toko}`, `packages/{shared,ui}`,
  `supabase/`, `docs/`; jangan pindah file sebelum audit M0 selesai.

## 12. File dan tautan penting

- Repo VPS: `/data/workspace/nuvora` (branch aktif `spike/m0-pos-offline`)
- Spike Issue #5: `/data/workspace/nuvora/spikes/m0-pos-offline/`
  - Dokumentasi: `README.md`
  - Output E2E: `E2E-RESULTS.txt`
  - Bukti visual: `screenshots/01-*.png` s.d. `12-*.png`
  - Kode utama: `src-tauri/src/{lib.rs,db.rs,client.rs,sync.rs,mock_server.rs}`,
    `src-tauri/src/bin/mock_api.rs`
  - Test: `src-tauri/tests/offline_sync.rs`, `tests/validate.test.mjs`
  - Script E2E: `scripts/ui_e2e.sh`
  - Audit/risiko: `PRINTER-AUDIT.md`, `HARDENING-NOTES.md`
- Branch/Push:
  - `spike/m0-pos-offline` @ `ee02e83` (sudah di remote)
  - PR baru (Draft belum dibuat):
    `https://github.com/Bxxcv/Nuvora/compare/main...spike/m0-pos-offline?expand=1`
- Akses VPS (tanpa nilai secret):
  - `/public/.config/instabox/ssh.env`
  - `/data/home/.ssh/nuvora_vps_write`
- Ringkasan sesi: `/public/nuvora-kit/STATUS.md` (34 baris)
- Aturan agent: `/public/nuvora-kit/AGENTS.md` (sudah memuat `SYNC-01..04`)
- Dokumen ini: `/public/nuvora-kit/laporan.md`
