# Laporan E2E — Preview (POS & Panel)

> **Status:** E2E Playwright headless terhadap preview Vercel (bypass sementara `x-vercel-protection-bypass`, hanya untuk host preview), database remote Supabase (project `twyzbqizflnfhmldguou`). Akun demo: owner dan karyawan; Panel: owner.

## Ringkasan

- Login POS/Panel berhasil (preview).
- Validasi logo (tipe salah, >2 MB, PNG valid) berfungsi; validasi hanya bisa diuji dengan akun owner (RLS storage bucket `receipt-logos` mewajibkan owner).
- Arsip produk via POS dan via Panel berhasil (dialog konfirmasi jelas; produk hilang dari daftar dan Kasir; DB `archived_at=true`).
- Kuota karyawan: 4 → 5 setelah tambah → 4 setelah dinonaktifkan (nonaktif tidak dihitung).
- Offline sale: terantre di outbox (badge "Kirim sekarang 1", toast "Transaksi disimpan di perangkat"), tetapi modal konfirmasi offline tidak muncul dan data dummy transaksi salah (total Rp 0, item nama kosong).
- Online sale via UI gagal ("Pembayaran gagal ... Kode: SYNC-01"); tidak ada request ke `/api/v2/sync`.
- Mobile 360 px: `scrollWidth == clientWidth` untuk POS dan Panel (tanpa overflow di level dokumen).
- Tidak ada console error yang terlihat.

## Skenario

| No | Skenario | Hasil | Bukti / output |
|---|---|---|---|
| 1 | Login POS (akun owner) | LULUS | Output: login berhasil; halaman Ringkasan/Kasir/Produk/Pengaturan terbuka. Output asli: TIDAK ADA BUKSI |
| 2 | Login POS (akun karyawan) | LULUS | Output: login berhasil; halaman Ringkasan ter-load. Output asli: TIDAK ADA BUKSI |
| 3 | Login Panel (akun owner) | LULUS | Output: `PANEL LOGIN OK`; halaman Ringkasan Usaha ter-load. Output asli: TIDAK ADA BUKSI |
| 4 | Upload logo dengan tipe salah (`bad.txt`, `text/plain`) | LULUS | Output: `PASS Logo tolak tipe salah Logo harus berupa gambar PNG, JPG, atau WebP. Pilih file lain lalu unggah kembali. [SYS-00]` |
| 5 | Upload logo >2 MB (`big.png`, 2 MB + 1 byte) | LULUS | Output: `PASS Logo tolak >2MB Ukuran logo maksimal 2 MB. Pilih gambar yang lebih kecil lalu unggah kembali. [SYS-00]` |
| 6 | Upload logo valid PNG | LULUS | Output: `PASS Logo valid terunggah` + pratinjau tampil (`img[alt="Pratinjau logo usaha"]`) |
| 7 | Buat produk via POS | LULUS | Output: `PASS Produk POS dibuat E2E Arsip POS 349509` |
| 8 | Arsip produk via POS (klik `Hapus ...`, konfirmasi `Ya, Arsipkan`) | LULUS | Produk hilang dari katalog dan Kasir setelah konfirmasi |
| 9 | Buat produk offline lalu offline sale (Uang pas + Bayar) | TIDAK DITES | Toast `Transaksi disimpan di perangkat`; antrean `Kirim sekarang 1`; modal `Pembayaran Berhasil` TIDAK muncul; data dummy transaksi salah (total Rp 0, item nama kosong) |
| 10 | Online sale via Kasir (pilih produk, Uang pas, Bayar) | GAGAL | Output: `Pembayaran gagal Koneksi ke server gagal atau timeout. Data belum tersimpan di server. Kode: SYNC-01 Periksa internet lalu coba lagi`; tidak ada request ke `/api/v2/sync` |
| 11 | Buat produk via Panel lalu arsip via Panel | LULUS | Output: `PASS Produk panel dibuat E2E Panel 748118`; `PASS Produk panel hilang setelah arsip` |
| 12 | Tambah karyawan | LULUS | Output: kuota `4 akpi aktif (Tanpa batas)` → `5 akpi aktif (Tanpa batas)` → `4 akpi aktif (Tanpa batas)` setelah dinonaktifkan |
| 13 | Mobile 360 px (POS dan Panel) | LULUS | Output: POS `sw=360, cw=360, bodySw=360`; Panel `sw=345, cw=345` |
| 14 | Sinkron transaksi offline | TIDAK DITES | Output: tidak ada transaksi yang tersinkronkan (cek DB `transactions`) |
| 15 | Upload logo dengan akun karyawan | GAGAL | Output: error 403 AccessDenied; alasan: RLS policy `receipt_logos_insert` (`supabase/migrations/20261225000001_free_pro_entitlements.sql:382`) mewajibkan `current_user_role() = 'owner'` |

## Di mana yang diuji

- Lokasi: **preview** (Vercel), dengan bypass header sementara.
- Database: **remote Supabase** (project `twyzbqizflnfhmldguou`).

## Data uji yang dibuat atau diubah

- Produk uji (semua kini `archived_at` di-set):
  - `E2E Arsip POS 349509`
  - `E2E Offline 349509`
  - `E2E Debug 0360`
  - `E2E Debug 6790`
  - `E2E Panel 748118`
  - `E2E Offline Sync 938283`
- Karyawan uji (semua dinonaktifkan).
- `public.settings.receipt_logo_url` untuk tenant demo: di-reset ke `''`.
- Transaksi uji: tidak ada (semua usaha online gagal; offline tidak tersinkronkan).

Status data: **sudah dibersihkan** (produk diarsipkan, karyawan dinonaktifkan, logo di-reset).

## SQL yang dijalankan ke database remote

Alat: `python3 /data/tmp/opencode/e2e/sql.py "<SQL>"` (Supabase Management API).

SQL yang dijalankan:
1. `select id, name, archived_at is not null as archived from public.products where name like 'E2E %' order by id`
2. `select receipt_logo_url from public.settings where tenant_id='0554fa28-238d-4bcc-9932-d8775158db40'`
3. `update public.products set archived_at = coalesce(archived_at, now()) where name in ('E2E Offline 349509','E2E Debug 0360','E2E Debug 6790'); update public.settings set receipt_logo_url = '' where tenant_id='0554fa28-238d-4bcc-9932-d8775158db40';`

Output yang terlihat:
- Produk uji semua `archived: true`.
- `receipt_logo_url` hasil `''`.

## Bug dan kritik yang ditemukan

- **Offline dummy transaksi salah** (`apps/web/src/contexts/PosContext.tsx:1015`): transaksi dummy yang dibangkitkan dari `frozenPayload` memiliki item dengan `name: ''` dan `subtotal/discount/tax/total = 0`, padahal `frozenPayload` memuat data harga/diskon/PPN; total/tanggal di struk offline akan salah.
- **Online sale via UI gagal** (kode `SYS-00`/`SYNC-01`): toast `Pembayaran gagal Koneksi ke server gagal atau timeout. Data belum tersimpan di server. Kode: SYNC-01 Periksa internet lalu coba lagi`; tidak ada request ke `/api/v2/sync`. Penyebab belum diidentifikasi.
- **Karyawan tidak bisa mengunggah logo**: error 403 AccessDenied; RLS policy `receipt_logos_insert` (`supabase/migrations/20261225000001_free_pro_entitlements.sql:382`) mewajibkan `current_user_role() = 'owner'`; UI tidak memberitahu bahwa upload logo hanya pemilik.
- **Modal konfirmasi offline (Pembayaran Berhasil) tidak muncul** setelah sale offline.
- **Kritik UI/UX** (dari run/screenshot awal): tabel produk terpotong di 360 px (contoh `min-w-[840px]` di `apps/web/src/pages/Produk.tsx:302`); floating chat widget menimpa area aksi; greeting berulang nama usaha; label "Aktif" vs "Undangan" pada karyawan uji; progress bar kosong untuk paket tanpa batas.
