# Role, PIN, void (Free dan Pro)

Sudah ada: role owner/employee, `kasir_access`, `supervisor_absensi`. Belum ada: PIN, penutupan sesi otomatis.

## Izin (baru = bawaan mati; diperiksa server)
| Aksi | Izin karyawan |
|---|---|
| Jual, buka/tutup shift | `kasir_access` |
| Jadwal/absensi tim | `supervisor_absensi` |
| Void | `void_access` |
| Ubah diskon di POS | `discount_access` |
| Pembelian bahan | `purchase_access` |
| Kasbon | `debt_access` |
| Gaji, laba, kelola karyawan | pemilik saja |

Karyawan yang diberi akses POS harus bisa login POS. Satu sesi per akun **per aplikasi**: absen di HP pribadi tidak mengeluarkan dari tablet kasir.

## PIN
- Login pertama email+sandi (online), buat PIN 6 angka. Ganti kasir: pilih nama + PIN, jalan offline.
- Kunci setelah 5 menit diam (keranjang tidak hilang). PIN berlaku per perangkat; ganti PIN tidak menutup shift.
- Hash PBKDF2 bersalt (Web Crypto). Salah 5x: kunci 5 menit, bertahan setelah reload. Lupa PIN: login ulang.
- Hapus akun dari perangkat ditolak selama antreannya belum terkirim.
- Batas jujur: orang teknis yang memegang perangkat bisa mengambil sesi; pemilik harus bisa "Putus semua sesi" dari panel (dibuat).

## Void
Di POS, alasan wajib, tanpa persetujuan. Panel hanya melihat. Total void + nama kasir tampil di rekap shift dan panel. Refund/void tidak mengembalikan stok produk otomatis; untuk bahan ikuti 04.

## Panel
Halaman karyawan: saklar izin, putus sesi, login terakhir.

## Error
LOGIN-01 PIN salah (sisa percobaan); LOGIN-02 terkunci 5 menit (Pakai email dan sandi); LOGIN-03 sesi ditutup (Masuk lagi).

## Tes
- [ ] Ganti kasir offline: tercatat atas nama kasir aktif
- [ ] 5x salah, reload: masih terkunci
- [ ] RPC tanpa izin ditolak
- [ ] Antrean Ani tidak terkirim dengan sesi Budi
- [ ] Absen di HP pribadi tidak memutus tablet
- [ ] Karyawan nonaktif tidak bisa pakai PIN setelah perangkat online
