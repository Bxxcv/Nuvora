# Daftar fitur Nuvora (v3.1)

Fase: MVP = M1-M3, M4, M5/F2 sesuai PRD §13. Status awal semua: belum diverifikasi terhadap repo (lihat prompt 00).

## Akun, login, role
| ID | Fitur | Fase | Lolos jika |
|---|---|---|---|
| L1 | Satu sesi per akun, login baru menggantikan | MVP | Sesi lama menerima LOGIN-03 |
| L2 | Tanpa kunci IP | MVP | Login dari IP berbeda dan pasang ulang berhasil |
| L3 | Kunci 5 menit setelah 5 salah | MVP | Setelah 5 menit login benar berhasil |
| L4 | Notifikasi login perangkat baru ke pemilik | MVP | Satu catatan per perangkat baru |
| L5 | Login karyawan dengan PIN di perangkat toko | M1 | Ganti kasir dalam 3 ketukan |
| R1 | Dua role + paket izin; menu sesuai izin | MVP | Endpoint tetap menolak tanpa izin |
| E1 | Error tiga bagian + kode | MVP | Semua kode punya penyebab dan tombol |
| E2 | Tombol "Selanjutnya" setelah sukses | MVP | Tidak ada layar buntu |

## POS (A)
| ID | Fitur | Fase | Lolos jika |
|---|---|---|---|
| P1 | Login perangkat + PIN kasir | M1 | Kasir outlet lain ditolak server |
| P2 | Buka/tutup shift, kas masuk/keluar | M1 | Selisih tercatat per shift dan kasir |
| P3 | Transaksi, diskon sesuai izin, tunai, QRIS manual | M1 | QRIS belum terverifikasi tidak potong stok |
| P4 | Struk thermal + kirim WhatsApp | M1 | Tercetak di minimal 2 model printer nyata |
| P5 | Stok, resep bahan baku, HPP | M2 | Pembayaran sukses memotong stok sekali |
| P6 | Konfirmasi stok kurang | M2 | Pengonfirmasi dan jumlah tercatat |
| P7 | Jual offline + sinkron | M2 | 50 transaksi offline tersinkron tanpa hilang/dobel |
| P8 | Build semua platform via CI | M2 | Artefak Windows, macOS, Linux, Android, iOS dibuat tiap run |
| P9 | Meal karyawan | M2 | Bahan tercatat di ledger |
| P10 | Batal/refund (ajukan, setujui) | M2 | Refund tidak mengubah stok |

## Absensi (B)
| ID | Fitur | Fase | Lolos jika |
|---|---|---|---|
| H1 | Jadwal manual team leader | M3 | Histori tidak tertimpa |
| H2 | Check-in/out per jadwal | M3 | Duplikat ditolak database |
| H3 | Rekap hadir dan telat | M3 | Angka cocok dengan data mentah |
| H4 | Shift kas butuh check-in | M3 | Override pemilik tercatat |

## Panel Merchant (C)
| ID | Fitur | Fase | Lolos jika |
|---|---|---|---|
| M1 | Outlet, karyawan, izin | M3 | Perubahan izin berlaku di request berikutnya |
| M2 | Produk, bahan, stok, opname | M3 | Selisih pending_review |
| M3 | Laporan penjualan, kas, stok, kehadiran; ekspor CSV | M3 | Total laporan = total transaksi |
| M4 | Persetujuan batal/refund | M3 | Tercatat siapa menyetujui |

## Landing
| ID | Fitur | Fase | Lolos jika |
|---|---|---|---|
| W1 | Landing Nuvora: fitur, harga, unduhan, kontak | M3 | Statis, memuat di bawah 3 detik di 4G |
| T1 | Landing toko per merchant (katalog publik) | Fase 2 | Hanya produk yang diizinkan pemilik terbuka ke publik |

## Super Admin (D, M4)
| ID | Fitur | Lolos jika |
|---|---|---|
| S1 | Tenant dan pengguna: cari, suspend, reset | Aksi masuk audit log |
| S2 | Langganan: paket, masa aktif, riwayat | Perubahan tercatat |
| S3 | Metrik bisnis: tenant aktif 7/30 hari, transaksi/hari | Angka cocok dengan data |
| S4 | Kesehatan sistem: error API, gagal sinkron, status backup | Backup terakhir terlihat |
| S5 | Lihat data tenant read-only, HP disamarkan | Wajib 2FA dan alasan tertulis |
| S6 | Feature flag, versi minimum, pengumuman | Perubahan tercatat |
| S7 | Audit log tak bisa dihapus dari panel | Tidak ada endpoint hapus |

## Fase 2 dan seterusnya
Ongkir dari tarif jarak, loyalti aktif, QRIS/e-wallet otomatis, PPOB, multi-outlet lanjutan.
