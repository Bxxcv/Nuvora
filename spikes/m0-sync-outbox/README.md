# M0 sync spike — SQLite transaction outbox

Spike terisolasi untuk membuktikan antrean transaksi offline dan sinkronisasi idempoten ke
mock API lokal. **Bukan kode produksi** dan tidak mengubah POC Tauri/PR #2.

## Yang dibuktikan

- Satu transaksi lokal dan satu baris outbox disimpan dalam **satu transaksi SQLite**.
- Outbox bertahan setelah proses berhenti; sync berikutnya adalah proses baru (restart).
- 50 transaksi offline tersinkron tanpa hilang atau dobel.
- Request diulang dengan `Idempotency-Key` yang sama hanya menghasilkan satu transaksi server.
- Timeout setelah server commit, respons hilang, koneksi putus di tengah batch, dan HTTP 500
  dapat di-retry tanpa menggandakan data.
- Konflik server menjadi `needs_review`; payload lokal tidak ditimpa diam-diam.

## Batas spike

- Ini engine sync tanpa UI. Integrasi ke aplikasi Tauri POS adalah pekerjaan terpisah.
- Mock API hanya untuk pengujian; bukan implementasi `/api/v2/*` produksi.
- Satu worker sync per database. Belum ada scheduler/backoff, auth, tenant, RLS, enkripsi, atau TLS.
- Client HTTP minimal hanya untuk mock localhost; bukan client produksi.
- Idempotency key memakai pid/waktu/urutan lokal; produksi perlu device ID persisten.
- API runtime production masih `PENDING_OWNER_DECISION` (lihat Architecture v0.2 §7).

## Dependency

- `rusqlite` (bundled): SQLite lokal tanpa server DB terpisah.
- `serde` + `serde_json`: kontrak JSON dan payload yang dikirim apa adanya.
- `sha2`: request hash SHA-256 untuk idempotency; hash non-kripto tidak cukup untuk mendeteksi payload berbeda.

## Kontrak mock API

`POST /api/v2/transactions`

Header:

| Header | Isi |
|---|---|
| `Idempotency-Key` | `<outlet>:<actor>:sale.create:<client_sale_id>` |
| `X-Request-Hash` | SHA-256 hex dari body JSON yang dikirim |
| `Content-Type` | `application/json` |

Body (urutan field stabil):

```json
{
  "client_sale_id": "outlet-1-kasir-1-<pid>-<ms>-<seq>",
  "outlet_id": "outlet-1",
  "actor_id": "kasir-1",
  "operation": "sale.create",
  "name": "Transaksi uji 01",
  "amount": 15000,
  "occurred_at_ms": 1760000000000
}
```

Respons:

| Status | Arti | Perilaku client |
|---|---|---|
| `201` | Transaksi baru diterima | `synced` + simpan `server_id` |
| `200` | Duplikat key + hash sama | `synced`, tidak menambah transaksi server |
| `409` | Konflik key/hash atau penolakan uji | `needs_review`, payload lokal tetap |
| `5xx` | Gagal sementara | `failed`, dicoba lagi pada sync berikutnya |
| timeout/putus | ACK tidak diterima | `failed`, dicoba lagi dengan key sama |

Server memeriksa ulang hash body. Key sama dengan body berbeda ditolak `409`.

## Skema lokal

| Tabel | Isi |
|---|---|
| `sales` | Transaksi lokal: `client_sale_id`, outlet, aktor, operasi, nama, nominal, waktu |
| `outbox` | `sale_id` unik, `idem_key` unik, `request_hash`, `payload`, `state`, `attempts`, `last_error`, `server_id` |

State outbox: `pending`, `failed`, `needs_review`, `synced`. Sync mengambil `pending` dan
`failed` berurutan, menaikkan `attempts`, lalu menandai hasilnya. Outbox tidak dihapus setelah
ACK agar status dan audit tetap terlihat.

## Perintah

```bash
cargo test

# Tambah 50 transaksi offline (tidak menghubungi server)
cargo run --bin nuvora-sync-spike -- add --data-dir /tmp/nuvora-sync-50 --count 50

# Proses baru: status setelah "restart"
cargo run --bin nuvora-sync-spike -- status --data-dir /tmp/nuvora-sync-50

# Jalankan mock API di terminal lain
cargo run --bin nuvora-mock-api
# lalu sync memakai URL yang dicetak
cargo run --bin nuvora-sync-spike -- sync --data-dir /tmp/nuvora-sync-50 \
  --server http://127.0.0.1:<port> --timeout-ms 2000
```

Setiap perintah `add`, `status`, dan `sync` adalah proses terpisah dengan file SQLite yang sama.
Itulah bukti restart untuk spike ini.

## Skenario test

| Test | Bukti yang diharapkan |
|---|---|
| `lima_puluh_transaksi_offline_restart_lalu_sync_tanpa_duplikasi` | 50 lokal → restart → 50 sync; server 50; sync ulang tidak mengirim apa pun |
| `timeout_setelah_server_menerima_tidak_menggandakan_transaksi` | Request pertama timeout setelah commit; retry dedup; server tetap 1 |
| `respons_hilang_setelah_commit_dipulihkan_dengan_idempotency_key` | Respons diputus setelah commit; retry dedup; server tetap 1 |
| `koneksi_putus_di_tengah_batch_aman_diulang` | 10 tersinkron, 40 tertahan; lanjutkan → 50, total nominal tetap |
| `server_500_diulang_setelah_server_pulih` | HTTP 500 pertama → `failed`; sync berikutnya sukses |
| `konflik_menjadi_needs_review_bukan_overwrite` | `409` → `needs_review`; sync ulang tidak mengirim; data lokal utuh |
| unit `kegagalan_outbox_membatalkan_transaksi_lokal` | Trigger gagal pada outbox → jumlah `sales` dan `outbox` sama-sama 0 |

## Hasil eksekusi

Dijalankan 15 Desember 2026 di VPS Debian 13 (rustc/cargo 1.99.0):

- `cargo fmt --check`: PASS.
- `cargo clippy --all-targets`: PASS tanpa warning.
- `cargo test`: 2 unit + 6 integration test PASS.
- `cargo build --release`: PASS.

Skenario manual 50 transaksi (setiap perintah proses terpisah):

```text
add 50 offline      -> local_sales=50 pending=50
status (restart)    -> local_sales=50 pending=50 synced=0
sync                -> attempted=50 synced=50 failed=0
server stats        -> committed=50 distinct_keys=50 total_amount=750000
sync ulang          -> attempted=0
kirim ulang 2x      -> committed tetap 50, duplicate_requests=2
SQLite integrity    -> ok
```

Test timeout, respons hilang, koneksi putus di tengah batch, HTTP 500, dan konflik
`needs_review` lulus di `tests/offline_sync.rs`. Bukti lengkap ada di laporan PR.

Printer fisik: **PENDING hardware**; lihat `PRINTER-AUDIT.md`.

## Risiko dan keputusan pending

- API runtime, auth/tenant/RLS, offline auth, QRIS offline, dan LAN multi-device belum diputuskan.
- Retry otomatis masih manual (jalankan `sync` lagi); belum ada backoff/lease multi-worker.
- Ukuran payload/outbox belum dibatasi; belum ada retensi/compaction.
- Printer fisik tidak tersedia; lihat `PRINTER-AUDIT.md`.
- Hardening POC tercatat di `HARDENING-NOTES.md`.
