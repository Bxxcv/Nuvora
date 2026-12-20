# Nuvora (status 20 Des 2026)

POS + absensi untuk pedagang UMKM Indonesia. Sumber kebenaran produk: `docs/PRD.md`. **Status implementasi terkini: `STATUS.md`** dan status per fitur: `docs/FITUR.md`.

## Aplikasi aktif
| Path | Isi |
|---|---|
| `apps/web` | Nuvora POS PWA (React 19 + Vite + TypeScript + Tailwind + Supabase) |
| `apps/admin` | Nuvora Super Admin (React 19 + Vite + TypeScript + serverless API `api/admin.js`) |
| `apps/landing` | Landing publik Nuvora (React 19 + Vite + TypeScript + serverless API `api/v2/landing/leads.js`) |
| `supabase/migrations` | 21 file migration; terbaru `20261220000007_fix_landing_lead_update.sql` |
| `supabase/tests` | `mvp_pwa.test.sql` + runner Docker (belum mencakup semua fitur baru) |

Folder root `src/`, `api/`, `UI UX Dashboard panel/`, dan `Desain landing page/` adalah referensi/legacy; bukan aplikasi yang di-build.

## Menjalankan
```bash
npm --prefix apps/web run dev      # POS
npm --prefix apps/admin run dev    # Super Admin
npm --prefix apps/landing run dev  # Landing
npm --prefix apps/web run build && npm --prefix apps/web run lint
npm --prefix apps/admin run build && npm --prefix apps/admin run lint
npm --prefix apps/landing run build && npm --prefix apps/landing run lint
bash supabase/tests/run.sh         # butuh Docker; belum tersedia di sandbox ini
```
Env disalin dari `.env.example` di masing-masing app; isi rahasia hanya di env server. Landing butuh env server `SUPABASE_URL` dan `SUPABASE_ANON_KEY` (tanpa service-role).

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
