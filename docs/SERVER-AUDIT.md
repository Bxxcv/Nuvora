# Server Audit — InstaBox

Status: mesin aktif, teraudit, dan siap kerja. Diperbarui 15 Des 2026.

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
| State | running (sebelumnya suspended; di-resume sesi ini) |
| Auto-suspend | 1800 detik idle (sesuai PRD: sandbox berhenti saat idle) |
| Max run | 480 menit |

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
| OpenCode | 1.19.5 |

Tidak ada: `wget`, `sqlite3`. Tidak dipasang karena belum ada kebutuhan terbukti.

## Port dan proses
- `22` SSH (internal, tidak terbuka ke internet).
- `5173` node/vite — dev server proyek TokoLink yang sudah ada.
- `5901` Xvnc (localhost) untuk desktop dashboard.

## Isi mesin (tidak disentuh)
- `/data/home/TokoLink` — proyek Vite existing, git remote `Bxxcv/TokoLink`.
- `/data/home/qa` — test Playwright.
- `/data/workspace/nuvora` — dibuat sesi ini sebagai work dir Nuvora (masih kosong).
- Repo Nuvora belum ada di mesin; `Bxxcv/Nuvora` di GitHub = HTTP 404 (privat atau belum dibuat).

## Konfigurasi yang diterapkan
- Skill `kerja-coding` dipasang global untuk OpenCode di mesin: `/data/home/.config/opencode/skills/kerja-coding/`.
- Verifikasi `opencode debug skill` di mesin menampilkan `kerja-coding`.

## Batasan yang dipatuhi
- Tidak mengubah firewall, port SSH, sudoers, service, atau data existing.
- Tidak memasang Nginx/PostgreSQL/Supabase/Docker service/SSL/DNS.
- Tidak menyimpan secret di repo, dokumen, atau log.
- Kredensial API hanya di `/public/.config/instabox/api.env` (chmod 600, di luar repo).
