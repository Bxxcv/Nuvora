# Rencana Riset & Gelombang Baru Nuvora

Tanggal: 25 Des 2026 · Pemilik: Muhammad Farid · Status: **PAKET FREE/PRO DISETUJUI OWNER; entitlement server + UI utama terpasang (25 Des 2026). Riset/deploy stack menunggu.**

Dokumen ini menyimpan paket Free/Pro yang sudah disetujui owner. Keputusan stack dicatat terpisah di `docs/plans/2026-12-25-stack.md`.

## Keputusan owner yang sudah tercatat

1. **Watermark struk WAJIB ada di Free dan DIHAPUS di Pro.** Custom struk (logo, header/footer, pilihan bagian) tetap fitur Pro. Desain watermark tidak boleh menutupi isi struk.
2. Owner memberi izin akses DB, GitHub, dan layanan lain untuk pekerjaan ini. Secret tetap hanya di env server.
3. Plan dan hasil riset disimpan di repo.
4. **Paket Free dan Pro disetujui owner pada 25 Des 2026.** Free 3 pengguna; watermark ada di Free dan dihapus di Pro; Pro kasir tanpa batas. Harga Pro Rp399.000/tahun.

## Konsep gelombang baru

**Free = “jualan gratis beneran”. Pro = “pemilik tenang, kasir tanpa batas”.**

Pembeda utama: Nuvora menyatukan **POS + absensi + akuntabilitas uang laci**, bukan sekadar menambah menu. Pro menjual ketenangan pemilik: tahu untung, tahu selisih kas, tahu siapa yang bekerja dan menjual.

### Paket final (disetujui owner 25 Des 2026)

| Area | Free | Pro Rp399.000/tahun |
|---|---|---|
| Outlet | 1 outlet | 1 outlet (multi-outlet ditunda) |
| Transaksi | Tanpa batas harian/bulanan | Tanpa batas |
| Produk | 1.000 produk | Tanpa batas |
| Pengguna | 3 pengguna: pemilik + 2 kasir | Kasir/pengguna tanpa batas |
| Struk | Struk standar dengan **watermark Nuvora** | Hapus watermark + custom struk (logo, header/footer, pilihan field) |
| Riwayat | Riwayat penuh bisa dilihat | Sama + ekspor laporan |
| Stok | Stok dasar + penanda barang hampir habis | Peringatan kedaluwarsa, stok lambat, daftar belanja |
| Laporan | Laporan harian sederhana | Laporan lengkap per produk/kategori/kasir/pembayaran + ekspor |
| Untung | Belum termasuk | HPP & laba kotor sederhana, pengeluaran |
| Uang laci | Shift dasar (buka/tutup) | Rekap uang laci: seharusnya vs aktual, selisih, alasan, approval void/diskon/refund, log anomali |
| Absensi | Check-in/out dasar | Absensi terhubung performa kasir dan shift |
| Lain-lain | Backup/sinkron | Rapor Pemilik (in-app/PDF dulu, WhatsApp otomatis diteliti), satu harga tanpa add-on; turun Pro data tetap bisa diakses |

**Di luar Pro inti (ditunda):** multi-outlet/franchise, F&B table/KDS/self-order, member/loyalty, kasbon/CRM, payroll nominal, supplier/purchasing lanjutan, integrasi akunting/marketplace.

### Arti batas 7–30 transaksi
Batas itu adalah praktik **kompetitor**, bukan rencana Nuvora: Pawoon Free membatasi 7 transaksi/hari (tabel detail 500/bulan) dan KasirGo+ Free 30 transaksi/hari. Setelah batas tercapai, pengguna harus upgrade untuk mencatat penjualan berikutnya. Rencana Nuvora tetap transaksi tanpa batas di Free.

## Bukti riset pasar (Des 2026)

- Pemain murah memakai free-forever berkuota: KasirGo+ (30 produk, 30 trx/hari, 1 kasir), Kasir Pintar (1.000 produk, hanya 1.000 data terbaru terlihat, watermark), Pawoon (7 trx/hari, 50 produk, data 1 bulan). Moka/Majoo/Qasir/Olsera tanpa free permanen. Sumber: halaman harga resmi masing-masing dan `https://umkm.dailytech.id/biaya-langganan-aplikasi-kasir-umkm/`.
- Gate Pro standar: menghapus batas volume/kasir/produk, laporan lengkap/ekspor, custom struk/hapus watermark, inventori/HPP, multi-karyawan, multi-outlet, CRM/F&B.
- Custom struk hampir selalu berbayar, tetapi riset pengguna menunjukkan keluhan utama lebih pada login/OTP, data hilang, printer, support lambat, dan harga. Sumber: `https://ojs.unikom.ac.id/index.php/injuratech/article/view/20691`.
- Studi UMKM pedesaan 2026: 72% masih manual, hambatan biaya langganan dan internet tidak stabil; prioritas offline 4,52 dan UI sederhana 4,04. Sumber: `https://doi.org/10.52643/jam.v16i2.7016`.
- Riset ulasan pengguna: butuh mode offline, struk USB/Bluetooth, UI sederhana, kustomisasi menu tersembunyi, backup, ekspor, peringatan stok/kedaluwarsa, HPP, pengeluaran, harga grosir, varian, harga manual, tombol uang pas. Sumber: `https://kumparan.com/hannisarahmadani86/mengulik-karakteristik-aplikasi-kasir-idaman-pelaku-umkm-1yvTUTSslMz`.

## Tindak lanjut setelah paket disetujui

### 1. Validasi pesan/penawaran (tidak memblokir keputusan fitur)
- Wawancara/survei 10–15 calon pengguna untuk menguji pemahaman pesan Free/Pro, penerimaan watermark, dan harga Rp399.000/tahun. Hasil dipakai untuk pesan pemasaran/onboarding, bukan membuka ulang fitur yang sudah disetujui kecuali owner memutuskan lain.
- Tentukan metode HPP (harga beli terakhir vs rata-rata tertimbang) dan definisi laporan untung sederhana.
- Riset biaya/kelayakan Rapor Pemilik via WhatsApp resmi vs PDF/share manual; desain watermark struk.

### 2. Riset stack
Detail dan temuan: `docs/plans/2026-12-25-stack.md`.

### Status implementasi per 26 Des 2026
- Server: migration `20261225000001_free_pro_entitlements.sql` sudah diterapkan ke Supabase remote. Probe transaksi rollback PASS untuk batas Free 3 pengguna (pengguna ke-4 ditolak), Pro tanpa batas, gate custom struk Free, gate pengeluaran/finance/delete Free, dan base settings Free tetap bisa disimpan.
- Storage: policy `receipt-logos` diuji via SQL transaksi rollback PASS — owner Pro bisa insert/select/update tenant sendiri, lintas tenant tidak terlihat/tidak bisa diubah, karyawan Pro hanya bisa select, owner Free hanya bisa select (insert/update ditolak). Policy delete ada; eksekusi hapus lewat Storage API belum diuji.
- UI: Free menampilkan struk standar + watermark; Pro membuka custom struk/logo. Panel Keuangan, Laba Sederhana, ekspor CSV, dan analitik laporan lengkap di-gate ke Pro; laporan harian dasar tetap tersedia untuk Free. Build + lint web, panel, dan landing PASS.
- Deploy: production web/panel/landing 26 Des 2026 lewat Vercel API (`TOKEN_VERCEL` di `.env.local`) READY dan live HTTP 200; bundle baru terverifikasi di live (watermark web, chunk Laporan/Keuangan panel, harga landing).
- Belum selesai/diverifikasi: fitur baru rekap uang laci/approval/rapor pemilik dan billing Pro, eksekusi test SQL lokal (Docker/Postgres tidak tersedia), hapus logo end-to-end lewat Storage API, uji offline/printer, dan E2E browser Free/Pro.

### 3. Spesifikasi & bukti sebelum produksi
- Entitlement Free/Pro satu sumber kebenaran di server (bukan hanya UI/kode klien).
- Migration baru saja; RLS diuji per peran dan lintas tenant; ledger stok/kas append-only dengan idempotency.
- Uji 50 transaksi offline tersinkron tanpa hilang/dobel; printer NYATA; restore backup; build CI.
- Semua error memakai format Nuvora (apa gagal, sebab, tombol, kode).
- Skenario downgrade Pro: data tetap ada dan dapat diakses/diekspor.

## PENDING_OWNER_DECISION
- Stack final setelah riset/spike (fokus saat ini).
- Metode HPP dan definisi laporan laba sederhana.
- Mekanisme tagihan Pro (RevenueCat/IAP vs QRIS/invoice langsung) dan SLA support.
