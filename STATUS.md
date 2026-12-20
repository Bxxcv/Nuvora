# STATUS — Nuvora (20 Des 2026)

Sumber status terkini. Spesifikasi produk tetap di `docs/PRD.md`; rincian fitur dan status per ID ada di `docs/FITUR.md`.

## Ringkasan
- Aplikasi aktif: `apps/web` (Nuvora POS PWA), `apps/admin` (Nuvora Super Admin), dan `apps/landing` (landing publik Nuvora), backend Supabase hosted.
- Stack aktif: React 19 + Vite + TypeScript + Tailwind CSS 4 + Supabase JS. Admin memakai serverless API `apps/admin/api/admin.js` (`/api/admin`) dengan service-role key hanya di env server. Landing memakai `apps/landing/api/v2/landing/leads.js` (`/api/v2/landing/leads`) dengan anon key server + RPC ber-RLS (tanpa service-role).
- Folder root `src/`, `api/`, `UI UX Dashboard panel/`, dan `Desain landing page/` adalah referensi/legacy; build aktif hanya dari `apps/web`, `apps/admin`, dan `apps/landing`.
- Belum ada aplikasi terpisah untuk absensi, landing toko, desktop Tauri, atau mobile Expo. Belum ada CI.

## Status fitur per 20 Des 2026
Status lengkap per ID: `docs/FITUR.md`. Ringkasnya:
- **POS web (`apps/web`)**: ADA — login/daftar/logout/reset password, onboarding tenant, role Pemilik/Karyawan, Ringkasan, Kasir, Transaksi, Produk, Stok, Pelanggan, Laporan, Pengaturan, Chat Layanan, PWA app shell.
- **Pembayaran & diskon**: ADA — Tunai dan QRIS manual; QRIS pending (`menunggu`) tidak memotong stok, verifikasi kasir memotong stok sekali; diskon persen per produk dihitung per unit; PPN dari Pengaturan; struk kondisional (tanpa QRIS/tunai yang tidak relevan).
- **Paket**: ADA — gating laporan dan ekspor CSV hanya Pro; fitur QRIS dapat dinonaktifkan flag `FITUR_QRIS_NONAKTIF`; trigger batas pengguna paket Gratis (2 pengguna) diuji.
- **Akses & guard**: ADA — `app_access_context()` + `tenant_access_reason()` untuk suspend/ban/sesi diputus/tenant suspend/expired/maintenance; error web memakai komponen tiga bagian dan kode (`LOGIN-01..03`, `SYNC-01..04`, `SYS-00`).
- **Chat Layanan user**: ADA — pesan teks + lampiran (gambar/PDF, maks. 5 MB, 3 file), body boleh kosong jika ada lampiran, layout anti-penumpukan, bubble mengetik via Supabase Realtime Broadcast.
- **Landing (`apps/landing`)**: ADA (sebagian) — di-port dari `Desain landing page/` tanpa script Arena; konten statis di `src/content.ts`; paket Gratis + Pro Rp399.000/tahun tanpa toggle bulanan/trial; demo POS/absensi/owner interaktif dengan data ilustrasi + transaksi localStorage; bagian unduh menjelaskan pemasangan PWA; formulir minat/pertanyaan memakai API `/api/v2/landing/leads` + tabel `landing_leads` (akses via kunci unik, ubah/hapus). Belum diuji E2E browser atau <3 detik di 4G; aplikasi desktop/toko aplikasi belum tersedia.
- **Super Admin (`apps/admin`)**: ADA sebagian — login khusus admin, precheck login, lockout, logout, paksa logout sesi lain, dashboard, usaha/detail usaha, pengguna, langganan/tagihan, PPN, komisi (terkunci sampai angka disetujui), audit log, kesehatan sistem, feature flag/pengumuman, admin/operator, notifikasi, laporan, pengaturan, Chat Layanan inbox + balasan + lampiran + bubble mengetik.
- **Belum ada di POS**: PIN kasir/perangkat, shift kas, offline queue transaksi, resep bahan baku/HPP, konfirmasi stok kurang, meal karyawan, batal/refund berjenjang, thermal printer nyata, laporan kas/stok/kehadiran. Absensi belum ada sama sekali.
- **Belum ada di admin**: 2FA/TOTP aktif (setting `require_2fa_for_admins=false`), alasan wajib untuk lihat data tenant, backup eksternal nyata, integrasi payment gateway otomatis, email/WhatsApp transaksional terverifikasi.

## Database & migration
- 21 file migration ada di `supabase/migrations/`. Riwayat migration remote mencatat 20 versi, terbaru `20261220072926` (`fix_landing_lead_update`); `20261217000001_mvp_pwa.sql` tidak muncul di riwayat migration remote.
- Migration 20 Des 2026 yang diterapkan remote: `20261220000001_discount_qris_receipt_plan`, `20261220000002_fix_verify_qris_variable`, `20261220000003_discount_per_unit_consistency`, `20261220000004_support_chat_inbox_uploads`, `20261220000005_support_admin_attachments`, `20261220000006_landing_leads`, `20261220000007_fix_landing_lead_update`.
- Bukti SQL 20 Des 2026 (rollback): balasan admin attachment-only berhasil (message id 17 sementara), `path_valid=true`, `path_traversal=false`, `PESAN_KOSONG`, `LAMPIRAN_TERLALU_BANYAK`, `LAMPIRAN_TIDAK_VALID`, policy `support_attachments_admin_insert/delete/select` ada, trigger batas pengguna Gratis menghasilkan `BATAS_PENGGUNA_TERCAPAI`.
- Bukti SQL landing 20 Des 2026: RPC `landing_lead_create/get/update/delete` lulus sebagai role `anon` (normalisasi email, update, delete, kunci akses salah ditolak, validasi `invalid_email`/`invalid_message`); `landing_leads` RLS aktif, 0 grant tabel untuk anon/authenticated, akses REST langsung anon 401, sisa baris uji 0. Migration 07 memperbaiki `landing_lead_update` yang sempat mengembalikan objek null saat kunci salah.

## Bukti segar (20 Des 2026)
- `npm --prefix apps/web run build` — exit 0; PWA `generateSW`, precache 22 entry (1141.03 KiB).
- `npm --prefix apps/web run lint` — exit 0.
- `npm --prefix apps/admin run build` — exit 0 (ada peringatan ukuran chunk > 500 kB).
- `npm --prefix apps/admin run lint` — exit 0.
- `node --check apps/admin/api/admin.js` — exit 0.
- `npm --prefix apps/landing run build` — exit 0; `dist` 546.5K (JS 416.23 kB / gzip 131.62 kB, CSS 82.32 kB / gzip 18.15 kB).
- `npm --prefix apps/landing run lint` — exit 0.
- `node --check apps/landing/api/v2/landing/leads.js` — exit 0.
- Uji API landing via Node terhadap Supabase remote (20 Des 2026): 11 PASS — POST/GET/PUT/DELETE, kunci akses salah 404, validasi email/pesan 400, metode salah 405; baris uji terhapus.
- Belum diverifikasi: E2E browser landing (demo, modal lead, responsif) dan target <3 detik di 4G; E2E browser Realtime typing, upload/signed URL, scroll chat panjang, login/reset/undangan/email; build CI; deploy produksi.

## Lingkungan, git, dan blocker
- Workspace `/public/nuvora-kit` adalah repository git; remote `origin` = `https://github.com/Bxxcv/Nuvora.git`; `main` sudah di-push ke `aa9537f` dan lokal sinkron. Sandbox tidak punya `gh`, SSH key, atau kredensial push non-interaktif; push berikutnya perlu user atau kredensial writable. Jangan force push; jangan ubah PR #2/branch F2.
- Branch kerja landing: `feat/landing`; sandbox tidak punya kredensial push non-interaktif selain token GitHub di `.env.local`.
- Env landing yang perlu diisi di hosting: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (server; tanpa service-role). Env admin yang belum terverifikasi: `SUPABASE_SERVICE_ROLE_KEY`, `WEB_APP_URL`, Redirect URL Supabase, rewrite SPA `/reset-password`, pengiriman email nyata.
- Alur pengiriman email admin (undangan operator/reset akses) membutuhkan `SUPABASE_SERVICE_ROLE_KEY` dan SMTP Supabase aktif.

## PENDING_OWNER_DECISION
- Harga Pro: landing memakai angka PRD **Rp399.000/tahun** (disetujui pemilik untuk landing); DB `platform_settings.pro_plan_price=149000` belum diubah dan masih perlu keputusan sebelum dipakai penagihan.
- Arsitektur akses: landing memakai `/api/v2/landing/leads` (serverless + RPC anon, tanpa service-role); web memakai Supabase JS + RPC ber-RLS; admin memakai `/api/admin`. Keputusan menyeluruh soal lapisan `/api/v2/*` masih terbuka.
- Filter tanggal di `Transaksi.tsx` belum diputuskan/diterapkan.
- Backup harian eksternal, payment gateway otomatis, dan skema komisi belum diaktifkan.

## Langkah berikut
1. Deploy branch `feat/landing` sebagai project landing terpisah dengan env server `SUPABASE_URL` + `SUPABASE_ANON_KEY` setelah review/push.
2. Verifikasi E2E browser landing (demo, modal lead, responsif) dan ukur target <3 detik di 4G; verifikasi chat (Realtime typing, lampiran, scroll) serta alur auth/email.
3. Putuskan item `PENDING_OWNER_DECISION`: harga Pro di DB (149000 vs 399.000) dan arsitektur akses `/api/v2/*`.
4. Lanjutkan fitur MVP yang belum ada: shift kas, PIN kasir, absensi, laporan kas/stok/kehadiran, serta aplikasi desktop/toko aplikasi.
