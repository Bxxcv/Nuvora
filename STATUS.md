# STATUS — Nuvora (20 Des 2026)

Sumber status terkini. Spesifikasi produk tetap di `docs/PRD.md`; rincian fitur dan status per ID ada di `docs/FITUR.md`.

## Ringkasan
- Aplikasi aktif: `apps/web` (Nuvora POS PWA) dan `apps/admin` (Nuvora Super Admin), backend Supabase hosted.
- Stack aktif: React 19 + Vite + TypeScript + Tailwind CSS 4 + Supabase JS. Admin memakai serverless API `apps/admin/api/admin.js` (`/api/admin`) dengan service-role key hanya di env server.
- Folder root `src/`, `api/`, dan `UI UX Dashboard panel/` adalah referensi/legacy; build aktif hanya dari `apps/web` dan `apps/admin`.
- Belum ada aplikasi terpisah untuk absensi, landing Nuvora, landing toko, desktop Tauri, atau mobile Expo. Belum ada CI.

## Status fitur per 20 Des 2026
Status lengkap per ID: `docs/FITUR.md`. Ringkasnya:
- **POS web (`apps/web`)**: ADA — login/daftar/logout/reset password, onboarding tenant, role Pemilik/Karyawan, Ringkasan, Kasir, Transaksi, Produk, Stok, Pelanggan, Laporan, Pengaturan, Chat Layanan, PWA app shell.
- **Pembayaran & diskon**: ADA — Tunai dan QRIS manual; QRIS pending (`menunggu`) tidak memotong stok, verifikasi kasir memotong stok sekali; diskon persen per produk dihitung per unit; PPN dari Pengaturan; struk kondisional (tanpa QRIS/tunai yang tidak relevan).
- **Paket**: ADA — gating laporan dan ekspor CSV hanya Pro; fitur QRIS dapat dinonaktifkan flag `FITUR_QRIS_NONAKTIF`; trigger batas pengguna paket Gratis (2 pengguna) diuji.
- **Akses & guard**: ADA — `app_access_context()` + `tenant_access_reason()` untuk suspend/ban/sesi diputus/tenant suspend/expired/maintenance; error web memakai komponen tiga bagian dan kode (`LOGIN-01..03`, `SYNC-01..04`, `SYS-00`).
- **Chat Layanan user**: ADA — pesan teks + lampiran (gambar/PDF, maks. 5 MB, 3 file), body boleh kosong jika ada lampiran, layout anti-penumpukan, bubble mengetik via Supabase Realtime Broadcast.
- **Super Admin (`apps/admin`)**: ADA sebagian — login khusus admin, precheck login, lockout, logout, paksa logout sesi lain, dashboard, usaha/detail usaha, pengguna, langganan/tagihan, PPN, komisi (terkunci sampai angka disetujui), audit log, kesehatan sistem, feature flag/pengumuman, admin/operator, notifikasi, laporan, pengaturan, Chat Layanan inbox + balasan + lampiran + bubble mengetik.
- **Belum ada di POS**: PIN kasir/perangkat, shift kas, offline queue transaksi, resep bahan baku/HPP, konfirmasi stok kurang, meal karyawan, batal/refund berjenjang, thermal printer nyata, laporan kas/stok/kehadiran. Absensi belum ada sama sekali.
- **Belum ada di admin**: 2FA/TOTP aktif (setting `require_2fa_for_admins=false`), alasan wajib untuk lihat data tenant, backup eksternal nyata, integrasi payment gateway otomatis, email/WhatsApp transaksional terverifikasi.

## Database & migration
- 19 file migration ada di `supabase/migrations/`. Riwayat migration remote mencatat 18 versi, terbaru `20261220054839` (`support_admin_attachments`); `20261217000001_mvp_pwa.sql` tidak muncul di riwayat migration remote.
- Migration 20 Des 2026 yang diterapkan remote: `20261220000001_discount_qris_receipt_plan`, `20261220000002_fix_verify_qris_variable`, `20261220000003_discount_per_unit_consistency`, `20261220000004_support_chat_inbox_uploads`, `20261220000005_support_admin_attachments`.
- Bukti SQL terakhir (20 Des 2026, rollback): balasan admin attachment-only berhasil (message id 17 sementara), `path_valid=true`, `path_traversal=false`, `PESAN_KOSONG`, `LAMPIRAN_TERLALU_BANYAK`, `LAMPIRAN_TIDAK_VALID`, policy `support_attachments_admin_insert/delete/select` ada, trigger batas pengguna Gratis menghasilkan `BATAS_PENGGUNA_TERCAPAI`.

## Bukti segar (20 Des 2026)
- `npm --prefix apps/web run build` — exit 0; PWA `generateSW`, precache 22 entry (1141.03 KiB).
- `npm --prefix apps/web run lint` — exit 0.
- `npm --prefix apps/admin run build` — exit 0 (ada peringatan ukuran chunk > 500 kB).
- `npm --prefix apps/admin run lint` — exit 0.
- `node --check apps/admin/api/admin.js` — exit 0.
- Belum diverifikasi: E2E browser untuk Realtime typing, upload/signed URL, scroll chat panjang, login/reset/undangan/email; build CI; deploy produksi.

## Lingkungan, git, dan blocker
- Workspace `/public/nuvora-kit` **bukan repository git** (tidak ada `.git`). Remote yang disebut dokumen: `git@github.com:Bxxcv/Nuvora.git`; tidak ada `gh`, private key SSH, atau kredensial push di sandbox ini.
- Push ke `main` atas permintaan pemilik **tertunda** sampai tersedia checkout repo/credentials writable. Jangan force push; jangan ubah PR #2/branch F2.
- Env yang belum terverifikasi di server: `SUPABASE_SERVICE_ROLE_KEY`, `WEB_APP_URL`, Redirect URL Supabase, rewrite SPA `/reset-password`, pengiriman email nyata.
- Alur pengiriman email admin (undangan operator/reset akses) membutuhkan `SUPABASE_SERVICE_ROLE_KEY` dan SMTP Supabase aktif.

## PENDING_OWNER_DECISION
- Harga Pro: DB `platform_settings.pro_plan_price=149000`, PRD `399.000/tahun`; belum diubah.
- Arsitektur akses: AGENTS menyebut semua akses lewat `/api/v2/*`; implementasi aktif web memakai Supabase JS + RPC ber-RLS dan admin memakai `/api/admin`. Perlu keputusan apakah dipertahankan atau dibangun lapisan `/api/v2/*`.
- Filter tanggal di `Transaksi.tsx` belum diputuskan/diterapkan.
- Backup harian eksternal, payment gateway otomatis, dan skema komisi belum diaktifkan.

## Langkah berikut
1. Verifikasi E2E browser untuk chat (Realtime typing, lampiran user/admin, scroll) dan alur auth/email di lingkungan dengan env lengkap.
2. Putuskan dua item `PENDING_OWNER_DECISION` di atas (harga Pro dan arsitektur akses).
3. Siapkan checkout git writable untuk commit dan push ke `main`; buat branch kerja bila mengikuti aturan `AGENTS.md`.
4. Lanjutkan fitur MVP yang belum ada: shift kas, PIN kasir, absensi, landing, dan laporan kas/stok/kehadiran.
