# Backlog POS & Panel - Laporan Pemilik (untuk agent pelaksana: Flint)

Tanggal: 22 Des 2026 · Pemilik: Muhammad Farid · Repo: `/public/nuvora-kit`
Sumber: laporan pemilik di sesi opencode. Dokumen ini adalah daftar masalah yang harus dikerjakan **semuanya**, dengan konteks yang cukup untuk dikerjakan mandiri.

## Wajib dibaca pelaksana

1. `AGENTS.md` (aturan wajib) dan skill Nuvora.
2. `docs/PRD.md`, `docs/FITUR.md`, `docs/FITUR-MVP.md`.
3. `STATUS.md` dan `reports/NUVORA_E2E_AUDIT.md`.

Aturan yang tidak boleh dilanggar:
- Tanpa secret di kode/commit/log/prompt. Service-role key hanya di env server, tidak pernah di klien.
- RLS tetap aktif; jangan melonggarkan auth/permission/RLS agar "jalan".
- Migration lama tidak diedit; perubahan skema lewat migration baru di `supabase/migrations/`.
- Stok dan kas adalah ledger append-only (tambah baris, bukan edit).
- Jangan commit tanpa izin pemilik. Jangan push ke PR #2/branch F2.
- Setiap error ke pengguna: apa gagal, penyebab sehari-hari, tombol langkah berikut, kode (`LOGIN-01..03`, `SYNC-01..04`, `SYS-00`).
- Akun demo: kredensial hanya lewat env (`E2E_DEMO_EMAIL`, `E2E_DEMO_PASSWORD`), jangan ditulis di dokumen ini atau di repo.

## Kondisi lingkungan

- 5 app: `apps/web` (POS), `apps/panel` (Panel Merchant), `apps/admin` (Super Admin, internal), `apps/landing`, `apps/absensi` (Expo).
- Supabase project: `twyzbqizflnfhmldguou`. Dua API server: `/api/v2/panel/*` (panel) dan `/api/admin` (admin).
- Deployment publik: landing `nuvora-gray.vercel.app`, POS `nuvora-pos.vercel.app`, panel `nuvora-panel.vercel.app`, absensi `nuvora-absensi.vercel.app`. URL admin tidak dicantumkan.
- Bukti pemilik: tenant demo masih `Gratis` di DB (`tenant_admin_meta.plan`, `subscriptions.plan`) walau sudah dicoba upgrade di admin.

---

## A. Bug paket Pro tidak menyebar (P1)

- **Masalah**: Pemilik meng-upgrade tenant lewat admin master, tetapi POS dan panel tetap Gratis (Laporan terkunci).
- **Bukti awal**: query DB 22 Des: `tenant_admin_meta.plan = Gratis`, `subscriptions.plan = Gratis`, `status = aktif`.
- **Dugaan**: aksi upgrade di admin tidak benar-benar tersimpan (UI optimistis) atau menyimpan ke tempat lain.
- **Yang diharapkan**: paket di panel/admin langsung berlaku di POS setelah reload (tanpa cache lama). Satu sumber kebenaran paket.
- **Kriteria selesai**: ubah paket di admin -> reload POS -> Laporan terbuka; balik ke Gratis -> terkunci lagi; ada test/Playwright atau query bukti. Semua gating fitur Pro dicek di server, bukan hanya UI.
- **Catatan**: harga Pro resmi Rp399.000/tahun (keputusan pemilik); nilai lama di DB 149.000 harus diselaraskan.

## B. Role dan akses kasir (P1)

- **Masalah**: panel belum mengatur siapa yang boleh memakai Kasir; semua karyawan otomatis dapat.
- **Yang diharapkan**: pemilik memberi/mencabut izin "akses kasir" per karyawan di panel. Server menolak akses tanpa izin (bukan hanya menu disembunyikan).
- **Kriteria selesai**: karyawan tanpa izin tidak bisa membuka Kasir dan ditolak API-nya; dengan izin bisa. Tercatat di audit.

## C. Dashboard / Ringkasan (P2)

- **C1 Grafik Tren Penjualan 14 Hari**: jangan semua biru. Hari dengan penjualan sedikit diberi warna kuning samar (gradasi berdasarkan nominal).
- **C2 KPI**: `Penjualan Hari Ini`, `Jumlah Transaksi`, `Rata-rata Transaksi`, `Omzet 14 Hari` harus jelas perilakunya per pergantian hari (WIB).
  - Fakta saat ini: "Penjualan Hari Ini" difilter hari ini (reset alami). "Omzet 14 Hari" adalah jendela bergerak 14 hari - bukan reset.
  - Yang diharapkan pemilik: kartu harian reset ke 0 tiap hari baru; jendela 14 hari tetap jendela bergerak. Beri label jelas ("Hari Ini", "14 Hari Terakhir") supaya tidak membingungkan.

## D. Kasir (P1/P2)

- **D1 Simpan pesanan (hold order)**: bisa menyimpan pesanan yang belum dibayar (mis. pelanggan banyak atau pesanan belum dibayar), lalu dibuka lagi. Butuh status pesanan di DB (bukan localStorage saja) dan tampilan daftar pesanan tersimpan.
- **D2 Kembalian otomatis**: saat nominal uang diterima bertambah, kembalian dihitung live. Saat ini sudah ada hitungan kembalian; kalau tidak muncul/beda, reproduksi dan perbaiki.
- **D3 Konfirmasi sebelum bayar**: menekan Bayar harus membuka popup detail pesanan (item, qty, diskon, total, metode, uang diterima, kembalian) dengan tombol "Konfirmasi & Bayar" / "Kembali". Jangan langsung menutup layar dan mencetak.
- **D4 Struk yang salah tercetak**: pemilik pernah mengalami struk milik platform lain tercetak. Selidiki pemilihan printer (default printer OS vs printer aplikasi), beri pratinjau + pilihan printer, dan pastikan struk memuat identitas outlet Nuvora. Jangan asumsikan bug tanpa reproduksi; catat batasnya.

## E. Transaksi (P2)

- **E1 Filter tanggal/bulan**: bisa melihat transaksi bulan atau tanggal lalu (pilihan periode + rentang kustom).
- **E2 Diskon produk % atau Rp**: saat tambah/edit produk, diskon bisa dipilih persen atau nominal. Di Kasir/struk, harga asli dicoret dan diganti harga diskon agar orang awam paham.
- **E3 Bug input diskon saat edit produk**: input diskon terblokir/tidak bisa diisi. Reproduksi, perbaiki, tambah regression test bila logika.
- **E4 Pengeluaran & Pembelian (fitur baru, Gratis & Pro)**:
  - Pengeluaran: tanggal, kategori (gaji/lembur, servis alat, sewa, lain), keterangan, dari siapa, nominal, catatan/nota.
  - Pembelian: barang dari supplier, qty, harga beli, total, supplier, catatan; masuk ke stok sebagai ledger.
  - Tampil di ringkasan/laporan laba sederhana (penjualan - pengeluaran).
  - Skema baru lewat migration dengan RLS per tenant; idempotency untuk pembelian stok.
- **E5 Member/poin pelanggan**: jika pemilik mengaktifkan di panel, karyawan bisa menjalankan program poin. Pelanggan mendapat koin untuk dipakai belanja lagi. Panel harus punya penjelasan fungsi + pengaturan (aktif/nonaktif, aturan poin). Ini di luar MVP PRD -> berarti perubahan PRD; jangan karang aturan besaran poin - tanya pemilik bila belum ada (PENDING_OWNER_DECISION).

## F. Standar form lintas app (WAJIB di semua app: POS, panel, admin, absensi, landing)

Semua input wajib mendefinisikan: tipe data, format, validasi, masking, dan pesan error per domain:
- Rupiah: hanya angka, separator ribuan saat mengetik, tanpa nilai negatif kecuali domain mengizinkan, pesan "Jumlah harus lebih dari 0".
- Email: format email, trim, lowercase untuk lookup, pesan jelas.
- Password: minimal 6 karakter (aturan repo), tidak di-log, masking + ikon mata.
- Nomor telepon/identitas: hanya digit/+/-/spasi, panjang 8-20, masking sesuai kebutuhan.
- Tanggal/waktu: format `YYYY-MM-DD` / `HH:MM`, zona WIB, tolak tanggal mustahil.
- Semua pesan error mengikuti format Nuvora (apa gagal, penyebab, tombol, kode).
- Terapkan saat menyentuh setiap form; jangan ubah form tanpa memeriksa validasinya.

## G. Admin / custom admin (P1)

- Perbaiki bug dan kesalahan logika di halaman admin.
- **Semua fitur harus real-time dari database, tidak boleh hardcode.** Nilai, statistik, status tenant, dan daftar harus berasal dari query.
- Tambah migration bila perlu, dengan RLS/izin yang aman; service role hanya di server.
- Contoh nyata: perubahan paket tenant harus tersimpan dan langsung tercermin (lihat item A).

---

## Urutan kerja yang disarankan

1. A (paket Pro) dan G (admin real-time) - saling terkait.
2. B (role akses kasir).
3. E3, E1, E2 (bug diskon, filter tanggal) lalu D2, D3.
4. D1 (simpan pesanan).
5. E4 (pengeluaran/pembelian).
6. E5 (member/poin) setelah aturan disetujui.
7. C (dashboard) dan F (standar form) menyertai setiap app yang disentuh.

## PENDING_OWNER_DECISION

- Aturan poin member (nilai koin, cara tukar) - belum ada di PRD.
- Pengeluaran/pembelian: paket Gratis dan Pro sama persis atau ada beda?
- Harga Pro final di DB: 399.000.
- Foto absensi/GPS sudah diputuskan pemilik (dipakai), PRD perlu diperbarui.

## Definisi selesai

Setiap item: bug/regresi punya bukti sebelum-sesudah atau test; fitur baru punya migration + RLS + UI + bukti (lint, tsc, build, Playwright bila bisa). Tanpa bukti segar tulis "belum diverifikasi", jangan klaim PASS.
