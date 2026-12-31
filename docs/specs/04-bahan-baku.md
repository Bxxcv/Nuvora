# Bahan baku, pembelian, HPP (Pro)

Sekarang: `purchases` hanya produk jadi (qty bulat), `expenses` untuk biaya. Produk tanpa resep memakai harga beli rata-rata sebagai HPP; harga modal hanya dapat dilihat dan diubah pemilik melalui server.

## Data
Bahan (nama, satuan dasar g/ml/pcs, stok, harga rata-rata, batas menipis); resep satu per produk; pembelian bahan (jumlah, satuan beli, total, pemasok, sumber uang); mutasi stok (sebab, pelaku). Simpan dalam satuan dasar (2 kg = 2000 g). Produk tanpa resep tetap pakai stok produk.

## Alur
1. Pemilik buat bahan/resep di panel.
2. Kasir `purchase_access` catat pembelian di POS.
3. Penjualan sah memotong bahan di server; QRIS menunggu belum.
4. HPP disimpan di item transaksi saat itu; harga beli baru tidak mengubah laporan lama.
5. Untuk produk tanpa resep, modal rata-rata baru = (nilai stok lama + total beli) / (stok lama + jumlah beli). Jika stok lama <= 0 atau modal belum pernah diisi, pakai harga beli baru. Penjualan sukses menyalin modal per unit dan total HPP ke item transaksi; data transaksi lama tidak ditulis ulang.
5. Stok opname: hitung (boleh di kertas) saat tidak jualan, masukkan; tampil stok sistem, fisik, selisih, alasan.

## Hitung
- Rata-rata baru = (nilai stok lama + total beli) / (stok lama + jumlah beli). Stok lama <= 0: pakai harga beli baru.
- Contoh HPP burger: roti 2.000 + beef 100 g 9.000 + saus/sayur 1.500 = 12.500.
- Laba kotor = penjualan bersih tanpa PPN - HPP.
- Laba bersih = laba kotor - gaji - pengeluaran - bahan terbuang.
- Pembelian bahan bukan pengeluaran. Gaji modul tidak boleh dicatat lagi sebagai `gaji_lembur`.
- Resep belum lengkap: ditandai.

## Void, sumber uang
- Void: pilih belum dibuat ("Bahan dikembalikan ke stok") atau sudah dibuat ("Bahan tidak kembali dan dicatat sebagai terbuang"). Akibat tampil sebelum konfirmasi; sebab tampil di mutasi panel.
- Sumber uang: bawaan laci (jadi kas keluar shift); "Uang pemilik" bila pemilik sudah mengiyakan, tidak mengurangi laci, berlabel di panel.
- Stok boleh minus. Turun ke Free: pemotongan berhenti, data disimpan; kembali Pro lakukan opname.
- Offline: dihitung saat sinkron; antrean perangkat lain yang terlambat bisa membuat HPP sedikit beda.

## Tes
- [ ] 1 burger: roti -1, beef -100 g
- [ ] Kirim ulang tidak memotong dua kali
- [ ] Harga beli naik: HPP lama tetap
- [ ] Void belum/sudah dibuat benar
- [ ] Beli dari laci mengurangi uang seharusnya
- [ ] RPC pembelian tanpa izin ditolak
