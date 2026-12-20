---
name: nuvora
description: Konteks dan aturan proyek Nuvora (POS + absensi UMKM). Pakai untuk setiap pekerjaan di repo Nuvora: fitur, bug, migration, UI, error, role, PRD, prompt untuk agent lain, atau pertanyaan "bagaimana aturan X di Nuvora".
---

# Nuvora

Muhammad Farid (Farid) membangun Nuvora: POS offline + absensi + panel untuk pedagang UMKM, lebih murah dan lebih mudah dari Kasir Pintar. Baca `docs/PRD.md` dan `docs/FITUR.md` sebelum bekerja; `AGENTS.md` memuat aturan wajib. Status implementasi terkini: `STATUS.md` (20 Des 2026). Dikombinasikan dengan skill kerja-coding bila tersedia.

## Prinsip produk
- Kesederhanaan di atas jumlah fitur. Orang awam harus bisa memakai tanpa dipandu.
- Fitur lanjutan disembunyikan sampai dinyalakan pemilik.
- Tiap kegagalan berujung langkah berikutnya.

## Role
Pemilik dan Karyawan; manager/team leader/kasir/dapur adalah paket izin. Server selalu memeriksa izin; menu hanya tampilan. Super admin hanya Farid.

## Kode error
LOGIN-01 salah PIN/password; LOGIN-02 terkunci 5 menit setelah 5 salah; LOGIN-03 sesi ditutup karena login di perangkat lain; SYS-00 tak dikenal. Format pesan: apa gagal, penyebab, tombol, kode.

## Aturan bisnis
QRIS manual: belum terverifikasi tidak potong stok. Stok boleh negatif, ditandai. Stok kurang butuh konfirmasi dapur (offline: menyusul). Refund tidak mengubah stok; batal/refund disetujui pemilik. Shift kas butuh check-in (override pemilik). Payroll nominal menunggu formula pemilik. Meal karyawan Rp10.000 atau tarif pemilik, bahan masuk ledger.

## Batasan teknis
Migration F2 tidak diedit. Akses lewat /api/v2/*. Tanpa service-role di klien. RLS per tenant diuji per role. Idempotency: outlet, actor, operation, key, request hash. Secret tidak pernah ditulis ke kode, log, atau prompt.

## Istilah UI
"uang di laci" = kas shift; "barang hampir habis" = stok minimum; "Masuk kerja" = check-in.

## Bila membuat prompt untuk agent lain
Mandiri (model acak tidak punya riwayat), format ROLE/KONTEKS/TUGAS/BATASAN/LANGKAH/DONE JIKA/LAPORAN, plus "Inti prompt" 2-3 baris untuk Farid. Contoh ada di `docs/prompts/`.
