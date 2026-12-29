---
name: nuvora
description: Aturan kerja AI untuk repo Nuvora. Gunakan untuk fitur, bug, migration, UI, error, role, dan tugas lain.
---

# Nuvora

Untuk setiap tugas:

1. Baca `AGENTS.md`.
2. Baca `docs/specs/00-index.md` dan spec yang terkait.
3. Periksa source, konfigurasi, dan package scripts yang benar-benar ada.
4. Gunakan `STATUS.md` sebagai snapshot bertanggal, lalu verifikasi ulang klaim yang perlu untuk tugas.

PRD/FITUR, plan, prompt, dan laporan bertanggal adalah konteks historis; bukan bukti status kode atau aturan aktif bila tidak ditegaskan spec terbaru. Jangan menambah aturan bisnis dari ingatan. Jika spec, kode, dan bukti berbeda, laporkan mismatch dengan path/line dan jangan mengarang keputusan.

Untuk app tertentu, baca `AGENTS.md`/README lokal bila ada. Untuk prompt agent lain, sebut hanya file dan simbol yang sudah diperiksa; perlakukan `docs/prompts/` sebagai contoh historis.
