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

## Verifikasi preview (bukti lanjutan)

- Endpoint `POST /api/v2/sync` pada deployment `fix/penjualan` (commit `3c412f4`, URL `nuvora-lhvl7t71t-unrageunrage-5385s-projects.vercel.app`): **401 LOGIN-01**, body `{code:"LOGIN-01", title:"Sesi Masuk Tidak Ditemukan", message:"Token login tidak tersedia atau sesi sudah berakhir.", action:"Silakan masuk kembali ke aplikasi."}` — endpoint hidup, environment server tersedia, validasi token berjalan (bukan SYS-00 dan bukan "tidak ada request ke database"). (Dikerjakan via `vercel curl` karena deployment dilindungi Vercel Auth; token tidak dicatat.)
- Log fungsi Vercel (`vercel logs --project prj_3dvnbIfOGPN2ZPsskunO0C0NUzsu --deployment dpl_3m1FReQMur8tzVu5bJjxS3h8GNkk`): 0 record error (logger hanya mencetak status ≥500; respons 401 validasi bersih).
- File API ter-deploy: `apps/web/api/v2/sync.js` ada di commit `3c412f4` dan ter-build ke deployment `fix/penjualan`; respons di atas verbawa dari `sync.js` (bukti file tersebut yang berjalan).
- Environment server `sync.js` (nama saja, nilai tidak ditampilkan): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Secret, Production + Preview) via `vercel env ls --project prj_3dvnbIfOGPN2ZPsskunO0C0NUzsu`.

## Penyebab preview masih gagal saat diuji user

Preview yang diuji user (`nuvora-hrlwuidsb-unrageunrage-5385s-projects.vercel.app`) adalah deployment `fix/batch-1` (sha `d0eb66e`), **belum mengandung perbaikan `3c412f4`**. Perbaikan sudah ter-deploy terpisah di deployment `fix/penjualan` (`nuvora-lhvl7t71t-...`, sha `3c412f4`). Tidak ada merge ke main, database remote tidak disentuh.

## Data uji

- Tidak ada perubahan data uji (tidak ada eksekusi SQL; database tidak disentuh).
