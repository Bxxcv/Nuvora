# Development Environment — Nuvora

Status: sandbox local dan VPS InstaBox siap; repo aplikasi Nuvora belum tersedia.

## Dua lingkungan
| | Local (Acode) | VPS InstaBox (`dev`) |
|---|---|---|
| OS | Alpine 3.21, aarch64 | Debian 13 trixie, x86_64 |
| Peran | tempat OpenCode/Acode | sandbox dev/build |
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
| ssh | OpenSSH 9.9p2 | tersedia (internal) |
| jq | 1.8.2 | tidak dicek |
| gh | tidak ada | 2.102.0 |

VPS sudah memenuhi kebutuhan stack PRD: Node/pnpm/Bun (Expo/TypeScript), Rust/Cargo (Tauri 2), Docker, build tools. Tidak ada yang perlu dipasang ulang.

## Kondisi repository
- Workspace ini (`/public/nuvora-kit`) adalah paket kerja, bukan repo aplikasi.
- Bukan git repository; tanpa `package.json`/lockfile/`Cargo.toml`.
- Repo `Bxxcv/Nuvora` di GitHub = HTTP 404 (privat atau belum dibuat); tidak bisa di-clone tanpa akses.
- Proyek yang ada di VPS: `TokoLink` (`/data/home/TokoLink`), bukan Nuvora.

## Yang sudah disiapkan
- VPS `dev` aktif (resume) dan teraudit.
- `/data/workspace/nuvora` dibuat sebagai work dir.
- Skill `kerja-coding` global terpasang di OpenCode VPS.
- Tool akses di local: `curl`, `ssh`, `jq`, `ca-certificates`.

## Perintah yang dipakai
```
# local
apk add --no-cache curl openssh-client ca-certificates jq

# vps (sudah tersedia, tidak dipasang ulang)
node -v; pnpm -v; bun -v; rustc -V; docker -v
```

## PENDING_OWNER_DECISION
- Sumber repo Nuvora: buat repo `Bxxcv/Nuvora` lalu clone ke `/data/workspace/nuvora`, atau beri akses baca.
- Ukuran/template mesin bila default 4 vCPU / 8 GiB tidak cukup.
- Rotasi API key InstaBox yang pernah dikirim lewat chat.
- Apakah OpenCode perlu dijalankan langsung di VPS (saat ini hanya skill-nya dipasang).
