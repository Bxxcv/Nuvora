# Design: Sprint Panel Merchant

Tanggal: 21 Des 2026 · Status: **draft untuk persetujuan pemilik** (belum ada yang diimplementasikan)
Pendahulu: `docs/plans/2026-12-21-panel-fitur-gating.md` (digantikan dokumen ini)

## 1. Intent dan alasan

Panel Merchant adalah pusat kontrol pemilik: mengatur outlet, tim, izin, katalog, stok, laporan, persetujuan, dan paket. POS tetap untuk operasi harian. Alasannya: audit menemukan gating tidak konsisten (Laporan terkunci di web tapi terbuka di panel), gating hanya di UI sehingga bisa ditembus lewat API langsung, pintu upgrade tidak ketemu, dan klaim landing bisa berbeda dari produk nyata.

## 2. Goals

1. Batas Gratis/Pro satu sumber, konsisten di web/panel/landing, dan ditegakkan server (bukan hanya UI).
2. Pintu upgrade jelas di panel (selalu terlihat, kontekstual saat batas tercapai).
3. Panel lengkap untuk pemilik: gating, kas/shift, persetujuan refund, laporan, pengeluaran.
4. Landing menampilkan fitur yang sama dengan produk nyata.
5. UI/UX untuk pemakai awam, QA Playwright per role dan per paket.

## 3. Non-goals

- Multi-outlet, payroll nominal, loyalti, PPOB, marketplace, Tauri desktop.
- Redesign total POS (POS dianggap benar oleh pemilik).

## 4. Anti-goals (gagal walau berfungsi)

- Keamanan atau akses data sendiri dikunci paket.
- Fitur "terkunci" masih bisa dipakai lewat UI atau API langsung.
- Fitur tanpa logika / hardcode / tombol mati.
- Klaim landing yang tidak ada di produk.
- Gating berbeda antar aplikasi untuk fitur yang sama.

## 5. Constraints

- Supabase RLS per tenant; semua akses klien memakai anon key + JWT pengguna; service-role hanya di server.
- Migration lama tidak diedit; perubahan skema lewat migration baru.
- Test database butuh Docker (tidak tersedia di mesin ini) → RPC/migration baru berstatus BLOCKED untuk verifikasi database sampai ada DB lokal.
- Disk mesin 97% terpakai; dependency baru harus beralasan.
- Pemilik berhak mengubah aturan PRD; PRD hanya acuan default.

## 6. Pendekatan

| | Pendekatan | Trade-off |
|---|---|---|
| **A (dipilih pemilik)** | Sprint bertahap: gating → kontrol uang → pengeluaran → landing, tiap fase diuji Playwright | Lebih lambat "lengkap", tapi tiap langkah terbukti dan bisa dipakai |
| B | Desain ulang menyeluruh dulu, implementasi kemudian | Konsisten di akhir, lama tanpa hasil, biaya besar, kebutuhan belum terbukti |
| C | Port cepat halaman manajemen dari POS web | Cepat terlihat lengkap, tapi kode terduplikasi dan inkonsistensi gating menular |

Alasan A: masalah terbesar saat ini konsistensi dan kejelasan, bukan jumlah halaman; A memungkinkan diff kecil, verifikasi nyata, dan bisa memakai subagent paralel untuk audit gating dan QA.

## 7. Fase

### Fase 1 — Gating & upgrade (fondasi)

Masalah: gating hanya di UI (`plan_name`), beda antar app, tanpa pintu upgrade tetap.
Pekerjaan:
- Satu helper paket lintas app (`isProPlan` sudah ada di web; samakan di panel).
- Tegakkan batas Pro di server: RPC/policy menolak operasi Pro untuk tenant Gratis (bukan hanya menyembunyikan menu).
- Tombol "Upgrade ke Pro" permanen di sidebar/pengaturan panel + banner kontekstual saat batas/kuota tercapai.
- Audit semua halaman web/panel/absensi: daftar fitur mana yang dikunci di mana; samakan.
Selesai jika: matriks kunci sama di semua app; test Playwright membuktikan panggilan langsung ke API untuk fitur Pro ditolak; tidak ada fitur terkunci yang bisa dipakai.

### Fase 2 — Kontrol uang

- Ringkasan shift & selisih "uang di laci" per kasir (baca ledger kas yang ada).
- Persetujuan batal/refund: daftar pengajuan, setuju/tolak, tercatat siapa dan kapan.
- Butuh migration baru + RPC `request_refund` / `review_refund` + test SQL (BLOCKED tanpa Docker) → UI boleh dibangun, status verifikasi jujur "belum diverifikasi".
Selesai jika: kasir mengajukan, pemilik menyetujui, stok tidak berubah, semua tercatat.

### Fase 3 — Pengeluaran (pembelian `PENDING_OWNER_DECISION`)

- Pengeluaran sederhana: tanggal, kategori, nominal, catatan, lampiran nota (opsional).
- Ringkasan laba = penjualan − pengeluaran pada Laporan.
- Pembelian/supplier (PO, hutang) ditunda kecuali pemilik menyetujui lingkupnya.
Catatan: fitur ini belum ada di PRD MVP dan belum ada tabelnya; keputusan pemilik diperlukan.

### Fase 4 — Landing sinkron

- Satu sumber matriks fitur (dokumen ini + `docs/FITUR.md`); landing hanya menampilkan yang ada.
- Perbaiki klaim yang belum ada (bahan baku/HPP, dukungan prioritas) dan temuan audit (overflow 320px, validasi bahasa Inggris).

## 8. Matriks paket (usulan, menunggu keputusan pemilik)

| Fitur | Gratis | Pro |
|---|---|---|
| Outlet | 1 | 1 (multi-outlet = Fase 2) |
| Akun aktif | 2 | 10 |
| Kasir: tunai, QRIS manual, struk tanpa watermark | Ya | Ya |
| Shift, selisih uang laci, refund/batal dengan persetujuan | Ya | Ya |
| Absensi: check-in/out + rekap hadir | Ya | Ya |
| Jadwal shift | Ya (usulan) ⚠ | ⚠ |
| Produk | Terbatas 1.000 (ditegakkan server) | Lebih banyak |
| Stok dasar + peringatan hampir habis | Ya | Ya |
| Resep/bahan baku, HPP, laba kotor | Tidak | Ya |
| Laporan lengkap + ekspor CSV/Excel | Ringkas | Ya |
| Supervisor absensi | Tidak ⚠ | Ya |
| Riwayat audit panjang | Pendek | Panjang ⚠ |
| Dukungan prioritas | Belum ada ⚠ | Belum ada ⚠ |

Prinsip: gratis = semua yang dibutuhkan untuk menjalankan usaha dengan aman; Pro = skala dan analisis; keamanan dan kontrol uang tidak pernah dikunci.

## 9. Keamanan (wajib)

- RLS tetap aktif; uji lintas tenant per role saat DB lokal tersedia.
- Batas paket tidak boleh hanya di UI: operasi Pro ditolak di RPC/policy.
- Tidak ada service-role key di klien; kredensial uji hanya lewat env.
- Sesi: satu sesi aktif per akun, cabut sesi perangkat, lockout 5 kali.

## 10. UI/UX (wajib)

- Bahasa pedagang awam; istilah teknis dijelaskan.
- Error selalu: apa gagal, penyebab, tombol langkah berikut, kode (LOGIN/SYNC/SYS).
- Tidak ada tombol mati; empty state mengarahkan; loading tidak abadi.
- Satu library ikon (lucide) di app yang sama.
- Upgrade muncul saat relevan, bukan popup acak di tengah transaksi.
- Responsif 320–1920 tanpa overflow horizontal.

## 11. QA (Playwright)

- Matriks: role (Pemilik, Karyawan) × paket (Gratis, Pro) × halaman.
- Uji bypass: panggil RPC/table langsung untuk fitur Pro → harus ditolak.
- Kuota pengguna: akun ke-3 di Gratis ditolak dengan pesan jelas.
- Tiap halaman: loading, empty, error, aksi utama menyimpan hasil nyata, data benar setelah reload.
- Responsive 320/390/768/1366/1920 + screenshot bukti ke `reports/artifacts/`.
- Landing: validasi form, kirim leads (di deployment), 320px.

## 12. Keputusan pemilik yang sudah dikonfirmasi

- Pendekatan A dipilih.
- Jangan kikir; gratis harus cukup untuk operasional aman.
- Keamanan dan kontrol uang tidak dikunci.
- Pemilik berhak mengubah aturan PRD.
- Gratis tetap memiliki batas produk dan laporan yang lebih ringkas daripada Pro (bukan laporan penuh).
- Refund: hanya refund penuh, dan uang laci berkurang lewat entri ledger kas sehingga selisih shift bisa dijelaskan.
- Upgrade Pro direncanakan lewat payment gateway (buatQris atau layanan lain yang dipilih pemilik); sampai gateway terpasang, aktivasi manual oleh Super Admin adalah jalur cadangan.
- Data transaksi tidak pernah di-reset harian; dashboard hanya menampilkan filter periode, riwayat tetap tersimpan.

## 13. PENDING_OWNER_DECISION

- Laporan Gratis: ringkas saja atau kosong dengan upsell? Periode 30 hari perlu dibangun dulu.
- Foto absensi: pemilik sudah memutuskan kamera + GPS dipakai (lihat spec absensi); PRD perlu diperbarui.
- Pengeluaran/pembelian: masuk sekarang atau nanti?
- Dukungan prioritas: hapus dari landing atau bangun?
- Payment gateway final (buatQris atau lain) dan mekanisme aktivasi otomatisnya.

## 13a. Keputusan pemilik terbaru (21 Des 2026)

- Batas produk paket Gratis: **1.000**, ditegakkan di server.
- Jadwal absensi: tersedia di **Gratis dan Pro**.
- Harga Pro: **Rp399.000/tahun** (selaraskan nilai di database dari 149.000).
- Lingkup build berikut: batas produk di POS, notifikasi persetujuan ke panel, histori persetujuan (opsional).

## 14. Yang diserahkan ke builder

Urutan halaman, komponen, nama RPC, gaya kode, dan test detail bebas ditentukan saat plan (`writing-plans`), selama mematuhi goals, constraints, dan fase di atas.
