# Rencana: Spec 01-Offline v1 (versi perbaikan)

**Tanggal:** 27 Des 2026  
**Spec:** `docs/specs/01-offline.md`  
**Status:** commit `3a2a1ef` sudah ada (tugas 1 asli) tetapi build masih merah. Penyebabnya ada di tugas 1 di bawah.

Tugas (maks 8):

### ☐ 1. Perbaiki fondasi tipe, outbox, dan payload struk

**Tujuan:** 
- Tambah `SalePayloadItem` dan `SalePayload` ke `apps/web/src/lib/types.ts` (sedang diimpor di `apps/web/src/contexts/PosContext.tsx:8` dan `apps/web/src/lib/offlineDb.ts:3` tetapi tidak ada di types.ts).
- `OutboxRow` (`apps/web/src/lib/offlineDb.ts:4`) tambah `idempotency_key: string`; `saveSaleToOutbox` (`apps/web/src/lib/offlineDb.ts:125`) terima `idempotency_key` dan simpan.
- `createSale` (`apps/web/src/contexts/PosContext.tsx:717`) teruskan `idempotencyKey` ke `saveSaleToOutbox`, freeze payload dengan harga/diskon tiap item (price, discount_type, discount_percent/nominal), tax_rate (dari settings), occurred_at, invoice_no.
- Hapus field `PosValue` yang belum diimplementasikan (`queueCount`, `flushOutbox`, `localHeldOrders`) serta state/import yang tidak terpakai di `PosContext.tsx:291-293` dan value object di `:862-873`.

**File:**
- `apps/web/src/lib/types.ts`
- `apps/web/src/lib/offlineDb.ts`
- `apps/web/src/contexts/PosContext.tsx`

**Selesai jika:**
- `cd apps/web && npm run build` sukses.
- `grep -n "SalePayload" apps/web/src/lib/types.ts` menemukan definisi.
- Outbox row menyimpan idempotency_key.
- `create_sale_v2` tidak ada di PosContext.

**Perintah cek:**
```bash
cd apps/web && npm run build
grep -n "SalePayload" apps/web/src/lib/types.ts
grep -n "create_sale_v2" apps/web/src/contexts/PosContext.tsx
```

### ☐ 2. Sync worker: kirim outbox saat app dibuka dan online lagi

**Tujuan:** 
- File `apps/web/src/lib/syncWorker.ts` baru: konsol `listOutbox`, kirim baris `status === 'pending'` dan `next_retry_at <= Date.now()` satu per satu ke `/api/v2/sync` (operation `sale.create`, idempotency_key = row.idempotency_key, payload = row.payload, Authorization bearer dari sesi supabase).
- Sukses → `deleteOutbox(row.id)` + callback refresh transaksi.
- Jaringan gagal (fetch throw / timeout) → backoff: `attempts+1`, `next_retry_at = now + backoff` (cap), status tetap `pending`; retry maks 3x lalu tetap pending (bisa dikirim manual lewat trigger).
- Server menolak (4xx seperti 409/400) → `updateOutbox(row.id, { status: 'rejected', last_error })` dan lanjut baris berikutnya.
- Satu worker per session (guard modul) untuk menghindari race.
- Integrasi di PosContext: effect saat `profile` ready memanggil worker; event `online` memanggil ulang.

**File:**
- `apps/web/src/lib/syncWorker.ts`
- `apps/web/src/contexts/PosContext.tsx`

**Selesai jika:**
- build pass.
- App dibuka: outbox terkirim otomatis (log console).
- Online lagi (toggle airplane mode): sync otomatis.
- Error 409: status `rejected`, tidak retry.
- Error 5xx: retry 3x dengan backoff.
- Tidak ada race condition.

**Perintah cek:**
```bash
cd apps/web && npm run build
# Test manual: buat transaksi offline, online lagi, cek console log sync
```

### ☐ 3. UI antrean: badge, tombol kirim, peringatan keluar

**Tujuan:**
- `apps/web/src/components/OutboxBadge.tsx` baru: badge jumlah antrean.
- `apps/web/src/pages/Kasir.tsx`: tampilkan badge di header kasir, tombol "Kirim sekarang".
- `apps/web/src/contexts/PosContext.tsx`: state `queueCount` (jumlah antrean untuk user aktif), `triggerSync`/`flushOutbox` memanggil worker sekali; `signOut` berisi peringatan jika antrean > 0.

**File:**
- `apps/web/src/components/OutboxBadge.tsx`
- `apps/web/src/pages/Kasir.tsx`
- `apps/web/src/contexts/PosContext.tsx`

**Selesai jika:**
- Badge muncul dengan jumlah tepat (update real-time).
- Tombol "Kirim sekarang" panggil sync, disable saat sedang kirim.
- Logout dengan antrean: modal konfirmasi "Ada X transaksi belum terkirim".
- Badge hilang saat outbox kosong.

**Perintah cek:**
```bash
cd apps/web && npm run build
# Manual: buat 2 txn offline, cek badge "2", klik kirim, badge jadi "0"
```

### ☐ 4. Verifikasi PWA cache produk offline

Tidak ada file perubahan: `PosContext.tsx:586` sudah `void saveCatalog(mappedProducts)` pada refresh sukses, dan fallback `loadCatalog` di `PosContext.tsx:605-612` saat refresh gagal.

**Selesai jika:**
- `grep -n "saveCatalog" apps/web/src/contexts/PosContext.tsx` dan `grep -n "loadCatalog" apps/web/src/contexts/PosContext.tsx` menemukan pemanggilan.
- Produk tampil dari IndexedDB saat offline pertama (manual).

### ☐ 5. Verifikasi test SQL masuk run.sh

Tidak ada file perubahan: `supabase/tests/run.sh:50` sudah mem-loop `"$ROOT"/supabase/tests/*.test.sql`; test `supabase/tests/specs_offline_sale_v3.test.sql:130` mengembalikan `specs_offline_sale_v3_test_pass`.

**Selesai jika:**
- `cd supabase && ./tests/run.sh 2>&1 | grep specs_offline` menampilkan pass (jika docker tersedia).

### ☐ 6. Verifikasi 9 butir tes spec 01

Checklist manual; tandai BELUM_DIVERIFIKASI untuk butir yang tidak diverifikasi (Playwright diparkir).

**Selesai jika:**
- Semua butir tercatat dengan bukti atau BELUM_DIVERIFIKASI.

Catatan:
- Jangan push main (alur branch feat/vps-setup).
- Satu nomor spec selesai → laporan → berhenti.
