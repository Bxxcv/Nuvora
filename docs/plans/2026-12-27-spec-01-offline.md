# Rencana: Spec 01-Offline v1

**Tanggal:** 27 Des 2026  
**Spec:** `docs/specs/01-offline.md`  
**Status fondasi:** ✅ offlineDb.ts, endpoint sync, migration/test SQL sudah ada  
**Yang tersisa:** Integrasi kasir, sync worker, UI antrean, cache produk

---

## Tugas

### ☑ 1. Kasir tulis ke outbox (online & offline) — commit 3a2a1ef
**Tujuan:** Ubah `createSale` di `PosContext.tsx` dari panggil `create_sale_v2` langsung ke:
- Online: tulis outbox → kirim sync → hapus outbox → return hasil
- Offline: tulis outbox → return pending → sync nanti

**File:** 
- `apps/web/src/contexts/PosContext.tsx` (fungsi `createSale`, ~20 baris)
- `apps/web/src/lib/offlineDb.ts` (tambah helper `createOutboxFromPayload` jika perlu)

**Selesai jika:**
- Online: transaksi sukses, outbox kosong, `transactions` ter-refresh
- Offline (simulator): transaksi masuk outbox, toast "Tersimpan di perangkat"
- Error online: outbox kosong, error dilempar ke UI
- Tidak ada panggilan `create_sale_v2` langsung

**Perintah cek:**
```bash
# Build pass
cd apps/web && npm run build
# Grep tidak ada create_sale_v2 di PosContext
grep -n "create_sale_v2" apps/web/src/contexts/PosContext.tsx
```

---

### ☐ 2. Sync worker: kirim outbox saat app dibuka dan online lagi
**Tujuan:** Background worker yang:
- Load outbox user saat ini
- Kirim satu per satu ke `/api/v2/sync` urut waktu
- Sukses: hapus dari outbox, update local state
- Gagal jaringan: backoff, retry
- Gagal server (409, 400): tandai `rejected`, lanjut berikutnya

**File:**
- `apps/web/src/lib/syncWorker.ts` (baru, ~150 baris)
- `apps/web/src/contexts/PosContext.tsx` (panggil worker di `useEffect` saat `profile` ready dan online)

**Selesai jika:**
- App dibuka: outbox terkirim otomatis (log di console)
- Online lagi (toggle airplane mode): sync otomatis
- Error 409: status `rejected`, tidak retry
- Error 5xx: retry 3x dengan backoff
- Tidak ada race condition (satu worker per session)

**Perintah cek:**
```bash
# Build pass
cd apps/web && npm run build
# Test manual: buat transaksi offline, online lagi, cek console log sync
```

---

### ☐ 3. UI antrean: badge, tombol kirim, peringatan keluar
**Tujuan:** User tahu ada antrean dan bisa paksa kirim.

**File:**
- `apps/web/src/components/OutboxBadge.tsx` (baru, komponen badge jumlah antrean)
- `apps/web/src/pages/Kasir.tsx` (tambah badge di header, tombol "Kirim sekarang")
- `apps/web/src/contexts/PosContext.tsx` (tambah `outboxCount` state, `triggerSync` function)
- `apps/web/src/pages/Auth.tsx` atau modal logout (peringatan jika `outboxCount > 0`)

**Selesai jika:**
- Badge muncul dengan jumlah tepat (update real-time)
- Tombol "Kirim sekarang" panggil sync, disable saat sedang kirim
- Logout dengan antrean: modal konfirmasi "Ada X transaksi belum terkirim"
- Badge hilang saat outbox kosong

**Perintah cek:**
```bash
# Build pass
cd apps/web && npm run build
# Manual: buat 2 txn offline, cek badge "2", klik kirim, badge jadi "0"
```

---

### ☐ 4. PWA cache produk offline
**Tujuan:** Produk tersedia saat buka kasir offline pertama kali.

**File:**
- `apps/web/vite.config.ts` (tambah runtimeCaching pattern untuk `/api/products` atau Supabase REST)
- `apps/web/src/contexts/PosContext.tsx` (panggil `saveCatalog(products)` setiap refresh sukses)

**Selesai jika:**
- Offline pertama: produk muncul dari IndexedDB (bukan dari cache HTTP)
- Online refresh: produk update di IndexedDB
- Mode pesawat: kasir buka, produk tampil lengkap

**Perintah cek:**
```bash
# Build pass
cd apps/web && npm run build
# Manual: online refresh produk, offline (airplane), reload app, produk tampil
# DevTools > Application > IndexedDB > nuvora-pos > settings > catalog:products
```

---

### ☐ 5. Test SQL masuk run.sh
**Tujuan:** `specs_offline_sale_v3.test.sql` dijalankan otomatis.

**File:**
- `supabase/tests/run.sh` (tambah `specs_offline_sale_v3.test.sql` ke daftar)

**Selesai jika:**
- `./supabase/tests/run.sh` menjalankan test offline
- Output: `specs_offline_sale_v3_test_pass`

**Perintah cek:**
```bash
cd supabase && ./tests/run.sh 2>&1 | grep specs_offline
```

---

### ☐ 6. Manual E2E test dengan demo account
**Tujuan:** Verifikasi 9 butir tes spec 01-offline di browser real.

**Butir:**
1. Mode pesawat 10 transaksi, online: tepat 10 di server
2. Putus setelah server menyimpan: kirim ulang tidak dobel
3. Harga berubah saat offline: total sama dengan struk, ditandai
4. Jual 23.50, sinkron besok: tanggal kejadian
5. Dua HP jual stok terakhir: dua-duanya masuk, minus ditandai (simulasi: 2 tab)
6. Izin dicabut saat offline: masuk dan ditandai (edit manual DB)
7. Tutup paksa, buka tanpa internet: produk dan antrean ada
8. QRIS menunggu tidak mengurangi stok
9. Login user lain: antrean user lama tidak terkirim

**Selesai jika:**
- 7 butir lulus dengan screenshot
- 2 butir (izin dicabut, dua HP) ditandai `BELUM_DIVERIFIKASI` dengan alasan

**Perintah cek:**
```
Checklist manual + screenshot di docs/plans/2026-12-27-spec-01-offline-hasil.md
```

---

### ☐ 7. Git push ke main
**Tujuan:** Push semua commit ke remote.

**Selesai jika:**
- `git push origin main` sukses
- GitHub Actions (jika ada) pass

**Perintah cek:**
```bash
git push origin main && git log origin/main..HEAD
# Output: "Everything up-to-date"
```

---

## Catatan
- Satu tugas selesai → commit → tugas berikutnya
- Build error → fix dulu sebelum lanjut
- Tugas 1-5 bisa paralel (tapi mandor kirim serial ke tukang)
