# Daftar Fitur Super Admin Nuvora

Dokumen ini adalah scope UI/UX untuk **Nuvora Super Admin**, aplikasi web terpisah dari aplikasi toko. Fitur yang bertanda tahap lanjut tidak perlu dibuat aktif.

## Status implementasi (20 Des 2026)

Implementasi berjalan di `apps/admin` + serverless API `apps/admin/api/admin.js`; build dan lint lulus 20 Des 2026. Status detail per fitur ada di `docs/FITUR.md`; ringkasan modul:

| Modul | Status | Catatan |
|---|---|---|
| 1. Autentikasi dan keamanan | **SEBAGIAN** | Login khusus admin, lupa/reset password, penolakan akun non-admin, logout, lockout, riwayat login, paksa logout sesi lain ada; setup/verifikasi 2FA/TOTP belum aktif (`require_2fa_for_admins=false`) |
| 2. Navigasi utama | **ADA** | Semua modul ada di sidebar, termasuk Chat Layanan (izin `pengguna`) |
| 3. Ringkasan / Dashboard | **SEBAGIAN** | Kartu metrik, tren, tenant terbaru, aktivitas, peringatan ada; verifikasi angka terhadap data belum |
| 4. Usaha | **ADA** | Daftar/cari/filter, detail, suspend/aktifkan, bulk, ubah PPN, ekspor CSV |
| 5. Detail Usaha | **ADA** | Tab ringkasan/pengguna/langganan/PPN/audit/catatan internal, aksi utama, ekspor data tenant; reset akses pemilik butuh env email server |
| 6. Pengguna | **ADA** | Daftar/cari/filter, detail, suspend/ban/aktifkan, reset akses, paksa logout, audit; email reset belum terverifikasi |
| 7. Langganan dan Tagihan | **ADA** | Paket, masa aktif, riwayat pembayaran, catat pembayaran manual, perpanjang, ekspor CSV; payment gateway otomatis belum |
| 8. PPN | **ADA** | Ubah tarif dengan alasan + audit, riwayat perubahan; pemilik hanya melihat |
| 9. Komisi Platform | **TERKUNCI** | Halaman + RPC ada, tetapi aktivasi ditolak sampai angka komisi disetujui pemilik (`KOMISI_BELUM_DISETUJUI`) |
| 10. Audit Log | **ADA** | Filter, detail nilai lama/baru, ekspor CSV, permanen (trigger immutable, tanpa endpoint hapus) |
| 11. Kesehatan Sistem | **SEBAGIAN** | Halaman status layanan/insiden/maintenance + refresh status; backup eksternal nyata, error API, dan gagal sinkron belum terhubung |
| 12. Feature Flag dan Pengumuman | **ADA** | Flag global/override tenant, minimum versi, pengumuman, banner maintenance, audit; banner tampil di `apps/web` |
| 13. Admin dan Operator | **ADA** | Daftar, undang operator, role/izin, aktif/nonaktif, riwayat aktivitas; pengiriman email undangan butuh env server |
| 14. Notifikasi | **ADA** | Bell header, daftar notifikasi, status baca; preferensi dan email/WhatsApp tahap lanjut belum |
| 15. Laporan | **ADA** | Laporan tenant/langganan/pendapatan/PPN/audit, filter, ringkasan, ekspor CSV |
| 16. Pengaturan Platform | **SEBAGIAN** | Profil platform, PPN default, paket/harga, metode pembayaran, template pengumuman, kebijakan keamanan; 2FA belum diaktifkan |
| 17. State dan aturan UX | **SEBAGIAN** | Empty/loading/error, konfirmasi aksi berisiko, audit, masking data, drawer mobile, tabel scroll; alasan wajib + 2FA untuk lihat data tenant belum diaktifkan |
| Tambahan: Chat Layanan | **ADA** | Inbox chat per tenant, balasan teks + lampiran (gambar/PDF maks. 5 MB, 3 file), signed URL, bubble mengetik realtime |

Catatan lingkungan: `SUPABASE_SERVICE_ROLE_KEY`, `WEB_APP_URL`, allowlist Redirect URL, SMTP/email, dan rewrite SPA `/reset-password` belum terverifikasi di server. E2E browser untuk chat dan upload belum dijalankan.

## Konteks produk

- Nuvora adalah POS + absensi untuk UMKM Indonesia.
- Super Admin hanya untuk Farid dan operator internal yang diizinkan.
- Login Super Admin terpisah dari login Pemilik dan Karyawan.
- Tidak ada pendaftaran umum di halaman Super Admin.
- Akun toko tidak boleh bisa masuk ke panel Super Admin.
- Bahasa Indonesia, desktop-first, tetap responsif di tablet dan mobile.
- Gunakan identitas visual Nuvora yang sudah ada: logo Nuvora, navy `#0C1B36`, biru `#2563EB`, background terang `#F4F6FA`, card putih rounded, dan shadow halus.
- Data pribadi disamarkan. Audit log permanen. Aksi berisiko memakai konfirmasi dan alasan.

## 1. Autentikasi dan keamanan

- Halaman login khusus Super Admin.
- Kirim tautan atur password.
- Halaman atur password baru.
- Setup dan verifikasi 2FA/TOTP.
- Pesan akses ditolak untuk akun yang bukan Super Admin.
- Logout dan sesi berakhir.
- Riwayat login admin.
- Kunci sementara setelah percobaan login gagal.
- Paksa logout sesi admin lain.

## 2. Navigasi utama

- Ringkasan
- Usaha
- Pengguna
- Langganan dan Tagihan
- PPN
- Komisi Platform (tahap lanjut)
- Audit Log
- Kesehatan Sistem
- Feature Flag dan Pengumuman
- Admin dan Operator
- Notifikasi
- Laporan
- Pengaturan Platform

## 3. Ringkasan / Dashboard

- Kartu metrik:
  - Total usaha
  - Usaha aktif 7 hari
  - Usaha aktif 30 hari
  - Usaha baru
  - Total pengguna
  - Transaksi per hari
  - Omzet agregat
  - Pendapatan platform (tahap lanjut)
  - Tagihan jatuh tempo
- Grafik tren:
  - Pertumbuhan tenant
  - Transaksi harian
  - Omzet agregat
  - Tenant aktif dan tidak aktif
- Filter periode: 7 hari, 30 hari, 90 hari, dan kustom.
- Daftar usaha terbaru.
- Daftar aktivitas admin terbaru.
- Panel peringatan: tagihan habis, error sistem, backup gagal.
- Ringkasan status kesehatan sistem.

## 4. Usaha

- Daftar tenant dengan pencarian.
- Filter:
  - Nama usaha
  - Nama outlet
  - Status: aktif, suspended, trial, expired
  - Paket: Gratis atau Pro
  - Tarif PPN
  - Tanggal daftar
  - Terakhir aktif
- Sorting dan pagination.
- Kolom ringkas: jumlah pengguna, jumlah transaksi, omzet, status langganan.
- Aksi cepat: lihat detail, ubah PPN, suspend atau aktifkan.
- Bulk action: suspend atau aktifkan beberapa tenant.
- Export daftar tenant CSV.

## 5. Detail Usaha

- Tab Ringkasan:
  - Profil usaha
  - Outlet
  - Pemilik
  - Tanggal bergabung
  - Status
  - Paket dan masa aktif
  - Jumlah pengguna
  - Transaksi dan omzet
  - Terakhir aktif
- Tab Pengguna:
  - Daftar pemilik dan karyawan
  - Role
  - Status akun
  - Terakhir login
- Tab Langganan:
  - Paket aktif
  - Tanggal mulai dan berakhir
  - Riwayat pembayaran
  - Perpanjang masa aktif
- Tab PPN:
  - Tarif aktif
  - Riwayat perubahan
- Tab Audit:
  - Semua aksi admin terhadap tenant ini
- Tab Catatan Internal:
  - Catatan support
  - Riwayat tindakan
- Aksi:
  - Suspend atau reactivate tenant
  - Reset akses pemilik
  - Paksa logout semua sesi
  - Ubah paket
  - Ubah PPN
  - Tambah catatan
  - Export data tenant

## 6. Pengguna

- Daftar pengguna lintas tenant.
- Pencarian berdasarkan nama, email tersamar, atau tenant.
- Filter role: Pemilik atau Karyawan.
- Filter status: aktif, suspended, banned.
- Kolom: nama, tenant, role, status, terakhir login, perangkat.
- Detail pengguna:
  - Profil
  - Tenant
  - Role
  - Riwayat login
  - Status 2FA
  - Catatan admin
- Aksi:
  - Suspend atau ban user
  - Aktifkan kembali
  - Reset password atau PIN
  - Paksa logout
  - Lihat audit user
- Konfirmasi wajib untuk ban dan reset akses.

## 7. Langganan dan Tagihan

- Daftar langganan tenant.
- Status: aktif, trial, grace period, expired, suspended.
- Paket: Gratis dan Pro.
- Masa aktif dan sisa hari.
- Riwayat pembayaran.
- Catat pembayaran manual:
  - Metode: transfer, QRIS statis, cash/offline
  - Nominal
  - Tanggal bayar
  - Periode aktif
  - Referensi
  - Catatan
- Perpanjang masa aktif.
- Tandai lunas atau belum lunas.
- Pengingat tagihan.
- Export laporan langganan.
- Placeholder integrasi payment gateway otomatis.

## 8. PPN

- Daftar tarif PPN per tenant.
- Pencarian tenant.
- Filter tarif.
- Ubah PPN per tenant:
  - Tarif lama
  - Tarif baru
  - Alasan wajib
  - Konfirmasi
- Riwayat perubahan PPN.
- Audit otomatis untuk setiap perubahan.
- Pemilik toko hanya bisa melihat PPN; tidak bisa mengubah.

## 9. Komisi Platform (tahap lanjut)

- Pengaturan skema komisi.
- Persentase dan basis komisi.
- Dasar perhitungan: subtotal setelah diskon, di luar PPN.
- Laporan komisi per tenant dan periode.
- Status: draft, final, ditagih, dibayar.
- Riwayat penyesuaian refund.
- Export laporan komisi.
- Fitur ini belum diaktifkan sampai angka komisi disetujui.

## 10. Audit Log

- Banner bahwa audit log permanen dan tidak bisa dihapus.
- Filter:
  - Tanggal
  - Admin atau pelaku
  - Jenis aksi
  - Tenant
- Detail aksi:
  - Nilai lama
  - Nilai baru
  - Alasan
  - Waktu
- Export CSV.
- Tidak ada tombol hapus atau edit.

## 11. Kesehatan Sistem

- Status layanan: API, database, sinkronisasi.
- Error rate.
- Gagal sinkron per tenant.
- Backup terakhir.
- Status storage.
- Versi aplikasi POS, absensi, dan panel.
- Daftar insiden.
- Maintenance mode.
- Peringatan otomatis.

## 12. Feature Flag dan Pengumuman

- Daftar fitur yang bisa dinyalakan atau dimatikan.
- Toggle global atau per tenant.
- Minimum versi aplikasi.
- Pengumuman untuk tenant.
- Banner maintenance.
- Riwayat perubahan flag.
- Audit perubahan.

## 13. Admin dan Operator

- Daftar Super Admin dan operator.
- Undang operator baru.
- Role dan izin operator.
- Status 2FA.
- Aktifkan atau nonaktifkan akun.
- Riwayat aktivitas admin.
- Tidak ada pendaftaran mandiri.

## 14. Notifikasi

- Bell notifikasi di header.
- Daftar notifikasi:
  - Tenant baru
  - Tagihan jatuh tempo
  - Pembayaran masuk
  - Error sistem
  - Backup gagal
  - Percobaan login mencurigakan
- Status baca dan belum dibaca.
- Preferensi notifikasi.
- Email dan WhatsApp sebagai tahap lanjut.

## 15. Laporan

- Laporan tenant.
- Laporan langganan.
- Laporan pendapatan platform.
- Laporan perubahan PPN.
- Laporan audit.
- Filter tanggal dan tenant.
- Export CSV.
- Ringkasan total di atas tabel.

## 16. Pengaturan Platform

- Profil platform.
- Logo dan nama platform.
- Tarif PPN default.
- Paket dan harga.
- Metode pembayaran yang diterima.
- Template pengumuman.
- Kebijakan keamanan admin.
- Pengaturan 2FA.
- Tidak menampilkan secret atau API key di UI.

## 17. State dan aturan UX

- Empty state untuk setiap halaman.
- Loading skeleton.
- Error state dengan tombol coba lagi.
- Konfirmasi untuk suspend, ban, reset akses, dan perubahan PPN.
- Semua aksi admin wajib masuk audit log.
- Data sensitif disamarkan.
- Akses data tenant tertentu wajib alasan dan 2FA.
- Mobile: sidebar menjadi drawer.
- Tabel bisa scroll horizontal, bukan memotong data.
- Tidak ada fitur diskon di Super Admin; diskon adalah fitur panel Pemilik toko.
