# PRD Nuvora v3.1 (15 Desember 2026)

Pemilik: Muhammad Farid (Farid). Dokumen ini adalah snapshot kebutuhan per 15 Des 2026, bukan acuan utama untuk agent. Acuan produk terbaru: `docs/specs/00-index.md` dan file spec terkait; status implementasi dicocokkan dengan kode dan `STATUS.md`.

> **Catatan:** dokumen ini belum diselaraskan dengan perubahan terbaru. Bila isinya berbeda dari `docs/specs/` atau kode, jangan menerapkan aturan dari PRD ini.

## 1. Produk
POS + absensi karyawan untuk pedagang UMKM Indonesia. Janji: yang di pesaing jadi tambahan berbayar (absensi, bahan baku/HPP, kasir desktop) sudah termasuk, dengan harga lebih murah, dan mudah dipahami orang awam.
Segmen awal: warung makan dan kedai minuman. Hipotesis belum terbukti: pedagang 2-10 karyawan mau membayar untuk kontrol kas, stok, dan kehadiran dalam satu sistem. Masukan dari sekitar 5 pedagang: harga mahal, sistem ribet, fitur kurang lengkap, terutama sulit dipahami orang awam. Konsekuensi: kesederhanaan lebih penting daripada jumlah fitur; fitur lanjutan disembunyikan sampai dinyalakan.

## 2. Pembanding (dicek 15 Des 2026; cek ulang sebelum dipakai jualan)
Kasir Pintar Free: 1.000 barang, 1 pengguna, 3 laporan, struk bertanda air. Pro: Rp666.000/tahun, 10.000 barang, 5 akun staf. Desktop, absensi (Staff Plus), dan bahan baku adalah plugin berbayar terpisah. Sumber: kasirpintar.co.id/harga dan kolabora.id/aplikasi-kasir-gratis-umkm.

## 3. Produk dan platform
| Kode | Produk | Pengguna | Platform | Fase |
|---|---|---|---|---|
| A | POS offline | Kasir, dapur | Satu kode (Tauri 2): Windows, macOS, Linux, Android, iOS; build CI semua sejak M2; uji perangkat nyata mulai Windows dan Android | MVP |
| B | Absensi (Ruang Karyawan) | Karyawan, team leader | Android, iOS (Expo/TypeScript yang ada) | MVP |
| C | Panel Merchant | Pemilik | Web responsif | MVP |
| D | Super Admin | Farid | Web, domain terpisah | M4 |
| E | Landing Nuvora | Calon pelanggan | Web statis: fitur, harga, unduhan | M3 |
| F | Landing toko | Pembeli toko merchant | Web publik per toko (katalog) | Fase 2 |

## 4. Role
Hanya dua role di layar: **Pemilik** dan **Karyawan**. Manager, team leader, kasir, dapur adalah paket izin yang dinyalakan pemilik per orang. Menu hanya menampilkan yang diizinkan; server tetap memeriksa izin. Capability supervisor absensi hanya diberi/dicabut pemilik dan dicek langsung tiap operasi. Super admin hanya Farid.

## 5. Non-goals dan anti-goals
Di luar MVP: PPOB, QRIS/e-wallet otomatis, marketplace, akuntansi penuh, payroll nominal, poin loyalti aktif, multi-gudang, fitur AI, distribusi resmi macOS/iOS/Windows (M5).
Anti-goals (gagal walau berfungsi): kasir butuh lebih dari 3 ketukan untuk transaksi biasa; pesan error tanpa langkah berikut; akun terkunci setelah pasang ulang; menu yang tidak relevan tampil; fitur lanjutan muncul sebelum dibutuhkan.

## 6. Pembeda
1. Shift kas hanya setelah check-in (override pemilik).
2. Stok kurang butuh konfirmasi dapur, tercatat siapa dan berapa.
3. Meal karyawan Rp10.000 atau tarif pemilik, bahan tercatat di ledger.
4. Batal/refund diajukan kasir, disetujui pemilik.
5. Fase 2: ongkir dihitung server dari tarif jarak pemilik; nonaktif bila tarif kosong.
Belum diverifikasi apakah pesaing punya hal serupa.

## 7. Offline
POS menyimpan katalog dan antrean transaksi lokal. Tiap operasi punya idempotency key. Server sumber kebenaran harga, stok, izin; selisih ditandai untuk ditinjau, tidak ditimpa diam-diam. Stok boleh negatif dan ditandai "perlu dicek pemilik". Kekurangan stok saat offline dicatat; konfirmasi dapur menyusul saat online.

## 8. Stack
| Lapisan | Pilihan |
|---|---|
| Database dan auth | PostgreSQL, Supabase hosted (MVP); fondasi F2 dipertahankan |
| Absensi | Expo/TypeScript |
| Web (C, D, E, F) | Lanjutkan frontend yang ada |
| POS | Tauri 2 membungkus UI web (syarat: UI bisa di-build statis, belum dicek) |
| Bahasa | TypeScript; Rust hanya cangkang Tauri |
| Build | GitHub Actions (installer desktop tidak bisa di-build di HP) |
| Dev | VPS instaBox hanya sandbox dev (berhenti setelah 30 menit idle), bukan produksi |

## 9. Keamanan dan privasi
RLS diuji per role dan lintas tenant. PIN/password di-hash, rate limit, sesi perangkat bisa dicabut. Data kehadiran adalah data pribadi (UU PDP 27/2022): kumpulkan seperlunya, tanpa selfie/GPS di MVP. Backup harian di luar server utama; restore diuji sebelum ada pelanggan. Super Admin: read-only ke data tenant, nomor HP disamarkan, 2FA, alasan tertulis tiap buka data, audit log tak bisa dihapus; tanpa editor SQL bebas dan tanpa service-role key di browser. Panel admin di arcada.app diaudit dulu sebelum diisi data asli.

## 10. Login, error, alur lanjutan
- Satu sesi aktif per akun; login baru menutup sesi lama dan sesi lama menerima pesan LOGIN-03.
- Tidak ada kunci IP. Pasang ulang tidak pernah mengunci akun.
- 5 kali salah: kunci 5 menit (LOGIN-02). Pemilik diberi tahu login dari perangkat baru.
- Error selalu: apa yang gagal, penyebab, tombol, kode. Aksi berhasil punya "Selanjutnya"; gagal punya "Coba lagi" atau "Hubungi pemilik".
- Lolos jika: pasang ulang lalu login berhasil tanpa admin; login kedua menutup yang pertama; tiap error punya kode, penyebab, tombol; karyawan tidak melihat menu di luar izinnya.

## 11. Persona dan alur (persona rekaan; ganti dengan hasil wawancara)
Bu Sari, pemilik warung makan, 1 outlet, 3 karyawan, HP Android, belum pernah memakai kasir digital. Dimas, kasir 19 tahun, HP sendiri.
| Alur | Langkah | Jika gagal |
|---|---|---|
| Setup (target 15 menit) | Daftar, nama usaha, 5 produk contoh atau ketik, tambah karyawan + PIN, penjualan percobaan | Tiap langkah bisa diulang |
| Login karyawan | Pilih nama, PIN, layar jual | LOGIN-01, LOGIN-02 |
| Jual dan cetak | Pilih produk, tunai/QRIS, konfirmasi, struk, "Transaksi baru" | Printer gagal: kirim WhatsApp; stok kurang: konfirmasi dapur |
| Tutup shift | Hitung "uang di laci", ketik, lihat selisih | Selisih besar ditandai untuk pemilik |
| Absen masuk | "Masuk kerja", "Berhasil", "Selanjutnya" | Sudah check-in: pesan jelas, tanpa duplikat |

## 12. Paket (keputusan final)
Gratis: 1 outlet, 2 pengguna, struk tanpa watermark, kasir desktop, absensi dasar. Pro Rp399.000/tahun: 10 pengguna, bahan baku/HPP, laporan lengkap, ekspor. Biaya server, dukungan, dan sertifikat belum dihitung; angka ini hipotesis yang diuji di pilot.

## 13. Milestone
| M | Hasil | Selesai jika |
|---|---|---|
| M0 | Audit repo, F2, frontend, Expo, panel arcada; wawancara 10 pedagang | Peta ada/rusak/belum + catatan 10 wawancara |
| M1 | POS: login, shift, tunai, struk | 1 warung pakai 7 hari berturut-turut |
| M2 | Offline, stok, resep, QRIS manual; build CI semua platform | P1-P7 PASS di CI; installer Windows dan APK diuji perangkat nyata |
| M3 | Absensi, Panel Merchant, Landing Nuvora | 3 pedagang pakai 14 hari |
| M4 | Super Admin, langganan, backup teruji | 1 pedagang membayar |
| M5 | Tanda tangan dan distribusi resmi macOS/iOS/Windows; Landing toko | Ada permintaan nyata; sertifikat dibeli |

## 14. Ukuran sukses dan batas berhenti
Aktivasi: struk pertama dalam 15 menit. Retensi: separuh pilot masih transaksi di hari ke-30. Uang: minimal 3 dari 10 pilot bersedia bayar. Kurang dari 3: hentikan tambah fitur, ganti segmen atau masalah.

## 15. Keputusan final
| # | Keputusan |
|---|---|
| 1 | Frontend yang ada boleh diubah untuk login, error, menu per role |
| 2 | Segmen awal warung makan dan kedai minuman |
| 3 | Stok boleh negatif, ditandai |
| 4 | Offline: kekurangan stok dicatat, konfirmasi dapur menyusul |
| 5 | Supabase hosted untuk MVP |
| 6 | Paket Gratis dan Pro Rp399.000/tahun |
| 7 | Shift kas setelah check-in, override pemilik |
| 8 | POS semua platform dari satu kode; distribusi resmi di M5 (butuh biaya sertifikat) |
| 9 | Selisih opname: semua pending_review sampai ada ambang |
| 10 | Kunci akun 5 salah / 5 menit |
| 11 | Eksekusi: satu sesi berurutan, review di akhir |

## 16. Struktur proyek
```
nuvora/
  apps/pos  apps/absensi  apps/panel  apps/admin  apps/landing  apps/toko
  packages/shared (tipe, peta error, izin)   packages/ui (ErrorPanel, SuccessNext)
  supabase/ (migration, fungsi, test)        docs/
```
Struktur repo yang ada dipetakan di M0; file tidak dipindah sebelum audit selesai.
