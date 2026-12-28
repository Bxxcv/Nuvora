# STATUS — Nuvora (audit dokumentasi 28 Des 2026)

Inventaris path dan konfigurasi diperbarui 28 Des 2026. Ringkasan fitur dan bukti tes di bawah berasal dari snapshot 26 Des atau lebih lama dan belum dijalankan ulang pada audit bersih-bersih ini. Acuan produk terbaru: `docs/specs/00-index.md` dan spec terkait; status implementasi harus dibaca bersama kode serta tanggal bukti.

## Ringkasan
- Aplikasi aktif: `apps/web` (Nuvora POS PWA), `apps/admin` (Nuvora Super Admin), `apps/landing` (landing publik Nuvora), `apps/panel` (Panel Merchant batch 1), dan `apps/absensi` (Nuvora Absensi H1–H3), backend Supabase hosted.
- Stack aktif: React 19 + Vite + TypeScript + Tailwind CSS 4 + Supabase JS. Admin memakai serverless API `apps/admin/api/admin.js` (`/api/admin`) dengan service-role key hanya di env server. Landing memakai `apps/landing/api/v2/landing/leads.js` (`/api/v2/landing/leads`) dengan anon key server + RPC ber-RLS (tanpa service-role). Panel Merchant memakai `apps/panel/api/v2/panel/[resource].js` (`/api/v2/panel/*`) dengan anon key + JWT user + RPC ber-RLS; service-role opsional hanya di env server untuk Auth Admin karyawan. Absensi memakai Expo + React Native + TypeScript dan API `apps/absensi/api/v2/absensi/[resource].js` (`/api/v2/absensi/*`) dengan anon key + JWT user + RPC ber-RLS tanpa service-role.
- `apps/web`, `apps/admin`, `apps/landing`, `apps/panel`, dan `apps/absensi` punya manifest dan/atau konfigurasi Vercel masing-masing. Root `src/` (29 file) dan `api/` (8 file) berbeda dari app workspace, tetapi root juga punya `package.json`, `vite.config.ts`, dan `vercel.json`; belum terbukti aman untuk dihapus. Root Directory Vercel tidak diperiksa di dashboard.
- Absensi sudah tersedia sebagai app Expo/React Native (`apps/absensi`), tetapi build native Android/iOS dan uji perangkat belum diverifikasi; verifikasi lokal memakai typecheck + Expo web export. Belum ada aplikasi untuk landing toko, desktop Tauri, atau CI.

## Snapshot fitur terakhir tercatat 26 Des 2026
Status lengkap per ID tercatat di `docs/FITUR.md`; belum diverifikasi ulang pada audit ini. Ringkasannya:
- **POS web (`apps/web`)**: ADA — login/daftar/logout/reset password, onboarding tenant, role Pemilik/Karyawan, Ringkasan, Kasir, Transaksi, Produk, Stok, Pelanggan, Laporan, Pengaturan, Chat Layanan, PWA app shell.
- **Pembayaran & diskon**: ADA — Tunai dan QRIS manual; QRIS pending (`menunggu`) tidak memotong stok, verifikasi kasir memotong stok sekali; diskon persen per produk dihitung per unit; PPN dari Pengaturan; struk kondisional (tanpa QRIS/tunai yang tidak relevan).
- **Paket**: sebagian terverifikasi — UI landing, POS, dan Panel masih menyebut Free 3 pengguna (`apps/landing/src/content.ts:125`, `apps/web/src/lib/api.ts:171`, `apps/panel/api/v2/panel/[resource].js:164`), sedangkan migration lokal terbaru untuk batas paket menetapkan 6 akun aktif total (pemilik + 5 karyawan) (`supabase/migrations/20261227000001_specs_plan_limits.sql:1-3,28-34`). Belum diselaraskan atau diverifikasi terhadap database remote; rincian di `docs/CLEANUP-AUDIT.md`. Fitur paket lainnya merujuk snapshot 26 Des.
- **Akses & guard**: ADA — `app_access_context()` + `tenant_access_reason()` untuk suspend/ban/sesi diputus/tenant suspend/expired/maintenance; error web memakai komponen tiga bagian dan kode (`LOGIN-01..03`, `SYNC-01..04`, `SYS-00`).
- **Chat Layanan user**: ADA — pesan teks + lampiran (gambar/PDF, maks. 5 MB, 3 file), body boleh kosong jika ada lampiran, layout anti-penumpukan, bubble mengetik via Supabase Realtime Broadcast.
- **Panel Merchant (`apps/panel`)**: fitur dirangkum dari snapshot 26 Des — login/daftar/logout, reset password, guard Pemilik, Ringkasan, Karyawan, Pengaturan, Keuangan dan Laporan Pro. Teks UI/API masih menyatakan kuota Gratis 3; migration lokal terbaru menyatakan 6 akun aktif total. Pengiriman email reset/undangan aktual belum diverifikasi.
- **Absensi (`apps/absensi`)**: ADA (H1–H3) — app Expo/React Native untuk login akun Nuvora, check-in/out per jadwal, jadwal manual supervisor/Pemilik dengan histori versi, edit/batal soft, dan rekap hadir/telat/belum check-in per karyawan; RLS + pembatasan karyawan vs supervisor/Pemilik; API `/api/v2/absensi/*` (RPC ber-RLS, tanpa service-role). H4 belum ada karena bergantung POS. Build native/device dan E2E terhadap backend nyata belum diverifikasi.
- **Landing (`apps/landing`)**: ADA (sebagian, snapshot 26 Des) — konten statis di `apps/landing/src/content.ts`; demo POS/absensi/owner dengan data ilustrasi + transaksi localStorage; formulir minat/pertanyaan memakai API `/api/v2/landing/leads`. Klaim kuota di halaman masih 3 pengguna; lihat temuan paket di atas. E2E browser dan target <3 detik di 4G belum diverifikasi.
- **Super Admin (`apps/admin`)**: ADA sebagian — login khusus admin, precheck login, lockout, logout, paksa logout sesi lain, dashboard, usaha/detail usaha, pengguna, langganan/tagihan, PPN, komisi (terkunci sampai angka disetujui), audit log, kesehatan sistem, feature flag/pengumuman, admin/operator, notifikasi, laporan, pengaturan, Chat Layanan inbox + balasan + lampiran + bubble mengetik.
- **Belum ada di POS**: PIN kasir/perangkat, shift kas, offline queue transaksi, resep bahan baku/HPP, konfirmasi stok kurang, meal karyawan, batal/refund berjenjang, thermal printer nyata, laporan kas/stok/kehadiran. H4 Absensi (shift kas butuh check-in) menunggu shift kas POS/P2 dan PIN kasir/P1.
- **Belum ada di admin**: 2FA/TOTP aktif (setting `require_2fa_for_admins=false`), alasan wajib untuk lihat data tenant, backup eksternal nyata, integrasi payment gateway otomatis, email/WhatsApp transaksional terverifikasi.

## Database & migration (inventaris lokal 28 Des 2026)
- Ada 47 file di `supabase/migrations/`; yang terbaru lokal `20261227000008_specs_daily_report.sql`. Delapan migration bertanggal 27 Des 2026 ada di lokal; penerapan migration tersebut ke remote belum diperiksa pada audit ini.
- Ada 15 file `*.test.sql`; `supabase/tests/run.sh` menjalankan seluruh berkas tersebut melalui Docker. Test SQL tidak dijalankan pada audit bersih-bersih ini.
- Riwayat remote dan hasil SQL yang tercantum di bawah adalah bukti historis sampai 26 Des atau lebih lama, bukan verifikasi status remote saat ini.
- Migration 20 Des 2026 yang diterapkan remote: `20261220000001_discount_qris_receipt_plan`, `20261220000002_fix_verify_qris_variable`, `20261220000003_discount_per_unit_consistency`, `20261220000004_support_chat_inbox_uploads`, `20261220000005_support_admin_attachments`, `20261220000006_landing_leads`, `20261220000007_fix_landing_lead_update`.
- Bukti SQL 20 Des 2026 (rollback): balasan admin attachment-only berhasil (message id 17 sementara), `path_valid=true`, `path_traversal=false`, `PESAN_KOSONG`, `LAMPIRAN_TERLALU_BANYAK`, `LAMPIRAN_TIDAK_VALID`, policy `support_attachments_admin_insert/delete/select` ada, trigger batas pengguna Gratis menghasilkan `BATAS_PENGGUNA_TERCAPAI`.
- Bukti UI smoke Panel Merchant via Playwright/Chromium lokal (20 Des 2026): `/login`, `/daftar`, `/reset-password`, validasi form kosong, mode lupa kata sandi, guard redirect `/ringkasan` → `/login`; tanpa error runtime.
- Bukti SQL Panel Merchant 20 Des 2026: migration `panel_merchant` diterapkan remote; test transaksi rollback `supabase/tests/panel_merchant.test.sql` lulus (`PANEL_TEST_OK`) mencakup quota, isolasi tenant, dashboard paid-only, nonaktif/`AKUN_NONAKTIF`, akses karyawan ditolak; uji API live remote via Node: register/check-role/dashboard/settings/employees GET/POST/PUT, kuota 409 `QUOTA-01`, akses karyawan 403 `LOGIN-03`, nonaktifkan memutus sesi, data uji sudah dibersihkan.
- Bukti SQL landing 20 Des 2026: RPC `landing_lead_create/get/update/delete` lulus sebagai role `anon` (normalisasi email, update, delete, kunci akses salah ditolak, validasi `invalid_email`/`invalid_message`); `landing_leads` RLS aktif, 0 grant tabel untuk anon/authenticated, akses REST langsung anon 401, sisa baris uji 0. Migration 07 memperbaiki `landing_lead_update` yang sempat mengembalikan objek null saat kunci salah.
- Bukti SQL Absensi 21 Des 2026 (transaksi rollback remote lewat Supabase MCP): `supabase/tests/absensi.test.sql` lulus (`ABSENSI_REMOTE_TEST_LULUS`) untuk RLS/privilege, isolasi tenant, supervisor vs karyawan, check-in/out sekali per jadwal, duplikat ditolak, check-out butuh check-in, multi-shift sehari, batal idempoten, histori versi tidak tertimpa, rekap cocok data mentah, dan `panel_dashboard`; fixture 3 karyawan memakai `tenant_admin_meta.plan='Pro'` sesuai batas Free yang berlaku saat uji tersebut; sisa data uji 0.
- Regresi SQL Panel 21 Des 2026 setelah migration Absensi: `attendance_available=true` dan `kehadiran_hari_ini` terisi dari jadwal/check-in (`PANEL_REGRESI_LULUS`); assertion `assert_attendance_available` di `supabase/tests/panel_merchant.test.sql` sudah diperbarui ke `true`.

## Bukti historis terakhir tercatat (26 Des 2026)
- Remote SQL transaksi rollback (`free_pro_entitlements`): Free `user_limit=3` + `batas_pengguna=3`, profil ke-4 ditolak `BATAS_PENGGUNA_TERCAPAI`, custom footer/expense/finance/delete ditolak `FITUR_PRO_SAJA`, base settings Free tetap tersimpan; Pro `user_limit=null`, profil ke-4 dan delete pengeluaran diizinkan; `platform_settings.pro_plan_price=399000`; tenant tetap Pro dan 0 baris probe tersisa.
- Remote SQL storage `receipt-logos` (transaksi rollback): owner Pro bisa insert/select/update tenant sendiri; lintas tenant tidak terlihat dan tidak bisa diupdate; insert lintas tenant ditolak; karyawan Pro hanya bisa select (insert/update ditolak); owner Free hanya bisa select (insert/update ditolak). Policy delete terpasang; eksekusi hapus via Storage API belum diuji.
- `npm --prefix apps/web run build` + `lint` — exit 0; `node --test apps/web/tests/sync-api.test.mjs` — 15/15 PASS.
- `npm --prefix apps/panel run build` + `lint` — exit 0; `node --check 'apps/panel/api/v2/panel/[resource].js'` dan `node --check apps/web/api/v2/sync.js` — exit 0.
- `npm --prefix apps/landing run build` + `lint` — exit 0.
- Deploy production via Vercel API (token `TOKEN_VERCEL` di `.env.local`): `nuvora-pos` (`dpl_J5Qotf5SmWWU9Rb4icuoqNVT6Gem`), `nuvora-panel` (`dpl_EvKcrgf9K4UsEyNNSLkuLKQixoE7`), dan `nuvora`/landing (`dpl_7yVEixRH8zw6f85cFz9YzEz5qeyi`) READY; live 200; bundle baru terverifikasi di live (watermark web, chunk `LaporanPage`/`KeuanganPage` panel, harga landing).
- Belum diverifikasi setelah patch paket: eksekusi `supabase/tests/panel_merchant.test.sql` dan `supabase/tests/expenses_purchases.test.sql` di Postgres lokal (Docker/psql tidak tersedia), hapus logo end-to-end via Storage API, dan E2E browser Free/Pro (watermark, gate UI, upload/hapus logo).
- `npm --prefix apps/web run build` — exit 0; PWA `generateSW`, precache 22 entry (1141.22 KiB).
- `npm --prefix apps/web run lint` — exit 0.
- `npm --prefix apps/admin run build` — exit 0 (ada peringatan ukuran chunk > 500 kB).
- `npm --prefix apps/admin run lint` — exit 0.
- `node --check apps/admin/api/admin.js` — exit 0.
- `npm --prefix apps/landing run build` — exit 0; `dist` 546.5K (JS 416.23 kB / gzip 131.62 kB, CSS 82.32 kB / gzip 18.15 kB).
- `npm --prefix apps/landing run lint` — exit 0.
- `node --check apps/landing/api/v2/landing/leads.js` — exit 0.
- `node --check 'apps/panel/api/v2/panel/[resource].js'` — exit 0.
- `npm --prefix apps/panel run build` — exit 0 (peringatan ukuran chunk > 500 kB).
- `npm --prefix apps/panel run lint` — exit 0.
- `npm --prefix apps/absensi run typecheck` — exit 0 (21 Des 2026).
- `npm --prefix apps/absensi run build:web` — exit 0; Expo export web, bundle 776 KB (264 modul).
- `node --check 'apps/absensi/api/v2/absensi/[resource].js'` — exit 0.
- UI smoke Absensi via Playwright/Chromium lokal terhadap export web dengan mock Supabase/API (21 Des 2026): login, check-in/check-out, buat/batalkan jadwal, riwayat, rekap, validasi tanggal, logout — `ABSENSI_UI_SMOKE_LULUS`; backend nyata diuji terpisah lewat SQL remote.
- Uji API Panel Merchant mock + live remote via Node (20 Des 2026): tanpa auth 401, resource tidak dikenal 404, validasi 400, alur owner/karyawan/settings/kuota lulus; API prototipe lama di `apps/panel/api/*.js` sudah dihapus.
- Uji API landing via Node terhadap Supabase remote (20 Des 2026): 11 PASS — POST/GET/PUT/DELETE, kunci akses salah 404, validasi email/pesan 400, metode salah 405; baris uji terhapus.
- Belum diverifikasi: E2E browser Panel Merchant (login/daftar/reset/undangan/responsif) dan landing (demo, modal lead, responsif) serta target <3 detik di 4G; pengiriman email reset/undangan nyata (SMTP Supabase); E2E browser Absensi terhadap backend nyata, build native Android/iOS dan uji perangkat; E2E browser Realtime typing, upload/signed URL, scroll chat panjang, login/reset/undangan/email; build CI.

## Lingkungan dan hal yang belum diverifikasi (audit 28 Des 2026)
- Audit berjalan pada branch `fix/batch-6` yang dibuat dari `origin/main`; perubahan ini belum di-push atau di-merge.
- Ada `vercel.json` di root dan pada lima app. Pengaturan Root Directory tiap project, deployment live terkini, dan nilai env hosting tidak diperiksa.
- Repo tidak memiliki workflow di `.github/`; status CI otomatis tidak diverifikasi. Test SQL membutuhkan Docker dan tidak dijalankan di audit ini.
- Status remote migration, E2E terbaru, pengiriman email nyata, build native Android/iOS, dan uji perangkat belum diperbarui; gunakan tanggal bukti historis di atas.

## PENDING_OWNER_DECISION
- Metode HPP/laba sederhana, mekanisme tagihan Pro (IAP/RevenueCat vs QRIS/invoice), dan SLA support belum diputuskan.
- Arsitektur akses: landing memakai `/api/v2/landing/leads` (serverless + RPC anon, tanpa service-role); web memakai Supabase JS + RPC ber-RLS; admin memakai `/api/admin`. Keputusan menyeluruh soal lapisan `/api/v2/*` masih terbuka.
- Filter tanggal di `Transaksi.tsx` belum diputuskan/diterapkan.
- Toleransi terlambat/check-in Absensi: saat ini telat dihitung bila check-in setelah jam mulai (grace 0 menit) dan belum ada batas jendela check-in; menunggu keputusan pemilik.
- Backup harian eksternal, payment gateway otomatis, dan skema komisi belum diaktifkan.

## Langkah berikut
1. Selaraskan teks kuota 3 pengguna di UI/API dengan migration lokal terbaru yang menetapkan 6 akun aktif; belum dikerjakan karena di luar scope bersih-bersih.
2. Verifikasi migration/test terbaru terhadap database dan konfigurasi Root Directory/deployment di dashboard sebelum menghapus kandidat apa pun.
3. Pertahankan `reports/`, `src/`, dan `api/` sampai pemakaian dan deployment root dipastikan; `Work flow ai/` perlu konfirmasi pemilik sebelum dihapus.
