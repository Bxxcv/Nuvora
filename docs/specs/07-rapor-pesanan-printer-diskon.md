# Rapor, simpan pesanan, printer, diskon

## Rapor Tutup Toko (Pro, panel, per tanggal)
Omzet, tunai, QRIS, kasbon baru/bayar; HPP, laba kotor, pengeluaran (laba bersih setelah gaji di laporan periode); selisih laci, void, diskon, transaksi bertanda, antrean belum terkirim; bahan menipis/minus. Label "belum lengkap" bila ada shift terbuka atau antrean. Tanpa kirim WhatsApp otomatis.

## Simpan pesanan (Free)
Sudah ada `held_orders` (online). Tambah: nama/nomor meja, simpan dan buka saat offline di perangkat sama, peringatan saat tutup shift. Bahan berkurang saat dibayar.

## Diskon
Per produk, % (0-100) atau Rp (tidak melebihi harga), dari POS (`discount_access`) dan panel; satu aktif per produk; catat pengubah. Free maks 20 aktif, Pro bebas, diperiksa server. Ubah butuh internet.

## Printer (Free)
Sekarang hanya `window.print()`. Tambah ESC/POS 58/80 mm. Pilih jalur dari `navigator.serial` / `usb` / `bluetooth`, bukan nama OS.
| Perangkat | Utama | Cadangan |
|---|---|---|
| Windows (Chrome/Edge) | BT: Web Serial; USB: driver + window.print() | Web Bluetooth |
| macOS (Chrome/Edge) | BT: Web Serial / Web Bluetooth | window.print() (termasuk USB) |
| Linux, ChromeOS | Web Serial, WebUSB | window.print() |
| Android Chrome (138+ untuk Serial) | Web Serial, WebUSB, Web Bluetooth | window.print() |
| iOS / tanpa API | window.print() | - |
- Bluetooth classic dipasangkan dulu di pengaturan perangkat; dipilih dari dialog browser.
- Sambung hanya saat mencetak lalu tutup. Gagal = dibuang, tanpa ulang otomatis; cetak ulang lewat tombol.
- Jangan menyuruh pengguna Windows mengganti driver.
- Ada tombol Tes cetak dan pilihan lebar. Cetak gagal tidak membatalkan transaksi.
- Langkah pertama: halaman tes cetak kecil, diuji di printer fisik.

## Pesan printer (bahasa awam, satu tombol)
| Kejadian | Pesan | Tombol |
|---|---|---|
| Belum pilih | Printer belum dipilih. Nyalakan lalu pilih dari daftar. | Cari printer |
| Tidak muncul | Pasangkan printer di pengaturan Bluetooth, lalu coba lagi. | Lihat caranya |
| Gagal sambung | Printer tidak merespons. Pastikan menyala, dekat, tidak dipakai aplikasi lain. Transaksi sudah tersimpan. | Coba lagi |
| Putus saat cetak | Struk mungkin tercetak sebagian; periksa kertas. Transaksi sudah tersimpan. | Cetak ulang |
| Izin ditolak | Nuvora belum diizinkan memakai printer. | Izinkan |
| Tidak didukung | Browser ini tidak bisa sambung langsung. | Cetak lewat menu perangkat |

## Tes
- [ ] Rapor = jumlah transaksi tanggal itu; bertanda saat shift terbuka
- [ ] Pesanan offline bertahan setelah reload
- [ ] Diskon Rp > harga ditolak; diskon ke-21 di Free ditolak
- [ ] (fisik) 58 dan 80 mm utuh
- [ ] (fisik) Printer mati: transaksi tersimpan; nyalakan, cetak dari app lain: struk Nuvora tidak keluar
