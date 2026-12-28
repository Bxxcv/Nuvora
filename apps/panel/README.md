# Nuvora Panel Merchant

Panel Merchant untuk Pemilik usaha. Implementasi aktif ada di source `apps/panel`; `docs/UI-PANEL-MERCHANT.md` adalah catatan desain bertanggal, bukan kontrak perilaku terkini.

Panel memakai API server `/api/v2/panel/*` (anon key + JWT user, RPC/RLS). Periksa route dan komponen aktual sebelum mengasumsikan fitur/status; kuota Free yang tertulis di UI/API masih berbeda dari migration lokal terbaru (lihat `STATUS.md`).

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
