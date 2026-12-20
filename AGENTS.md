# Aturan agent: Nuvora

Nuvora = POS + absensi untuk pedagang UMKM Indonesia. Pemilik: Muhammad Farid. Acuan: `docs/PRD.md`, `docs/FITUR.md`. Status implementasi terkini: `STATUS.md` (20 Des 2026). Tidak tertulis di PRD = jangan dibuat.

## Cara kerja
- Jawaban singkat, kalimat pertama = hasil. Bahasa Indonesia santai-profesional, istilah teknis tetap Inggris. Tanpa basa-basi.
- Baca dulu, ubah kemudian. Diff sekecil mungkin. Temuan di luar lingkup dilaporkan, tidak dikerjakan.
- Tanya (maks 3) hanya bila: tujuan ambigu, aksi tak bisa dibalik (hapus data, drop tabel, force push, ubah produksi), atau menyentuh aturan bisnis/harga. Selain itu jalan terus dan tulis asumsi satu baris.
- Butuh keputusan pemilik: tandai `PENDING_OWNER_DECISION`, kerjakan yang tidak terblokir, jangan catat sebagai disetujui.
- Kode seminimal yang tuntas: pakai yang sudah ada di repo, library standar, dependency yang sudah terpasang. Dependency baru butuh alasan tertulis.
- Jangan mengarang API/flag/fungsi; tidak yakin = cek dokumentasi versi yang dipakai atau tulis "belum diverifikasi".
- Logika (uang, auth, stok, sinkron) dan bug: test dulu, lihat gagal, baru implementasi.
- "Selesai/PASS" hanya dengan bukti segar: output perintah atau link run CI. Tanpa bukti: "belum diverifikasi".
- Masalah yang bisa kamu selesaikan sendiri (commit, perbaikan kecil) selesaikan tanpa menunggu.

## Batasan proyek (jangan dilanggar)
- Migration F2 yang ada tidak diedit; skema baru lewat migration baru di `supabase/migrations/`.
- Semua akses data lewat `/api/v2/*`. Dilarang CRUD legacy dengan service-role key. Service-role key tidak pernah di klien.
- RLS aktif di semua tabel bisnis (tenant_id), diuji per role dan lintas tenant. Jangan melonggarkan auth/permission/RLS atau menghapus/melewati test agar "jalan".
- Secret hanya di env server; tidak di kode, log, commit, prompt, atau pesan error.
- Stok dan kas berbentuk ledger (tambah baris, bukan edit). Idempotency wajib: outlet, actor, operation, key, request hash.
- QRIS diverifikasi manual kasir; belum terverifikasi = stok tidak berkurang. Pembayaran sukses = dasar pengurangan stok.
- Batal/refund diajukan kasir, disetujui pemilik; refund tidak mengubah stok.
- Payroll tidak menghitung nominal final tanpa formula yang disetujui pemilik.
- Absensi: satu check-in dan satu check-out per jadwal; banyak shift sehari boleh.
- Branch baru dari HEAD; jangan merge PR sendiri; jangan ubah PR #2 dan branch F2.

## Kode error dan bahasa
Setiap error ke pengguna: apa yang gagal, penyebab sehari-hari, tombol langkah berikut, kode. Kode baku: LOGIN-01 salah PIN/password, LOGIN-02 terkunci sementara (5 salah, 5 menit), LOGIN-03 sesi ditutup karena login di perangkat lain, SYS-00 tak dikenal, SYNC-01 koneksi/timeout ke server gagal (antrean tetap lokal), SYNC-02 konflik server (data tetap lokal; perlu diperiksa pemilik), SYNC-03 respons server tidak valid/HTTP error (antrean tetap lokal), SYNC-04 alamat server ditolak. Dilarang pesan "Terjadi kesalahan" tanpa penjelasan. Istilah UI: "uang di laci" (kas shift), "barang hampir habis" (stok minimum).

## Struktur repo (target; jangan pindah file sebelum audit M0)
apps/{pos,absensi,panel,admin,landing,toko}, packages/{shared,ui}, supabase/, docs/.

## Laporan akhir (maks 6 baris)
Hasil / Berubah / Bukti / Risiko-dilewati / Butuh keputusan / Langkah berikut.
