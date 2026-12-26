# STATUS — Nuvora (26 Des 2026)

Sumber status terkini. Spesifikasi produk tetap di `docs/PRD.md`; rincian fitur dan status per ID ada di `docs/FITUR.md`.

## Ringkasan
- Aplikasi aktif: `apps/web` (Nuvora POS PWA), `apps/admin` (Nuvora Super Admin), `apps/landing` (landing publik Nuvora), `apps/panel` (Panel Merchant batch 1), dan `apps/absensi` (Nuvora Absensi H1–H3), backend Supabase hosted.
- Stack aktif: React 19 + Vite + TypeScript + Tailwind CSS 4 + Supabase JS. Admin memakai serverless API `apps/admin/api/admin.js` (`/api/admin`) dengan service-role key hanya di env server. Landing memakai `apps/landing/api/v2/landing/leads.js` (`/api/v2/landing/leads`) dengan anon key server + RPC ber-RLS (tanpa service-role). Panel Merchant memakai `apps/panel/api/v2/panel/[resource].js` (`/api/v2/panel/*`) dengan anon key + JWT user + RPC ber-RLS; service-role opsional hanya di env server untuk Auth Admin karyawan. Absensi memakai Expo + React Native + TypeScript dan API `apps/absensi/api/v2/absensi/[resource].js` (`/api/v2/absensi/*`) dengan anon key + JWT user + RPC ber-RLS tanpa service-role.
- Folder root `src/`, `api/`, `UI UX Dashboard panel/`, dan `Desain landing page/` adalah referensi/legacy; build aktif dari `apps/web`, `apps/admin`, `apps/landing`, `apps/panel`, dan `apps/absensi`.
- Absensi sudah tersedia sebagai app Expo/React Native (`apps/absensi`), tetapi build native Android/iOS dan uji perangkat belum diverifikasi; verifikasi lokal memakai typecheck + Expo web export. Belum ada aplikasi untuk landing toko, desktop Tauri, atau CI.

## Status fitur per 26 Des 2026
Status lengkap per ID: `docs/FITUR.md`. Ringkasnya:
- **POS web (`apps/web`)**: ADA — login/daftar/logout/reset password, onboarding tenant, role Pemilik/Karyawan, Ringkasan, Kasir, Transaksi, Produk, Stok, Pelanggan, Laporan, Pengaturan, Chat Layanan, PWA app shell.
- **Pembayaran & diskon**: ADA — Tunai dan QRIS manual; QRIS pending (`menunggu`) tidak memotong stok, verifikasi kasir memotong stok sekali; diskon persen per produk dihitung per unit; PPN dari Pengaturan; struk kondisional (tanpa QRIS/tunai yang tidak relevan).
- **Paket**: ADA — Free: 3 pengguna, 1 outlet, 1.000 produk, struk standar + watermark Nuvora, laporan harian sederhana; Pro: pengguna/produk tanpa batas, custom struk/logo tanpa watermark, pengeluaran/pembelian/laba, laporan lengkap + ekspor CSV. Gate server + UI Panel/Web; fitur QRIS dapat dinonaktifkan flag `FITUR_QRIS_NONAKTIF`; harga Pro DB/default Rp399.000/tahun.
- **Akses & guard**: ADA — `app_access_context()` + `tenant_access_reason()` untuk suspend/ban/sesi diputus/tenant suspend/expired/maintenance; error web memakai komponen tiga bagian dan kode (`LOGIN-01..03`, `SYNC-01..04`, `SYS-00`).
- **Chat Layanan user**: ADA — pesan teks + lampiran (gambar/PDF, maks. 5 MB, 3 file), body boleh kosong jika ada lampiran, layout anti-penumpukan, bubble mengetik via Supabase Realtime Broadcast.
- **Panel Merchant (`apps/panel`)**: ADA (batch 1) — login/daftar/logout, reset password via tautan email, guard khusus Pemilik, Ringkasan nyata, Karyawan & Izin (kuota Gratis 3/Pro tanpa batas, Supervisor Absensi, aktif/nonaktif, kirim ulang undangan), Pengaturan/Outlet, Keuangan + Laporan Pro (Free terkunci dengan upgrade modal). API `/api/v2/panel/*` memakai anon key + JWT + RPC/RLS; kehadiran hari ini memakai data nyata dari jadwal/check-in Absensi (`attendance_available=true`); upgrade paket hanya informasi melalui admin Nuvora; pengiriman email reset/undangan belum terverifikasi aktual.
- **Absensi (`apps/absensi`)**: ADA (H1–H3) — app Expo/React Native untuk login akun Nuvora, check-in/out per jadwal, jadwal manual supervisor/Pemilik dengan histori versi, edit/batal soft, dan rekap hadir/telat/belum check-in per karyawan; RLS + pembatasan karyawan vs supervisor/Pemilik; API `/api/v2/absensi/*` (RPC ber-RLS, tanpa service-role). H4 belum ada karena bergantung POS. Build native/device dan E2E terhadap backend nyata belum diverifikasi.
- **Landing (`apps/landing`)**: ADA (sebagian) — di-port dari `Desain landing page/` tanpa script Arena; konten statis di `src/content.ts`; paket Gratis + Pro Rp399.000/tahun tanpa toggle bulanan/trial; demo POS/absensi/owner interaktif dengan data ilustrasi + transaksi localStorage; bagian unduh menjelaskan pemasangan PWA; formulir minat/pertanyaan memakai API `/api/v2/landing/leads` + tabel `landing_leads` (akses via kunci unik, ubah/hapus). Belum diuji E2E browser atau <3 detik di 4G; aplikasi desktop/toko aplikasi belum tersedia.
- **Super Admin (`apps/admin`)**: ADA sebagian — login khusus admin, precheck login, lockout, logout, paksa logout sesi lain, dashboard, usaha/detail usaha, pengguna, langganan/tagihan, PPN, komisi (terkunci sampai angka disetujui), audit log, kesehatan sistem, feature flag/pengumuman, admin/operator, notifikasi, laporan, pengaturan, Chat Layanan inbox + balasan + lampiran + bubble mengetik.
- **Belum ada di POS**: PIN kasir/perangkat, shift kas, offline queue transaksi, resep bahan baku/HPP, konfirmasi stok kurang, meal karyawan, batal/refund berjenjang, thermal printer nyata, laporan kas/stok/kehadiran. H4 Absensi (shift kas butuh check-in) menunggu shift kas POS/P2 dan PIN kasir/P1.
- **Belum ada di admin**: 2FA/TOTP aktif (setting `require_2fa_for_admins=false`), alasan wajib untuk lihat data tenant, backup eksternal nyata, integrasi payment gateway otomatis, email/WhatsApp transaksional terverifikasi.

## Database & migration
- 37 file migration ada di `supabase/migrations/`. Riwayat migration remote mencatat 37 versi, terbaru `20261225180634` (`free_pro_entitlements`, dari file lokal `20261225000001_free_pro_entitlements.sql`). `20261217000001_mvp_pwa.sql` tidak muncul di riwayat migration remote.
- Migration 20 Des 2026 yang diterapkan remote: `20261220000001_discount_qris_receipt_plan`, `20261220000002_fix_verify_qris_variable`, `20261220000003_discount_per_unit_consistency`, `20261220000004_support_chat_inbox_uploads`, `20261220000005_support_admin_attachments`, `20261220000006_landing_leads`, `20261220000007_fix_landing_lead_update`.
- Bukti SQL 20 Des 2026 (rollback): balasan admin attachment-only berhasil (message id 17 sementara), `path_valid=true`, `path_traversal=false`, `PESAN_KOSONG`, `LAMPIRAN_TERLALU_BANYAK`, `LAMPIRAN_TIDAK_VALID`, policy `support_attachments_admin_insert/delete/select` ada, trigger batas pengguna Gratis menghasilkan `BATAS_PENGGUNA_TERCAPAI`.
- Bukti UI smoke Panel Merchant via Playwright/Chromium lokal (20 Des 2026): `/login`, `/daftar`, `/reset-password`, validasi form kosong, mode lupa kata sandi, guard redirect `/ringkasan` → `/login`; tanpa error runtime.
- Bukti SQL Panel Merchant 20 Des 2026: migration `panel_merchant` diterapkan remote; test transaksi rollback `supabase/tests/panel_merchant.test.sql` lulus (`PANEL_TEST_OK`) mencakup quota, isolasi tenant, dashboard paid-only, nonaktif/`AKUN_NONAKTIF`, akses karyawan ditolak; uji API live remote via Node: register/check-role/dashboard/settings/employees GET/POST/PUT, kuota 409 `QUOTA-01`, akses karyawan 403 `LOGIN-03`, nonaktifkan memutus sesi, data uji sudah dibersihkan.
- Bukti SQL landing 20 Des 2026: RPC `landing_lead_create/get/update/delete` lulus sebagai role `anon` (normalisasi email, update, delete, kunci akses salah ditolak, validasi `invalid_email`/`invalid_message`); `landing_leads` RLS aktif, 0 grant tabel untuk anon/authenticated, akses REST langsung anon 401, sisa baris uji 0. Migration 07 memperbaiki `landing_lead_update` yang sempat mengembalikan objek null saat kunci salah.
- Bukti SQL Absensi 21 Des 2026 (transaksi rollback remote lewat Supabase MCP): `supabase/tests/absensi.test.sql` lulus (`ABSENSI_REMOTE_TEST_LULUS`) untuk RLS/privilege, isolasi tenant, supervisor vs karyawan, check-in/out sekali per jadwal, duplikat ditolak, check-out butuh check-in, multi-shift sehari, batal idempoten, histori versi tidak tertimpa, rekap cocok data mentah, dan `panel_dashboard`; fixture 3 karyawan memakai `tenant_admin_meta.plan='Pro'` (Gratis kini dibatasi 3 pengguna); sisa data uji 0.
- Regresi SQL Panel 21 Des 2026 setelah migration Absensi: `attendance_available=true` dan `kehadiran_hari_ini` terisi dari jadwal/check-in (`PANEL_REGRESI_LULUS`); assertion `assert_attendance_available` di `supabase/tests/panel_merchant.test.sql` sudah diperbarui ke `true`.

## Bukti segar (26 Des 2026)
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

## Lingkungan, git, dan blocker
- Workspace `/public/nuvora-kit` adalah repository git; remote `origin` = `https://github.com/Bxxcv/Nuvora.git`; `main` sudah di-push ke `aa9537f` dan lokal sinkron. Sandbox tidak punya `gh`, SSH key, atau kredensial push non-interaktif; push berikutnya perlu user atau kredensial writable. Jangan force push; jangan ubah PR #2/branch F2.
- Branch kerja landing: `feat/landing`; sandbox tidak punya kredensial push non-interaktif selain token GitHub di `.env.local`.
- Env landing yang perlu diisi di hosting: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (server; tanpa service-role). Env admin yang belum terverifikasi: `SUPABASE_SERVICE_ROLE_KEY`, `WEB_APP_URL`, Redirect URL Supabase, rewrite SPA `/reset-password`, pengiriman email nyata.
- Sandbox tidak menyediakan Docker/`psql`/CLI Supabase; migration dan test SQL dijalankan remote lewat Supabase MCP dalam transaksi rollback. Token Vercel (`TOKEN_VERCEL`) tersedia di `.env.local`; deploy production dilakukan lewat Vercel API.
- Alur pengiriman email admin (undangan operator/reset akses) membutuhkan `SUPABASE_SERVICE_ROLE_KEY` dan SMTP Supabase aktif.

## PENDING_OWNER_DECISION
- Metode HPP/laba sederhana, mekanisme tagihan Pro (IAP/RevenueCat vs QRIS/invoice), dan SLA support belum diputuskan.
- Arsitektur akses: landing memakai `/api/v2/landing/leads` (serverless + RPC anon, tanpa service-role); web memakai Supabase JS + RPC ber-RLS; admin memakai `/api/admin`. Keputusan menyeluruh soal lapisan `/api/v2/*` masih terbuka.
- Filter tanggal di `Transaksi.tsx` belum diputuskan/diterapkan.
- Toleransi terlambat/check-in Absensi: saat ini telat dihitung bila check-in setelah jam mulai (grace 0 menit) dan belum ada batas jendela check-in; menunggu keputusan pemilik.
- Backup harian eksternal, payment gateway otomatis, dan skema komisi belum diaktifkan.

## Langkah berikut
1. Verifikasi lanjutan paket: jalankan test SQL lokal di Postgres/Docker, E2E browser Free/Pro (watermark, gate, upload/hapus logo), lalu deploy. Lanjut POS: PIN kasir/perangkat (P1) dan shift kas (P2), lalu H4 Absensi.
2. Putuskan item `PENDING_OWNER_DECISION`: metode HPP/laba, tagihan Pro + SLA, arsitektur akses `/api/v2/*`, dan toleransi terlambat/check-in Absensi.
3. Deploy branch `feat/landing` sebagai project landing terpisah dengan env server `SUPABASE_URL` + `SUPABASE_ANON_KEY` setelah review/push; verifikasi E2E landing + target <3 detik 4G.
4. Lengkapi bukti: E2E Absensi terhadap backend nyata dan build native Android/iOS/perangkat, E2E Panel/landing, verifikasi chat (Realtime typing, lampiran, scroll) serta alur auth/email, CI, dan deploy produksi.
