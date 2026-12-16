# Nuvora POS Offline POC — Issue #5

POC desktop **Tauri 2 + SQLite lokal + mock API localhost** untuk satu alur transaksi:
catat penjualan lokal (sales + outbox atomik), tutup/buka aplikasi, lalu sinkronkan manual
dengan idempotency dan status yang bisa dipulihkan.

Status: **POC buangan**. Bukan POS final, bukan produksi, tidak memakai Supabase/production API.

## Fitur

- Satu aplikasi desktop Tauri dengan UI form transaksi dan daftar transaksi lokal.
- SQLite lokal menyimpan `sales` dan `outbox` dalam **satu transaksi DB** (gagal salah satu =
  batal keduanya; diuji dengan trigger kegagalan).
- Status outbox: `pending`, `failed`, `synced`, `needs_review`; UI menampilkan jumlah tiap status,
  total transaksi lokal, dan nominal lokal.
- Tombol **Sync sekarang** untuk sinkron manual ke mock API lokalhost; status dan data lokal
  tidak dihapus saat gagal/konflik.
- Mock API terpisah (binary sendiri) dengan header `Idempotency-Key` + `X-Request-Hash`,
  dedup key+hash, dan fault injection untuk server 500, ACK hilang, timeout, konflik,
  putus mid-batch, dan server mati.
- Pembatasan localhost di dua lapis: validasi URL di frontend dan validasi host di backend Rust
  (`http://127.0.0.1` atau `http://localhost` saja; host lain ditolak `SYNC-04` sebelum outbox
  disentuh).
- CSP eksplisit di `tauri.conf.json`; tidak ada plugin HTTP Tauri, tidak ada remote HTTP config,
  tidak ada token/secret.

## Struktur

```text
spikes/m0-pos-offline/
  dist/                     # frontend statis (HTML/CSS/JS, tanpa build step)
  src-tauri/
    src/lib.rs              # command Tauri + setup data dir
    src/db.rs               # schema SQLite, sales+outbox atomik, status, daftar sale
    src/client.rs           # HTTP client Rust + validasi localhost
    src/sync.rs             # orkestrasi sync idempotent
    src/mock_server.rs      # mock API + fault controls (library)
    src/bin/mock_api.rs     # binary mock API
    tests/offline_sync.rs   # 7 integration test
  tests/validate.test.mjs   # 5 JS test validasi form/URL
  scripts/ui_e2e.sh         # E2E UI via Xvfb + xdotool + scrot + sqlite3
  screenshots/              # bukti screenshot E2E
  E2E-RESULTS.txt           # output mentah run E2E terakhir
  PRINTER-AUDIT.md          # audit printer; status PENDING hardware
  HARDENING-NOTES.md        # batas POC dan rekomendasi produksi
```

## Prasyarat

- Rust/Cargo + dependency Tauri 2 Linux (WebKitGTK, GTK, dll. — sudah terpasang di VPS dev).
- Node.js untuk test JS (di VPS: v22).
- Untuk E2E UI: `xvfb-run`, `xdotool`, `scrot`, `sqlite3`, `curl`, `python3`.

## Menjalankan manual (dua terminal terpisah)

Semua perintah dari `spikes/m0-pos-offline/src-tauri`.

**Terminal 1 — mock API localhost:**

```bash
cargo run --release --bin nuvora-mock-api -- --port 7878
```

Output awal:

```text
mock API Nuvora M0 — LOCAL TEST ONLY (tanpa auth/RLS/TLS)
base_url=http://127.0.0.1:7878
stats=http://127.0.0.1:7878/__test__/stats
faults=http://127.0.0.1:7878/__test__/faults
```

**Terminal 2 — aplikasi desktop:**

```bash
NUVORA_POC_DATA_DIR=/tmp/nuvora-pos-manual cargo run --release --bin nuvora-pos-offline
```

- `NUVORA_POC_DATA_DIR` hanya untuk memudahkan test/lokasi DB; jika tidak diset, DB disimpan di
  app data dir Tauri (`.../m0-pos-offline/nuvora-pos.db`). Path DB yang dipakai selalu tampil di UI.
- Jendela POC berukuran 1000x860 dan menampilkan form, ringkasan status, tombol sync, dan tabel.
- `bundle.active: false`: POC dijalankan dari binary `target/release/nuvora-pos-offline`, belum ada
  installer.

### Alur manual dasar

1. Isi **Nama transaksi** dan **Nominal**, klik **Simpan transaksi** → muncul di tabel dengan
   status **Menunggu**.
2. Klik **Tambah 50 transaksi uji** → 50 transaksi uji (`Rp 15.000` masing-masing) masuk antrean.
3. Tutup lalu buka ulang aplikasi → jumlah **Menunggu** dan **Transaksi lokal** tetap.
4. Klik **Sync sekarang** dengan mock API hidup → status berubah menjadi **Tersinkron**,
   server ID terisi, hitungan **Tersinkron** naik. Data lokal tidak dihapus.
5. Klik **Sync sekarang** lagi → tidak ada request baru (tidak ada antrean `pending`/`failed`).

## Fault injection untuk uji manual

Atur fault saat mock API berjalan (endpoint kontrol **hanya localhost**, test-only):

```bash
curl -s http://127.0.0.1:7878/__test__/stats
curl -s http://127.0.0.1:7878/__test__/faults
curl -s -X POST http://127.0.0.1:7878/__test__/faults \
  -H 'Content-Type: application/json' -d '{"fail_next":1}'
curl -s -X POST http://127.0.0.1:7878/__test__/faults \
  -H 'Content-Type: application/json' -d '{"clear":true}'
```

Flag CLI mock API: `--port`, `--fail-next N`, `--drop-response-next N`, `--delay-next-ms MS`,
`--drop-after N`, `--reject-next`.

| Skenario | Fault / cara | Yang harus terlihat |
|---|---|---|
| Server mati / offline | Matikan mock API, klik **Sync sekarang** | 1 transaksi jadi **Gagal — coba lagi** dengan `SYNC-01`; data lokal tetap; hidupkan server lalu sync lagi → **Tersinkron** |
| Server HTTP 500 | `{"fail_next":1}`, lalu sync | Status **Gagal**, server `committed=0`; klik sync lagi → **Tersinkron** |
| ACK hilang setelah commit | `{"drop_response_next":1}`, lalu sync | Status **Gagal**, tetapi server `committed=1`; klik sync lagi → **Tersinkron**, `committed` tetap 1, `duplicate_requests` naik |
| Timeout setelah server commit | `{"delay_next_ms":1500}`, timeout UI `1000`, lalu sync | Status **Gagal**, server `committed=1`; klik sync lagi → **Tersinkron** tanpa duplikat |
| Konflik 409 | `{"reject_next":true}`, lalu sync | Status **Perlu diperiksa**, error `SYNC-02`, data lokal tetap, server `committed=0`; sync berikutnya tidak mengirim ulang item `needs_review` |
| Putus mid-batch | Tambah 50, set `{"drop_after":10}`, sync; lalu `{"clear":true}`, sync lagi | Sync pertama: 10 **Tersinkron** + 1 **Gagal**; sync kedua melanjutkan 40 sisanya → total 50 tersinkron, 50 distinct key |
| Retry idempotent | Sync ulang item yang sudah commit | Server mengembalikan `duplicate`; jumlah baris server tidak bertambah |

Catatan:

- State mock API disimpan di memori; restart mock API untuk statistik server yang bersih.
- `needs_review` sengaja **tidak** di-retry otomatis (menunggu pemeriksaan pemilik). Untuk
  mengulang skenario konflik manual dari nol, gunakan data dir baru atau hapus DB uji.
- Mock API tidak punya auth/RLS/TLS dan hanya untuk localhost. Jangan diekspos ke jaringan.

## E2E UI otomatis

Script `scripts/ui_e2e.sh` menjalankan 7 skenario di atas lewat UI nyata (klik dan ketik dengan
`xdotool`, screenshot dengan `scrot`), lalu memeriksa SQLite dan statistik mock API:

```bash
cd spikes/m0-pos-offline
xvfb-run -a -s "-screen 0 1280x1024x24" bash scripts/ui_e2e.sh
```

Script mengasumsikan jendela 1000x860 di Xvfb 1280x1024 tanpa window manager dan memakai
koordinat relatif jendela. Jika layout UI diubah, sesuaikan koordinat di script.

Bukti segar terakhir (17 Des 2026): **semua skenario PASS**, output lengkap ada di
`E2E-RESULTS.txt`. Ringkasan:

- Skenario 1 (50 transaksi via tombol bulk → tutup/buka aplikasi → sync):
  `mock.committed=50`, `distinct_keys=50`, `total_amount=750000`, tidak ada duplikat;
  sync ulang tidak menambah `requests` (tetap 50), sales tetap 50.
- Skenario 2 (form manual + HTTP 500): gagal dengan server `committed=0`, retry →
  `committed=1`, `total_amount=15000`.
- Skenario 3 (ACK hilang): server `committed=1` saat gagal, retry → tersinkron,
  `duplicate_requests=1`.
- Skenario 4 (timeout): server `committed=1` saat gagal, retry → tersinkron,
  `duplicate_requests=1`.
- Skenario 5 (konflik): `needs_review=1`, `committed=0`, data lokal tetap 1; sync ulang tidak
  menambah request dan state tetap `needs_review`.
- Skenario 6 (putus mid-batch): 10 tersinkron + 1 gagal; setelah lanjut total 50 tersinkron,
  `distinct_keys=50`, `total_amount=750000`.
- Skenario 7 (server mati): gagal dengan error `SYNC-01`; setelah server hidup, retry →
  `committed=1`, `total_amount=5000`.

Screenshot bukti (semua di `screenshots/`):

| File | Isi |
|---|---|
| `01-initial-empty.png` | Aplikasi kosong, form dan ringkasan status |
| `02-50-pending.png` | 50 transaksi uji tersimpan, semua **Menunggu** |
| `03-restart-50-pending.png` | Setelah aplikasi ditutup dan dibuka ulang, 50 tetap ada |
| `04-50-synced.png` | Setelah sync: 50 **Tersinkron**, server ID terisi |
| `05-form-single-pending.png` | Form manual: 1 transaksi tersimpan |
| `06-http-500-failed.png` | HTTP 500: status **Gagal — coba lagi** |
| `07-lost-ack-failed-server-committed.png` | ACK hilang: gagal walau server sudah commit |
| `08-timeout-failed.png` | Timeout: gagal, antrean tetap lokal |
| `09-needs-review.png` | Konflik: **Perlu diperiksa**, error `SYNC-02` |
| `10-mid-batch-interrupted.png` | Putus mid-batch: 10 tersinkron, 1 gagal |
| `11-mid-batch-resumed-50.png` | Setelah lanjut: 50 tersinkron |
| `12-offline-refused-failed.png` | Server mati: gagal `SYNC-01` |

Contoh tampilan setelah 50 transaksi tersinkron:

![50 transaksi tersinkron](screenshots/04-50-synced.png)

## Test dan build

```bash
cd spikes/m0-pos-offline
node --test tests/validate.test.mjs

cd src-tauri
cargo fmt --check
cargo clippy --all-targets
cargo test -- --test-threads=1
cargo build --release
```

Hasil segar (17 Des 2026):

- `node --test tests/validate.test.mjs`: **5 pass, 0 fail**.
- `cargo test -- --test-threads=1`: **2 unit test + 7 integration test, semua pass**.
  - Unit: sales+outbox tersimpan bersama; kegagalan insert outbox membatalkan insert sales.
  - Integration: 50/restart/sync, timeout, ACK hilang, putus mid-batch, HTTP 500, konflik
    `needs_review`, penolakan host non-localhost tanpa mengubah outbox.
- `cargo fmt --check`: exit 0.
- `cargo clippy --all-targets`: exit 0, **0 warning**.
- `cargo build --release`: exit 0; binary `target/release/nuvora-pos-offline` dan
  `target/release/nuvora-mock-api` terbentuk.

## Kontrak sinkronisasi

- Outbox disimpan bersama sale dalam satu transaksi SQLite; tiap sale punya satu `outbox` row
  (`sale_id UNIQUE`), `idem_key UNIQUE`, `request_hash` SHA-256 dari payload.
- `idem_key = outlet:actor:operation:client_sale_id` (POC: `outlet-1:kasir-1:sale.create:...`).
- Request: `POST /api/v2/transactions` dengan header `Idempotency-Key` dan `X-Request-Hash`.
- Server:
  - key baru + hash cocok → simpan, balas 201 + `server_id`;
  - key sama + hash sama → 200 `duplicate` + `server_id` yang sama;
  - key sama + hash beda → 409 konflik;
  - `reject_next` → 409 konflik buatan untuk uji `needs_review`.
- Client sync mengambil outbox `pending`/`failed` urut `id ASC`:
  - 2xx dengan `server_id` → `synced`;
  - 409 → `needs_review` (tidak di-retry otomatis, data lokal tetap);
  - HTTP error lain → `failed`, batch berhenti;
  - error jaringan/timeout → `failed` + `network_stopped`, batch berhenti.
- Jumlah percobaan (`attempts`) dan `last_error` disimpan; UI menampilkannya.

## Batas POC dan non-goal

- Bukan POS final: tidak ada login, katalog, stok, kas shift, QRIS, refund, absensi, payroll.
- Tidak ada Supabase, production API, atau klaim TLS/auth/RLS; mock API tanpa auth.
- Tidak ada remote HTTP config atau plugin HTTP Tauri; hanya Rust `TcpStream` ke localhost.
- Tidak ada installer/packaging (`bundle.active: false`) dan belum diuji lintas OS; E2E UI
  dijalankan di Xvfb Linux.
- DB lokal belum dienkripsi dan belum ada backup/migrasi versi schema.
- `needs_review` belum punya aksi penyelesaian di UI; keputusan alur pemilik ada di
  `PENDING_OWNER_DECISION`.
- Printer thermal tidak disentuh; audit dan status hardware **PENDING** ada di `PRINTER-AUDIT.md`.

## PENDING_OWNER_DECISION

- API runtime final: Supabase Edge Functions vs service TypeScript/Node.
- Kebijakan offline auth, sesi revoked, dan cache izin/katalog.
- QRIS manual saat POS offline.
- Offline multi-device lewat LAN/local hub.
- Enkripsi lokal dan kebijakan backup/recovery.
- Model/SKU printer target dan metode koneksi yang dibeli.
- Alur penyelesaian `needs_review` (siapa yang memeriksa dan aksi apa yang tersedia).
- Pilot vertical pertama untuk acceptance test.
