# Daftar fitur Nuvora (status 21 Des 2026)

Fase: MVP = M1-M3, M4, M5/F2 sesuai PRD §13. Status di bawah adalah status implementasi per 21 Des 2026, bukan klaim lolos kriteria sampai ada bukti E2E/CI. Artefak: **ADA** = tersedia di kode dan build lulus; **SEBAGIAN** = sebagian jalur sudah ada; **BELUM** = belum ada. Bukti build: `npm --prefix apps/web run build`, `npm --prefix apps/admin run build`, `npm --prefix apps/landing run build`, `npm --prefix apps/panel run build` (20 Des 2026), serta `npm --prefix apps/absensi run build:web` exit 0 (21 Des 2026).

## Akun, login, role
| ID | Fitur | Fase | Lolos jika | Status 20 Des 2026 |
|---|---|---|---|---|
| L1 | Satu sesi per akun, login baru menggantikan | MVP | Sesi lama menerima LOGIN-03 | **SEBAGIAN** — admin dapat memaksa logout sesi lain (`SESI_DIPUTUS`); belum ada aturan satu sesi saat login baru pengguna tenant |
| L2 | Tanpa kunci IP | MVP | Login dari IP berbeda dan pasang ulang berhasil | **SEBAGIAN** — tidak ada kunci IP di aplikasi; belum diuji lintas IP/pasang ulang |
| L3 | Kunci 5 menit setelah 5 salah | MVP | Setelah 5 menit login benar berhasil | **SEBAGIAN** — lockout admin (default 5 percobaan) ada; lockout tenant POS belum ada |
| L4 | Notifikasi login perangkat baru ke pemilik | MVP | Satu catatan per perangkat baru | **BELUM** |
| L5 | Login karyawan dengan PIN di perangkat toko | M1 | Ganti kasir dalam 3 ketukan | **BELUM** — login memakai email/password |
| R1 | Dua role + paket izin; menu sesuai izin | MVP | Endpoint tetap menolak tanpa izin | **SEBAGIAN** — role owner/employee + RLS + pembatasan karyawan di web; paket izin granular merchant belum; admin punya permission modul |
| E1 | Error tiga bagian + kode | MVP | Semua kode punya penyebab dan tombol | **ADA** — `ErrorNotice` + `AppError` web; audit semua kode E2E belum |
| E2 | Tombol "Selanjutnya" setelah sukses | MVP | Tidak ada layar buntu | **ADA** — tombol lanjut ada di `ErrorNotice`; audit semua layar sukses belum |

## POS (A)
| ID | Fitur | Fase | Lolos jika | Status 20 Des 2026 |
|---|---|---|---|---|
| P1 | Login perangkat + PIN kasir | M1 | Kasir outlet lain ditolak server | **BELUM** |
| P2 | Buka/tutup shift, kas masuk/keluar | M1 | Selisih tercatat per shift dan kasir | **BELUM** |
| P3 | Transaksi, diskon sesuai izin, tunai, QRIS manual | M1 | QRIS belum terverifikasi tidak potong stok | **ADA** — Tunai + QRIS manual; pending tidak potong stok, verifikasi potong sekali; diskon persen per produk dihitung per unit dan hanya Pemilik yang dapat mengubah; E2E browser belum |
| P4 | Struk thermal + kirim WhatsApp | M1 | Tercetak di minimal 2 model printer nyata | **SEBAGIAN** — pratinjau thermal + bagikan teks WA; belum cetak printer nyata |
| P5 | Stok, resep bahan baku, HPP | M2 | Pembayaran sukses memotong stok sekali | **SEBAGIAN** — ledger stok append-only + restok + pengurangan saat pembayaran sukses/verifikasi QRIS + foto produk; resep bahan baku/HPP belum |
| P6 | Konfirmasi stok kurang | M2 | Pengonfirmasi dan jumlah tercatat | **BELUM** |
| P7 | Jual offline + sinkron | M2 | 50 transaksi offline tersinkron tanpa hilang/dobel | **BELUM** di aplikasi web (POC Tauri/SQLite di `laporan.md` adalah artefak terpisah) |
| P8 | Build semua platform via CI | M2 | Artefak Windows, macOS, Linux, Android, iOS dibuat tiap run | **BELUM** — hanya build web lokal (web/admin/landing/panel/absensi); native/desktop belum; belum ada CI |
| P9 | Meal karyawan | M2 | Bahan tercatat di ledger | **BELUM** |
| P10 | Batal/refund (ajukan, setujui) | M2 | Refund tidak mengubah stok | **BELUM** — hanya hapus transaksi oleh Pemilik (tidak mengembalikan stok) |

## Absensi (B)
| ID | Fitur | Fase | Lolos jika | Status 21 Des 2026 |
|---|---|---|---|---|
| H1 | Jadwal manual team leader | M3 | Histori tidak tertimpa | **ADA** — jadwal manual oleh Pemilik/supervisor (`can_manage`), edit/batal soft, histori versi via trigger; API `/api/v2/absensi/jadwal`; uji SQL remote lulus; build web + smoke UI mock lulus (native/E2E backend nyata belum) |
| H2 | Check-in/out per jadwal | M3 | Duplikat ditolak database | **ADA** — check-in/out satu kali per jadwal, duplikat ditolak DB, check-out butuh check-in; API `/api/v2/absensi/checkin` dan `/checkout`; uji SQL remote lulus; build web + smoke UI mock lulus (native/E2E backend nyata belum) |
| H3 | Rekap hadir dan telat | M3 | Angka cocok dengan data mentah | **ADA** — rekap hadir/telat/belum check-in/selesai/dibatalkan per karyawan, cocok data mentah di uji SQL remote; API `/api/v2/absensi/rekap`; build web + smoke UI mock lulus (native/E2E backend nyata belum) |
| H4 | Shift kas butuh check-in | M3 | Override pemilik tercatat | **BELUM** — menunggu shift kas POS (P2) dan PIN kasir (P1) |

## Panel Merchant (C)
| ID | Fitur | Fase | Lolos jika | Status 20 Des 2026 |
|---|---|---|---|---|
| M1 | Outlet, karyawan, izin | M3 | Perubahan izin berlaku di request berikutnya | **SEBAGIAN** — outlet di Pengaturan + kelola karyawan, aktif/nonaktif, dan toggle Supervisor Absensi di Panel Merchant; izin granular dan multi-outlet belum; uji SQL/API remote lulus, E2E browser belum |
| M2 | Produk, bahan, stok, opname | M3 | Selisih pending_review | **SEBAGIAN** — produk/diskon/foto + stok/restok/ledger; bahan dan opname belum |
| M3 | Laporan penjualan, kas, stok, kehadiran; ekspor CSV | M3 | Total laporan = total transaksi | **SEBAGIAN** — laporan penjualan (KPI, metode, kategori, produk) + CSV khusus Pro; laporan kas/stok/kehadiran belum; uji total = transaksi belum E2E |
| M4 | Persetujuan batal/refund | M3 | Tercatat siapa menyetujui | **BELUM** |

## Landing
| ID | Fitur | Fase | Lolos jika | Status 20 Des 2026 |
|---|---|---|---|---|
| W1 | Landing Nuvora: fitur, harga, unduhan, kontak | M3 | Statis, memuat di bawah 3 detik di 4G | **ADA (SEBAGIAN)** — `apps/landing` berisi fitur, harga PRD (Gratis + Pro Rp399.000/tahun), info unduh PWA, kontak/form minat; demo lokal + API `/api/v2/landing/leads` (RPC `landing_lead_*`); build/lint lulus dan API diuji via Node; belum E2E browser, ukur <3 detik 4G, atau aplikasi desktop/toko aplikasi |
| T1 | Landing toko per merchant (katalog publik) | Fase 2 | Hanya produk yang diizinkan pemilik terbuka ke publik | **BELUM** |

## Super Admin (D, M4)
| ID | Fitur | Lolos jika | Status 20 Des 2026 |
|---|---|---|---|
| S1 | Tenant dan pengguna: cari, suspend, reset | Aksi masuk audit log | **ADA** — halaman + RPC admin; email reset butuh `SUPABASE_SERVICE_ROLE_KEY`/SMTP dan belum terverifikasi |
| S2 | Langganan: paket, masa aktif, riwayat | Perubahan tercatat | **ADA** — tagihan/pembayaran manual/perpanjang ada; payment gateway otomatis belum |
| S3 | Metrik bisnis: tenant aktif 7/30 hari, transaksi/hari | Angka cocok dengan data | **SEBAGIAN** — UI/RPC metrik ada; belum diuji cocok dengan data |
| S4 | Kesehatan sistem: error API, gagal sinkron, status backup | Backup terakhir terlihat | **SEBAGIAN** — halaman kesehatan + refresh status ada; backup eksternal nyata belum terhubung |
| S5 | Lihat data tenant read-only, HP disamarkan | Wajib 2FA dan alasan tertulis | **SEBAGIAN** — detail tenant + helper masking ada; 2FA (`require_2fa_for_admins=false`) dan alasan wajib belum diaktifkan |
| S6 | Feature flag, versi minimum, pengumuman | Perubahan tercatat | **ADA** — halaman + RPC + banner/pengumuman di web |
| S7 | Audit log tak bisa dihapus dari panel | Tidak ada endpoint hapus | **ADA** — halaman audit + trigger immutable; tidak ada endpoint hapus |

Rincian modul admin: `Daftar fitur admin.md`.

## Fase 2 dan seterusnya
Ongkir dari tarif jarak, loyalti aktif, QRIS/e-wallet otomatis, PPOB, multi-outlet lanjutan — **BELUM**.
