# Plan: Fitur Panel, Gating Gratis/Pro, dan Sinkronisasi Landing

Tanggal: 21 Des 2026 · Status: usulan, `PENDING_OWNER_DECISION` untuk item bertanda ⚠

## 1. Masalah yang ditemukan

| # | Temuan | Bukti | Dampak |
|---|---|---|---|
| 1 | Gating tidak konsisten antar app: Laporan penuh terkunci Pro di `apps/web`, tetapi bisa dibuka di `apps/panel` (hanya ekspor CSV yang digate) | `apps/web/src/pages/Laporan.tsx:69`, `apps/panel/src/pages/LaporanPage.tsx` | Fitur "terkunci" tetap bisa dipakai = bug |
| 2 | Gating hanya di UI (`tenant.plan_name`), bukan di server/RLS | `apps/web/src/components/Sidebar.tsx:40`, `apps/panel/src/pages/LaporanPage.tsx:53` | Pengguna gratis bisa memanggil API langsung untuk data Pro |
| 3 | Upgrade tidak punya pintu masuk tetap di panel; hanya modal dari Karyawan/Pengaturan/Ringkasan/Laporan | `grep UpgradeModal apps/panel/src` | User tidak tahu cara upgrade |
| 4 | Klaim fitur landing bisa berbeda dari produk nyata | `apps/landing/src/content.ts` | Pelanggan kecewa, klaim palsu |
| 5 | Panel baru 6 halaman; M2/M3/M4 PRD belum lengkap | `docs/FITUR.md` Panel C | Panel belum jadi pusat kontrol pemilik |

## 2. Matriks paket (panel)

| Fitur panel | Gratis | Pro | Dasar |
|---|---|---|---|
| Outlet | 1 | 1 (multi-outlet = Fase 2) | PRD §12 |
| Pengguna aktif | 2 | 10 | PRD §12, ditegakkan server (`/api/v2/panel/employees`) |
| POS: tunai, QRIS manual, struk tanpa watermark | Ya | Ya | PRD §12 |
| Absensi dasar: jadwal, check-in/out, rekap | Ya | Ya | PRD §12 |
| Karyawan & izin (dalam kuota) | Ya | Ya | PRD M1 |
| Produk & stok dasar | Ya | Ya | PRD M2 |
| Bahan baku/HPP, opname, selisih | ⚠ Tidak | Ya | PRD §12; belum ada tabel bahan |
| Laporan penuh (penjualan, kas, stok, kehadiran) + ekspor CSV | ⚠ Laporan ringkas saja | Ya | PRD §12 |
| Supervisor absensi, rekap periode | ⚠ Tidak | Ya | Usulan |
| Dukungan prioritas | Tidak ada di produk | Tidak ada di produk | ⚠ Hapus dari landing atau bangun |

Aturan: fitur Pro harus ditolak **di server** (RPC/policy), bukan hanya disembunyikan di UI.

## 3. Fase kerja

1. **Gating konsisten + pintu upgrade** (kecil, bisa sekarang): satu helper paket lintas app; tombol "Upgrade ke Pro" tetap di sidebar panel dan Pengaturan; banner saat kuota mendekati batas. Uji Playwright per paket.
2. **M4 persetujuan batal/refund**: butuh migration baru + RPC `request_refund`/`review_refund` + test SQL. Test DB butuh Docker (tidak ada di mesin ini) → BLOCKED sampai ada DB lokal.
3. **Absensi lanjutan**: H4 (shift butuh check-in), rekap periode, izin supervisor. Foto absensi ⚠ bertentangan dengan PRD "tanpa selfie/GPS" → butuh update PRD + analisis privasi + dependency kamera Expo.
4. **Landing sinkron**: satu sumber daftar fitur (dokumen ini / `docs/FITUR.md`) → landing merender daftar yang sama; tidak mengklaim fitur yang belum ada.

## 4. Kritik UI/UX (gaya QA, tegas)

- Panel tidak punya CTA upgrade yang menetap; badge "Paket Gratis" saja tidak menjelaskan manfaat Pro. **Fail: discoverability.**
- Tab "Daftar Usaha" ada di halaman login panel; karyawan bisa bingung dan malah membuat tenant baru. Login dan daftar seharusnya dipisah jelas (karyawan tidak pernah daftar).
- Gating beda antar app = janji produk tidak konsisten. **Fail: consistency.**
- Dua library ikon (lucide + bootstrap-icons) di app yang sama = boros dan tidak konsisten visual.
- Landing 320px overflow dan pesan validasi bahasa Inggris (temuan audit sebelumnya) belum diperbaiki.
- Istilah teknis di UI (mis. "Tersinkronisasi", "ledger") perlu bahasa pedagang; aturan PRD: setiap error = apa gagal, penyebab, tombol, kode.

## 5. QA wajib (Playwright)

- Login pemilik vs karyawan; karyawan ditolak di panel.
- Paket Gratis: buka tiap halaman, pastikan fitur Pro tertutup **dan** panggilan langsung ke RPC/table ditolak server.
- Paket Pro: semua fitur terbuka.
- Kuota pengguna: tambah user ke-3 di Gratis ditolak dengan pesan jelas.
- Responsive 320/390/768/1366; tanpa overflow.
- Setiap halaman: loading, empty, error, dan aksi utama punya hasil nyata.

## 6. PENDING_OWNER_DECISION

- Isi Laporan di paket Gratis: ringkas saja atau kosong dengan upsell?
- Supervisi absensi: Pro atau gratis?
- Foto absensi: izinkan atau tetap tanpa selfie/GPS?
- Dukungan prioritas: hapus dari landing atau bangun mekanismenya?
- Harga Pro: 149.000 atau 399.000?
