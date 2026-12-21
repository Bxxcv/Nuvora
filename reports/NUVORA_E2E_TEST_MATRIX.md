# NUVORA E2E TEST MATRIX

Tanggal: 20 Desember 2026 · Sumber: `reports/NUVORA_E2E_AUDIT.md` · Bukti: `reports/artifacts/`
Status: PASS · FAIL · BLOCKED · NOT TESTED · PENDING_OWNER_DECISION

## POS (apps/web)

| Halaman / Skenario | Status | Catatan |
|---|---|---|
| Guard akses tanpa login (`#/kasir`) | PASS | Form login tampil, dashboard tidak |
| Login akun demo | PASS | `demo@gmail.com`, tenant demo, paket GRATIS |
| Ringkasan | PASS | KPI nyata, grafik, produk terlaris, transaksi terbaru |
| Kasir — load produk & filter kategori | PASS | 20 produk, 7 kategori |
| Kasir — cari produk | PASS | 5 hasil untuk "Air Mineral" |
| Kasir — tambah ke keranjang, `+` qty, total | PASS | 2 item Rp 8.000 |
| Kasir — transaksi tunai | PASS | TRX-261220-333F0A, Rp 4.000, Tersinkronisasi |
| Kasir — QRIS manual (belum verifikasi) | PASS | Menunggu Verifikasi; stok tidak berubah |
| Kasir — verifikasi QRIS | NOT TESTED | Butuh keputusan siapa yang boleh verifikasi |
| Transaksi — daftar & status | PASS | Baris baru terlihat, status sesuai |
| Produk — daftar | PASS | 20 produk |
| Produk — tambah/ubah/hapus | NOT TESTED | Mengubah katalog demo; belum diuji |
| Stok — daftar & konsistensi ledger | PASS | 80 → 79 setelah penjualan tunai |
| Stok — restok | NOT TESTED | Mengubah stok existing |
| Pelanggan — daftar | PASS | Kosong (0 pelanggan) |
| Pelanggan — CRUD | NOT TESTED | Belum diuji |
| Laporan | BLOCKED | Paket GRATIS: fitur dikunci Pro (sesuai PRD) |
| Chat Layanan | PASS (load) | Kirim pesan / realtime / lampiran NOT TESTED |
| Pengaturan | PASS (load) | Simpan perubahan NOT TESTED |
| Role Karyawan (menu & izin) | NOT TESTED | Tidak ada akun uji karyawan |
| Sesi: LOGIN-02 (5 salah), LOGIN-03, kedaluwarsa | NOT TESTED | Belum diuji |
| Persistensi setelah reload | PASS | Tetap login, data konsisten |
| Responsive 320/390/768/1920 (Ringkasan) | PASS | Tanpa overflow horizontal |

## Super Admin (apps/admin)

| Skenario | Status | Catatan |
|---|---|---|
| Halaman login tampil | PASS | Konsole Super Admin |
| Guard `/tenants` tanpa login | PASS | Dialihkan ke `/login` |
| Login dengan akun merchant | PASS | Ditolak (403 `/api/admin?resource=auth`) |
| Login Super Admin + modul (Usaha, Pengguna, Langganan, Audit, dll.) | NOT TESTED | Tidak ada kredensial admin |
| Permission operator | NOT TESTED | Tidak ada akun operator |

## Landing (apps/landing)

| Skenario | Status | Catatan |
|---|---|---|
| Hero + anchor `#fitur/#solusi/#harga/#unduh/#faq` | PASS | Semua anchor ada |
| Modal demo interaktif | PASS | Terbuka |
| Modal lead | PASS | Terbuka |
| Validasi form kosong | FAIL (P3) | Validasi native browser, pesan Inggris, bukan format Nuvora |
| Kirim lead sukses | NOT TESTED | Endpoint tidak tersedia di dev (POST 404); tidak mengirim ke production |
| Responsive 390/768 | PASS | Tanpa overflow |
| Responsive 320 | FAIL (P3) | Overflow horizontal (scrollWidth 360) di header |

## Backend / Database

| Item | Status | Catatan |
|---|---|---|
| `supabase/tests/run.sh` | BLOCKED | Butuh Docker; Docker tidak tersedia |
| Uji RLS lintas tenant / per role | NOT TESTED | Hanya 1 akun demo; tidak ada DB lokal |
| Service-role key di client | PASS | Tidak ditemukan di `apps/web/src`, `apps/landing/src` |
| `.env.local` tidak ter-track git | PASS | Dikonfirmasi `git check-ignore` |

## Build / Lint

| Aplikasi | Build | Lint |
|---|---|---|
| web | PASS | PASS |
| admin | PASS | PASS |
| landing | PASS | PASS |
