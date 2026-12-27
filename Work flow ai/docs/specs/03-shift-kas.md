# Shift kas (Pro)

## Aturan
- Satu shift = satu laci di satu perangkat; penanggung jawab = pembuka. Satu shift terbuka per perangkat.
- Karyawan wajib check-in untuk membuka; pemilik tidak. Status tidak bisa dicek (offline): boleh buka, ditandai.
- Tanggal shift = tanggal dibuka (lewat tengah malam tetap hari itu). Rekap harian menjumlahkan semua shift.
- Free jualan tanpa shift.

## Alur
1. Buka: modal (saran dari sisa shift sebelumnya).
2. Kas masuk/keluar oleh kasir, alasan wajib.
3. Tutup: kasir mengetik hitungan uang **sebelum** angka seharusnya tampil.
4. Selisih bukan nol: alasan wajib.
5. Isi uang ditinggal dan disetor. Shift tertutup tidak diubah; koreksi = baris baru oleh pemilik + alasan.

## Rumus
seharusnya = modal + jual tunai + bayaran kasbon tunai - pengembalian void tunai + kas masuk - kas keluar
selisih = dihitung - seharusnya
QRIS tidak masuk laci. Void transaksi shift lama mengurangi laci shift berjalan.

## Offline dan panel
Buka/kas/tutup lewat antrean yang sama, urut waktu. Rekap bertanda "belum lengkap" bila antrean belum terkirim. Panel: penanggung jawab, modal, tunai, QRIS, kas masuk/keluar, selisih+alasan, void per kasir, tanda cek.

## Pesan
Belum check-in (Buka absensi); jual tanpa shift di Pro (Buka shift); tutup dengan keranjang terisi (Lihat keranjang).

## Tes
- [ ] 200.000 + tunai 50.000 - keluar 10.000 = 240.000
- [ ] QRIS tidak mengubah
- [ ] Void tunai mengurangi, tampil per kasir
- [ ] Dua perangkat terpisah
- [ ] Offline lalu sinkron tidak dobel
- [ ] Angka seharusnya tersembunyi sebelum hitungan diisi
