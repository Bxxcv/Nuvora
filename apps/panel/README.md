# Nuvora Panel Merchant

Panel Merchant untuk Pemilik usaha: login/daftar, Ringkasan, Karyawan & Izin, Pengaturan/Outlet, paket & kuota. Satu akun dan tenant dengan POS/Absensi Nuvora. Spesifikasi UI ada di `docs/UI-PANEL-MERCHANT.md`.

Status: batch 1 tersambung ke Supabase Nuvora lewat API server `/api/v2/panel/*` (anon key + JWT user, RPC/RLS). Modul Absensi (`apps/absensi`, H1–H3) sudah tersedia sehingga kartu kehadiran memakai data nyata jadwal/check-in (`attendance_available=true`); upgrade paket dilakukan melalui admin Nuvora.

## Menjalankan

```bash
npm install
npm run dev
npm run build
npm run lint
```

Env frontend (Vite): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
Env server untuk `api/v2/panel/[resource].js`: variabel yang sama (`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`) atau `NEXT_PUBLIC_SUPABASE_*`/`SUPABASE_URL` + `SUPABASE_ANON_KEY`. `SUPABASE_SERVICE_ROLE_KEY` opsional dan **hanya di env server** untuk membuat/menghapus akun karyawan lewat Auth Admin; tanpa itu API memakai alur anon `signUp`. Jangan pernah memberi prefix `VITE_` pada service-role key.

## API

- `POST /api/v2/panel/auth?action=register|check-role|request-reset`
- `GET /api/v2/panel/dashboard`
- `GET|POST|PUT /api/v2/panel/employees`
- `GET|PUT /api/v2/panel/settings`

Migration: `supabase/migrations/20261220120000_panel_merchant.sql`; test SQL: `supabase/tests/panel_merchant.test.sql`.
