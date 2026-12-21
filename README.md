# Nuvora (status 21 Des 2026)

POS + absensi untuk pedagang UMKM Indonesia. Sumber kebenaran produk: `docs/PRD.md`. **Status implementasi terkini: `STATUS.md`** dan status per fitur: `docs/FITUR.md`.

## Aplikasi aktif
| Path | Isi |
|---|---|
| `apps/web` | Nuvora POS PWA (React 19 + Vite + TypeScript + Tailwind + Supabase) |
| `apps/admin` | Nuvora Super Admin (React 19 + Vite + TypeScript + serverless API `api/admin.js`) |
| `apps/landing` | Landing publik Nuvora (React 19 + Vite + TypeScript + serverless API `api/v2/landing/leads.js`) |
| `apps/panel` | Nuvora Panel Merchant (React 19 + Vite + TypeScript + serverless API `api/v2/panel/[resource].js`) |
| `apps/absensi` | Nuvora Absensi (Expo/React Native + TypeScript + serverless API `api/v2/absensi/[resource].js`) |
| `supabase/migrations` | 23 file migration; terbaru `20261221000000_absensi.sql` |
| `supabase/tests` | `mvp_pwa.test.sql`, `panel_merchant.test.sql`, `absensi.test.sql` + runner Docker (belum mencakup semua fitur baru) |

Folder root `src/`, `api/`, `UI UX Dashboard panel/`, dan `Desain landing page/` adalah referensi/legacy; bukan aplikasi yang di-build.

## Deployment (Vercel)
| Aplikasi | URL |
|---|---|
| Landing | https://nuvora-gray.vercel.app |
| POS | https://nuvora-pos.vercel.app |
| Panel Merchant | https://nuvora-panel.vercel.app |
| Absensi | https://nuvora-absensi.vercel.app |

Super Admin bersifat internal dan tidak dicantumkan di sini. Kredensial akun tidak disimpan di repo. Screenshot tersedia di `reports/artifacts/`:

| POS | Panel Merchant |
|---|---|
| ![POS](reports/artifacts/deploy-pos.png) | ![Panel](reports/artifacts/deploy-panel.png) |

## Menjalankan
```bash
npm --prefix apps/web run dev      # POS
npm --prefix apps/admin run dev    # Super Admin
npm --prefix apps/landing run dev  # Landing
npm --prefix apps/panel run dev    # Panel Merchant
npm --prefix apps/absensi run web  # Absensi (Expo web)
npm --prefix apps/web run build && npm --prefix apps/web run lint
npm --prefix apps/admin run build && npm --prefix apps/admin run lint
npm --prefix apps/landing run build && npm --prefix apps/landing run lint
npm --prefix apps/panel run build && npm --prefix apps/panel run lint
npm --prefix apps/absensi run typecheck && npm --prefix apps/absensi run build:web
bash supabase/tests/run.sh         # butuh Docker; belum tersedia di sandbox ini
```
Env disalin dari `.env.example` di masing-masing app; isi rahasia hanya di env server. Landing butuh env server `SUPABASE_URL` dan `SUPABASE_ANON_KEY` (tanpa service-role). Panel Merchant memakai `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`; `SUPABASE_SERVICE_ROLE_KEY` opsional hanya di env server untuk Auth Admin karyawan. Absensi memakai `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, dan `EXPO_PUBLIC_ABSENSI_API_URL` (boleh kosong bila API satu domain).

## Dokumen
| File | Untuk apa |
|---|---|
| `AGENTS.md` | Aturan wajib agent |
| `STATUS.md` | Status terkini, bukti, blocker, keputusan tertunda |
| `docs/PRD.md` | Produk, role, keputusan final, milestone (spesifikasi) |
| `docs/FITUR.md` | Daftar fitur per modul + status implementasi |
| `docs/FITUR-MVP.md` | Rincian fitur MVP yang sudah berjalan di POS |
| `Daftar fitur admin.md` | Scope + status modul Super Admin |
| `laporan.md` | Arsip laporan M0 17 Des 2026 (historis) |
| `docs/DEVELOPMENT-ENVIRONMENT.md`, `docs/SERVER-AUDIT.md`, `docs/OPENCODE-SETUP.md` | Catatan lingkungan |
| `docs/plans/`, `docs/prompts/` | Rencana dan prompt historis |
| `skills/nuvora/SKILL.md` | Skill Nuvora |

## Urutan proyek
Login/error/role, POS, absensi + panel, landing Nuvora, super admin, landing toko (Fase 2). Status aktual tiap bagian ada di `STATUS.md`.
