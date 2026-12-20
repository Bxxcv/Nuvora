# Development Environment — Nuvora

> **Pembaruan 20 Des 2026:** workspace `/public/nuvora-kit` kini berisi kode `apps/web` (POS PWA), `apps/admin` (Super Admin), dan `supabase/migrations` (19 file). Sandbox ini **bukan repo git** (tidak ada `.git`, `gh`, atau kredensial push), tidak punya Docker/Playwright, sehingga push ke `main` dan E2E browser tertunda. Status proyek terkini: `STATUS.md`. Catatan lingkungan di bawah adalah arsip audit 15 Des 2026.

Status arsip 15 Des 2026: sandbox local dan VPS InstaBox siap; repo `Bxxcv/Nuvora` sudah tersedia (public), ter-clone
di VPS, dan berisi aturan + docs. Belum ada kode aplikasi. Diperbarui 15 Des 2026.

## Dua lingkungan
| | Local (Acode) | VPS InstaBox (`dev`) |
|---|---|---|
| OS | Alpine 3.21, aarch64 | Debian 13 trixie, x86_64 |
| Peran | tempat OpenCode/Acode | sandbox dev/build/test |
| git | 2.47.3 | 2.47.3 |
| node | v22.23.5 | v22.23.3 |
| npm | 10.9.1 | 10.9.9 |
| pnpm | tidak ada | 12.15.0 |
| bun | tidak ada | 1.4.4 |
| rustc/cargo | tidak ada | 1.99.0 |
| docker | tidak ada | 29.8.2 |
| gcc/make | tidak ada | 14.2.0 / 4.4.1 |
| python3 | tidak dicek | 3.13.5 |
| curl | 8.14.1 | 8.14.1 |
| ssh | tersedia (OpenSSH) | tersedia; gateway InstaBox |
| jq | 1.8.2 | 1.7 |
| gh | tidak ada | 2.102.0 |
| sqlite3 | tidak ada | 3.46.1 |
| playwright | tidak ada | 1.66.0 (Chromium 1259) |

VPS memenuhi kebutuhan stack PRD: Node/pnpm/Bun (Expo/TypeScript), Rust/Cargo (Tauri 2), Docker,
dan build tools. Playwright + Chromium terverifikasi untuk buka halaman, klik, dan screenshot.
`sqlite3` dipasang untuk inspeksi DB offline POS (Tauri) nanti.

## Kondisi repository
- Workspace ini (`/public/nuvora-kit`) adalah paket kerja, bukan repo aplikasi, dan bukan git repository.
- Repo `Bxxcv/Nuvora` di GitHub **public**, sudah di-clone ke `/data/workspace/nuvora` (branch `main`,
  commit `70b81b3`). Remote: `git@github.com:Bxxcv/Nuvora.git` (SSH, deploy key read-only
  `nuvora-vps-deploy`, fingerprint `SHA256:LPDClM84HszWoW7p2jBMjyo2h0bgPu0Rm99KGoInhuM`).
- Isi repo saat ini hanya `README.md`, `AGENTS.md`, dan `docs/`. Belum ada `package.json`,
  `Cargo.toml`, `apps/`, `supabase/`, `.github/`, dan belum ada branch/PR F2 (#2).
- Proyek lain di VPS: `TokoLink` (`/data/home/TokoLink`, port 5173) dan `qa` (`/data/home/qa`).
  Keduanya bukan Nuvora; jangan diubah.

## Yang sudah disiapkan
- VPS `dev` aktif dan teraudit; Docker berjalan (`hello-world` sukses).
- Akses SSH dari lokal lewat SSH token InstaBox (disimpan di luar repo, tidak ditulis di dokumen).
- `/data/workspace/nuvora` berisi clone repo; SSH GitHub terverifikasi lewat deploy key.
- Tool tes: Playwright 1.66 + Chromium, `sqlite3` 3.46.1.
- Skill `kerja-coding` global terpasang di OpenCode VPS.
- Tool akses di local: `curl`, `ssh`, `jq`, `ca-certificates`.

## Perintah yang dipakai
```
# local
apk add --no-cache curl openssh-client ca-certificates jq

# vps (sudah tersedia, tidak dipasang ulang)
node -v; pnpm -v; bun -v; rustc -V; docker -v; sqlite3 --version

# cek repo dan koneksi SSH
ssh -T git@github.com
git -C /data/workspace/nuvora status -sb
git -C /data/workspace/nuvora ls-files
```

## PENDING_OWNER_DECISION
- Visibilitas repo: tetap public atau dijadikan private (docs memuat metadata infrastruktur).
- Sumber fondasi F2 (branch/PR #2 dan migration) belum ada di repo.
- Frontend yang ada (PRD §8/§15) belum teridentifikasi: TokoLink, arcada, atau baru.
- Supabase: hosted untuk MVP atau stack lokal via Docker untuk test RLS.
- Git identity VPS (nama/email) dan kredensial push setelah token chat di-revoke.
- Lokasi Docker data-root (root disk 16 GiB vs `/data` 20 GiB).
- Ukuran/template mesin bila default 4 vCPU / 8 GiB tidak cukup.
- Rotasi API key InstaBox yang pernah dikirim lewat chat.
- Apakah OpenCode perlu dijalankan langsung di VPS (saat ini hanya skill-nya dipasang).
