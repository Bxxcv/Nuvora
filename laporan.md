# Laporan — Perbaikan P0 Penjualan Online & Transaksi Offline

## Ringkasan

- Root cause offline: transaksi dummy yang dibangkitkan dari `frozenPayload` di `apps/web/src/contexts/PosContext.tsx` (blok `const dummyTransaction`) memakai `name: ''`, `total: 0`, `subtotal/discount/tax/total = 0`, padahal `frozenPayload` memuat harga/diskon; total dan nama item di struk offline menjadi salah.
- Root cause online: permintaan ke `/api/v2/sync` dibangkitkan inline di `PosContext.tsx` (fetch + `Authorization: Bearer ${await supabase.auth.getSession()...}` di dalam template) tanpa resolusi token dulu; token bisa menjadi kosong dan error jaringan (SYNC-01) tanpa request yang tervalidasi.

## Perubahan

- `apps/web/src/lib/saleSyncClient.js` (baru):
  - `buildOfflineDummyTransaction({ frozenPayload, products, idempotencyKey })` — membangkitkan dummy transaction dengan item yang memakai nama/image/kategori dari lookup `products` dan total/subtotal/diskon yang dihitung dari harga, qty, dan diskon item.
  - `postSaleToSync({ supabase, fetchImpl, idempotencyKey, payload })` — mengambil token dari sesi terlebih dahulu (melempar `Sesi tidak tersedia` kalau tidak ada), lalu mengirim `POST /api/v2/sync` dengan header `Authorization: Bearer <token>` dan body `{ operation: 'sale.create', idempotency_key, payload }`; melempar error bila respons bukan `{ ok: true, sale }`.
- `apps/web/src/contexts/PosContext.tsx`:
  - import helper dari `../lib/saleSyncClient.js`.
  - blok dummy offline kini memanggil `buildOfflineDummyTransaction({ frozenPayload, products, idempotencyKey })`.
  - blok online kini memanggil `postSaleToSync({ supabase, idempotencyKey, payload: frozenPayload })` lalu `mapTransaction(...)`; blok fetch inline diganti.
- `apps/web/tests/saleSyncClient.test.mjs` (baru): 3 test (dummy offline dengan diskon persen; `postSaleToSync` mengirim request dengan header Authorization benar; tanpa token sesi ditolak).

## Bukti

- `node --test apps/web/tests/saleSyncClient.test.mjs` → 3/3 PASS (test ditulis dulu, gagal dengan `ERR_MODULE_NOT_FOUND` sebelum modul dibuat).
- `node --test apps/web/tests/sync-api.test.mjs` → 16/16 PASS.
- `cd apps/web && npm run build` → exit 0.
- `cd apps/web && npm run lint` → exit 0.
- `npm run build` (root) → exit 0.

## Catatan

- Modal sukses offline (`PaymentSuccessModal`) dibuka dari transaksi yang dikembalikan `createSale`; dengan dummy yang kini benar (item bernama, total sesuai harga/qty/diskon), data pada modal/struk menjadi konsisten.
- Tidak ada perubahan database; tidak ada perubahan kode lain.

## Perbaikan lanjutan (commit `28e34ef`, branch `fix/penjualan`)

Checkout online masih `SYS-00` dan log Supabase tidak ada panggilan `create_sale_v3` — karena kode sebelumnya mengirim lewat HTTP `POST /api/v2/sync` yang tidak terpanggil/digagalkan gateway, bukan karena RPC hilang.

- `apps/web/src/lib/saleSyncClient.js` (`postSaleToSync`): ganti `fetch('/api/v2/sync')` → `supabase.rpc('create_sale_v3', { idempotency_key, payload })` langsung (`create_kasbon_sale` kalau `payment_method === 'Kasbon'`); token sesi diambil dulu (`Sesi tidak tersedia` kalau kosong); error RPC dilemparkan utuh agar pesan asli server muncul di toast.
- `apps/web/src/lib/syncWorker.ts` (`sendRow`, pengirim outbox): ganti `fetch('/api/v2/sync')` → `supabase.rpc(...)` dengan payload & kunci idempotensi sama. RPC ditolak server → outbox ditandai `rejected`, `last_error` = pesan asli, berhenti coba ulang. Gangguan jaringan/transport → outbox tetap `pending`, coba ulang dengan backoff (maks 3 kali).
- `apps/web/src/lib/api.ts`: pesan `SYS-00` sekarang sertakan respons asli server di `cause` untuk diagnosis.
- `apps/web/tests/saleSyncClient.test.mjs`: uji `postSaleToSync` memanggil `create_sale_v3`/`create_kasbon_sale` dengan kunci & payload benar, tolak tanpa token sesi, dilemparkan error RPC.

## Verifikasi (branch `fix/penjualan`, commit `28e34ef`)

- `node --test apps/web/tests/saleSyncClient.test.mjs apps/web/tests/sync-api.test.mjs` → **21/21 PASS**.
- `cd apps/web && npm run build` → exit 0 (PWA ter-build, tanpa error).
- `cd apps/web && npm run lint` → exit 0.
- Tidak ada perubahan database / migrasi; database remote tidak disentuh. Tidak ada merge ke main.

## Verifikasi preview sebelumnya (sejarah)

- Endpoint `POST /api/v2/sync` pada deployment lama `fix/penjualan` (`nuvora-lhvl7t71t-...`, sha `3c412f4`): **401 LOGIN-01** body verbawa dari `sync.js` — endpoint hidup, env `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` tersedia (nama saja, nilai tidak ditampilkan), validasi token berjalan. (via `vercel curl`; token tidak dicatat.)
- Preview yang diuji user (`nuvora-hrlwuidsb-...`) adalah deployment `fix/batch-1` (sha `d0eb66e`), **belum memuat perbaikan** ini. Perbaikan sekarang ada di branch `fix/penjualan` (commit `28e34ef`), siap di-deploy ulang.

## Data uji

- Tidak ada perubahan data uji (tidak ada eksekusi SQL; database tidak disentuh).
# Status arah project — 30 Des 2026

PR #9 (`fix/keuangan-pos`) sudah merged ke `main` pada commit `ad3d836`. Fitur pencatatan pengeluaran/pembelian POS dan pemantauan Keuangan Panel ada di source saat ini (`apps/web/src/pages/KeuanganPos.tsx`, `apps/panel/src/pages/FinanceMonitorPage.tsx`); izinnya memakai `purchase_access` dan ditegakkan RPC/RLS. Migration PR #9 tetap bagian dari main; jangan apply migration remote tanpa cek status database.

## Backlog aktif

1. **P0 — POS mobile/layout:** POS memakai shell viewport dan scroll internal di `apps/web/src/App.tsx`; Panel kini memakai viewport tetap dan area konten yang scroll agar header mobile tidak ikut bergerak. Lint/build lulus, tetapi cek perangkat/browser HP nyata masih pending.
2. **P0 — Logo struk:** policy storage membatasi upload ke pemilik Pro (`supabase/migrations/20261225000001_free_pro_entitlements.sql`). UI POS kini hanya menampilkan aksi upload/hapus untuk pemilik dan menjelaskan penolakan izin; uji live dengan akun pemilik Pro masih pending.
3. **P1 — Keuangan POS:** fallback menu Keuangan untuk pemilik sudah ditambahkan bila pemeriksaan izin UI gagal; server tetap sumber otorisasi dan karyawan tetap dibatasi `purchase_access`.
4. **P1 — Rilis:** lint/build POS dan Panel serta `bash supabase/tests/run.sh` lulus. Belum ada perubahan database remote; langkah verifikasi tersisa adalah uji akun owner/karyawan Pro pada perangkat HP. Jangan merge sendiri; buat PR dari `main`.

## Keputusan / batasan

- Tidak ada perubahan pada harga, aturan Pro, atau izin server. Upload logo tetap hanya pemilik Paket Pro.
- Jangan mengubah database remote atau menerapkan migration dari sesi coding.
- `docs/specs/00-index.md` dan spec terkait adalah aturan produk aktif; `STATUS.md` dan bukti bertanggal menentukan status implementasi.

# Laporan — Perbaikan P0 Penjualan Online & Transaksi Offline
