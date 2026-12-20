# Server Audit — InstaBox

> **Status dokumen (20 Des 2026):** arsip audit VPS 15 Des 2026; tidak diaudit ulang dalam sesi implementasi 20 Des 2026. Status proyek dan blocker terkini ada di `STATUS.md`.

Status arsip: mesin aktif, teraudit, dan siap kerja. Diperbarui 15 Des 2026.

## Mesin
| Item | Nilai |
|---|---|
| Machine ID | `m_agrhku36iivpn3efs3mpw47mma` |
| Nama | `dev` |
| Template | `agent-browser@2026-12-01.t3553e6c6` |
| Tier | free (personal workspace) |
| Ukuran | 4 vCPU, 8192 MiB RAM, 4 GiB swap, 16 GiB root, 20 GiB `/data` |
| OS | Debian GNU/Linux 13 (trixie), x86_64 |
| Hostname | `instabox-dev` |
| State | running |
| Auto-suspend | 1800 detik idle (sesuai PRD: sandbox berhenti saat idle) |
| Max run | 120 menit (dibaca dari API 15 Des 2026; catatan lama menulis 480) |

Lifecycle dikelola lewat REST API `https://api.instabox.sh` (auth `X-API-Key`). Resume = operasi async + `Idempotency-Key`.

## Tool terpasang di mesin
| Tool | Versi |
|---|---|
| git | 2.47.3 |
| curl | 8.14.1 |
| node | v22.23.3 |
| npm | 10.9.9 |
| pnpm | 12.15.0 |
| bun | 1.4.4 |
| rustc / cargo | 1.99.0 |
| docker | 29.8.2 |
| make | 4.4.1 |
| gcc | 14.2.0 |
| python3 | 3.13.5 |
| gh (GitHub CLI) | 2.102.0 |
| jq | 1.7 |
| sqlite3 | 3.46.1 |
| Playwright | 1.66.0 (Chromium 1259) |
| OpenCode | 1.19.5 |

Tidak ada: `wget`, `psql`. Tidak dipasang karena belum ada kebutuhan terbukti.

## Port dan proses
- `22` SSH (internal, tidak terbuka ke internet).
- `5173` node/vite — dev server proyek TokoLink yang sudah ada.
- `5901` Xvnc (localhost) untuk desktop dashboard.

## Isi mesin (tidak disentuh)
- `/data/home/TokoLink` — proyek Vite existing, git remote `Bxxcv/TokoLink`.
- `/data/home/qa` — test Playwright.
- `/data/workspace/nuvora` — clone `Bxxcv/Nuvora` (public, branch `main`, commit `70b81b3`).
  Isi: `README.md`, `AGENTS.md`, `docs/`; belum ada kode aplikasi, migration, atau CI.
- Repo `Bxxcv/Nuvora` di GitHub sekarang tersedia (public); branch/PR F2 (#2) tidak terlihat di repo.

## Konfigurasi yang diterapkan
- Skill `kerja-coding` dipasang global untuk OpenCode di mesin: `/data/home/.config/opencode/skills/kerja-coding/`.
- Deploy key GitHub read-only `nuvora-vps-deploy` terdaftar di repo; remote SSH aktif
  (`git@github.com:Bxxcv/Nuvora.git`), diverifikasi dengan `ssh -T git@github.com`.
- Verifikasi `opencode debug skill` di mesin menampilkan `kerja-coding`.

## Batasan yang dipatuhi
- Tidak mengubah firewall, port SSH, sudoers, service, atau data existing.
- Tidak memasang Nginx/PostgreSQL/Supabase/Docker service/SSL/DNS.
- Tidak menyimpan secret di repo, dokumen, atau log.
- Kredensial API hanya di `/public/.config/instabox/api.env` (chmod 600, di luar repo);
  token SSH akses di `/public/.config/instabox/ssh.env` (chmod 600, di luar repo).

## Catatan risiko
- Docker data-root berada di `/var/lib/docker` (root disk 16 GiB, sisa ~9.9 GiB). Image Supabase
  dapat memenuhi root disk; opsi pindah ke `/data/docker` menunggu keputusan pemilik.
- Repo public memuat metadata infrastruktur (machine ID, port internal, path). Bila tidak diinginkan,
  repo dijadikan private atau dokumen disanitasi.
- Token SSH InstaBox berlaku 7 hari; token GitHub yang pernah ditempel di chat harus di-revoke.
