# Kasbon (Pro)

- Mati secara bawaan; pemilik menyalakan di panel.
- Pelanggan (nama, HP opsional, batas, catatan) dan batas hanya diatur pemilik; batas > 0 baru bisa utang. Cek tabel/tipe Customer yang sudah ada sebelum membuat baru.
- Lewat sisa batas: ditolak server (pemilik bisa menaikkan batas). Karyawan butuh `debt_access`.
- Utang/bayaran tidak dihapus; koreksi = baris baru + alasan.
- Halaman sendiri di POS dan panel: total piutang, daftar (utang, sisa batas, umur), detail riwayat, terima bayaran (penuh/sebagian, tunai/QRIS, lunasi tertua dulu). Layar bayar menampilkan utang, batas, sisa.
- Jual kasbon masuk omzet/laba dan memotong bahan; tidak menambah laci. Bayaran tunai menambah laci, tidak menambah omzet. Void mengurangi utang; bagian terbayar dikembalikan dan tercatat.
- Turun ke Free: tidak bisa utang baru, masih bisa terima bayaran.
- Butuh internet.

## Pesan
Lewat batas (Ganti metode bayar); offline (Pakai tunai); tanpa izin (Kembali).

## Tes
- [ ] Batas 50.000, utang 30.000, belanja 25.000: ditolak
- [ ] Dua kasbon bersamaan tidak melewati batas
- [ ] Bayar sebagian ke utang tertua
- [ ] Bayar tunai menambah laci, omzet tetap
- [ ] Saklar mati: kasbon tidak muncul
