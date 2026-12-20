# OpenCode Setup — Nuvora

> **Status dokumen (20 Des 2026):** arsip audit 15 Des 2026; konfigurasi OpenCode tidak diubah dalam sesi implementasi. Status proyek terkini ada di `STATUS.md`.

Status arsip: sebagian terpasang dan terverifikasi. Tanggal audit: 15 Des 2026.

## Versi dan lokasi
- OpenCode: 1.19.6 (`opencode --version`), binary `/usr/local/bin/opencode`.
- OS sandbox: Alpine Linux v3.21.10, aarch64 (Acode/OpenCode), bukan VPS.
- Home: `/public` (jadi global config = `/public/.config/opencode`, bukan `/root/...`).
- Global config: `/public/.config/opencode/opencode.jsonc` — hanya berisi `$schema`.
- Project config: tidak ada `opencode.json` di repo.
- Model/provider: tidak ada `model`/`provider` eksplisit di config. Default dipegang runtime OpenCode; tidak diubah pada sesi ini.
- `opencode debug config`: `agent {}`, `plugin []`, `command {}`, tanpa provider override.

## Skills
Mekanisme resmi OpenCode 1.19.6:
- Global: `~/.config/opencode/skill(s)/<name>/SKILL.md`
- Project: `.opencode/skill(s)/<name>/SKILL.md`
- Eksternal otomatis: `~/.claude/skills/<name>/SKILL.md`, `~/.agents/skills/<name>/SKILL.md`

### nuvora — TERPASANG
- Lokasi: `/public/nuvora-kit/.opencode/skills/nuvora/SKILL.md`
- Sumber: `skills/nuvora/SKILL.md` (isi identik, diverifikasi `diff` = kosong).
- Frontmatter: `name: nuvora` (sesuai nama direktori), `description` ada.
- Referensi `docs/PRD.md` dan `docs/FITUR.md` tersedia di root repo.
- Verifikasi: `opencode debug skill` menampilkan `nuvora` di lokasi tersebut.
- `.claude/skills/nuvora/SKILL.md` tidak ada, jadi tidak ada duplikasi.

### kerja-coding — TERPASANG (global)
- Lokasi: `/public/.config/opencode/skills/kerja-coding/`
- Isi: `SKILL.md` + `references/{eskalasi,prompt-agent,debugging,keamanan,git-pr,tulisan}.md`.
- Sumber: folder upload `427239/kerja-coding/`. Isi dipertahankan utuh (`diff -r` = kosong), tanpa diringkas.
- Frontmatter: `name: kerja-coding` (sesuai nama direktori), `description` ada.
- Verifikasi: `opencode debug skill` menampilkan `kerja-coding`.
- Folder upload sementara `427239/` sudah dihapus setelah salinan global diverifikasi identik; repo jadi bersih.

## AGENTS.md
- Sudah ada di root repo: `/public/nuvora-kit/AGENTS.md`.
- Tidak ditimpa, tidak diubah.
- Dibaca otomatis oleh OpenCode sebagai instruksi proyek.

## Catatan restart
Config/skill dibaca saat start. Perlu keluar dan masuk ulang OpenCode agar perubahan skill aktif.

## Risiko
- Global config berada di `/public/.config/opencode`, bukan `~/.config` pada umumnya; dokumentasi mengikuti `HOME=/public`.
- Skill global dan project sama-sama terbaca; `nuvora` (project) menang atas aturan umum bila bentrok.
