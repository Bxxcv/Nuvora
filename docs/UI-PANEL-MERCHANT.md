# Panel Merchant — Fitur UI/UX Batch 1

Status: batch 1 terhubung ke backend Supabase Nuvora lewat `/api/v2/panel/*` (RPC/RLS). Tanggal: 20 Desember 2026.

Panel Merchant adalah web responsif untuk **Pemilik**, terpisah dari POS dan Absensi, tetapi memakai satu akun, tenant, dan backend Supabase.

## Alur masuk

`Daftar Usaha` (nama usaha, email, password) → buat tenant + akun Pemilik → langsung masuk **Panel Merchant (Ringkasan)**. Belum ada wizard onboarding; Ringkasan menampilkan checklist setup.

## Fitur

### Auth
- Daftar Usaha: nama usaha, email, password.
- Masuk, lupa/reset password, logout.
- Guard: hanya Pemilik; akun Karyawan ditolak masuk panel.
- Error login: `LOGIN-01`, `LOGIN-02`, `LOGIN-03`.

### Navigasi
- Header/nav responsif: Ringkasan, Karyawan, Pengaturan.
- Info akun Pemilik + logout.
- Menu yang belum tersedia disembunyikan.
- Mobile: saat drawer menu terbuka, halaman dikunci (tidak ikut scroll); hanya isi menu yang bisa di-scroll di dalam drawer.

### Ringkasan
- Kartu penjualan hari ini, jumlah transaksi, produk terlaris, stok hampir habis.
- Kartu kehadiran hari ini: hadir, telat, belum check-in; data nyata dari jadwal dan check-in Absensi (`attendance_available=true`, diperbarui 21 Des 2026).
- Checklist setup: nama usaha, produk, karyawan, transaksi percobaan.
- Tombol cepat: Tambah Karyawan.

### Karyawan & Izin
- Daftar karyawan: nama, email, status aktif/nonaktif, badge Supervisor Absensi.
- Tombol Tambah Karyawan.
- Form tambah/ubah: nama, email, undangan/kata sandi awal, toggle Supervisor Absensi, status aktif.
- Aksi: edit, aktifkan/nonaktifkan, kirim ulang undangan/reset akses.
- Konfirmasi sebelum menonaktifkan atau mencabut izin supervisor.
- Info kuota pengguna: terpakai/batas (Gratis 2, Pro 10).
- State kuota penuh + tombol upgrade.
- Empty state: "Belum ada karyawan".

### Pengaturan/Outlet
- Nama outlet, alamat, telepon, informasi struk.
- Tombol simpan + state berhasil/gagal.

### Paket
- Status paket aktif.
- Jumlah pengguna terpakai/batas.
- Tombol lihat Paket Pro (informasi; aktivasi melalui admin Nuvora, belum self-service).

### State global
- Loading, kosong, error 3 bagian + kode, sukses + tombol "Selanjutnya".
- Error: akses ditolak, email sudah dipakai, kuota penuh, gagal koneksi `SYNC-01`.

## Kontrak data nyata
- Karyawan: `id` UUID, `nama`, `email`, `status_aktif`, `supervisor_absensi`, `access_mode`, `invite_status`, `last_invited_at`.
- Ringkasan: `penjualan_hari_ini` (transaksi lunas hari ini), `jumlah_transaksi`, `produk_terlaris`, `stok_hampir_habis`, `kehadiran_hari_ini`, `attendance_available`.
- Paket: `nama_paket`, `pengguna_terpakai`, `batas_pengguna` (Gratis 2, Pro 10; menghitung akun Pemilik).
- Pengaturan: `outlet_name`, `outlet_address`, `outlet_phone` (wajib, 8–30 karakter), `receipt_info` ↔ `settings.receipt_footer`.

## Di luar batch ini
- Produk & Stok, bahan baku/HPP, laporan lengkap + CSV, persetujuan batal/refund, override shift kas H4, laporan kas/stok/kehadiran.
- Aplikasi Absensi (`apps/absensi`) dan pemisahan penuh POS ke `apps/pos`.
