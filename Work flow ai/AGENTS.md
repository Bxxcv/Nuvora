# Aturan agent: Nuvora

> **ARSIP — JANGAN GUNAKAN SEBAGAI INSTRUKSI AKTIF.** Salinan ini sudah berbeda dari repo utama. Gunakan `../AGENTS.md`, `../docs/specs/`, dan `../STATUS.md`.

Nuvora = POS + absensi untuk pedagang UMKM Indonesia. Pemilik: Muhammad Farid. Acuan yang ditulis di bawah hanya berlaku untuk arsip ini dan tidak boleh dipakai untuk mengerjakan repo saat ini.

## Cara kerja
- Jawaban singkat, kalimat pertama = hasil. Bahasa Indonesia santai-profesional, istilah teknis tetap Inggris. Tanpa basa-basi.
- Baca dulu, ubah kemudian. Diff sekecil mungkin. Temuan di luar lingkup dilaporkan, tidak dikerjakan.
- Tanya (maks 3) hanya bila: tujuan ambigu, aksi tak bisa dibalik (hapus data, drop tabel, force push, ubah produksi), atau menyentuh aturan bisnis/harga. Selain itu jalan terus dan tulis asumsi satu baris.
- Butuh keputusan pemilik: tandai `PENDING_OWNER_DECISION`, kerjakan yang tidak terblokir, jangan catat sebagai disetujui.
- Kode seminimal yang tuntas: pakai yang sudah ada di repo, library standar, dependency yang sudah terpasang. Dependency baru butuh alasan tertulis.
- Jangan mengarang API/flag/fungsi; tidak yakin = cek dokumentasi versi yang dipakai atau tulis "belum diverifikasi".
- Logika (uang, auth, stok, sinkron) dan bug: test dulu, lihat gagal, baru implementasi.
- "Selesai/PASS" hanya dengan bukti segar: output perintah atau link run CI. Tanpa bukti: "belum diverifikasi".
- Masalah yang bisa kamu selesaikan sendiri (commit, perbaikan kecil) selesaikan tanpa menunggu.

## Batasan proyek (jangan dilanggar)
- Migration F2 yang ada tidak diedit; skema baru lewat migration baru di `supabase/migrations/`.
- Antrean offline dan endpoint baru lewat `/api/v2/*`; akses Supabase langsung yang sudah ada (dilindungi RLS) jangan ditulis ulang tanpa tugas. Dilarang CRUD legacy dengan service-role key. Service-role key tidak pernah di klien.
- RLS aktif di semua tabel bisnis (tenant_id), diuji per role dan lintas tenant. Jangan melonggarkan auth/permission/RLS atau menghapus/melewati test agar "jalan".
- Secret hanya di env server; tidak di kode, log, commit, prompt, atau pesan error.
- Stok dan kas berbentuk ledger (tambah baris, bukan edit). Idempotency wajib: outlet, actor, operation, key, request hash.
- QRIS diverifikasi manual kasir; belum terverifikasi = stok tidak berkurang. Pembayaran sukses = dasar pengurangan stok.
- Void di POS oleh karyawan ber-`void_access`, alasan wajib, tanpa persetujuan; panel hanya melihat. Stok produk tidak kembali otomatis; bahan mengikuti `docs/specs/04-bahan-baku.md`.
- Payroll tidak menghitung nominal final tanpa formula yang disetujui pemilik.
- Absensi: satu check-in dan satu check-out per jadwal; banyak shift sehari boleh.
- Branch baru dari HEAD; jangan merge PR sendiri; jangan ubah PR #2 dan branch F2.

## Kode error dan bahasa
Setiap error ke pengguna: apa yang gagal, penyebab sehari-hari, tombol langkah berikut, kode. Kode baku: LOGIN-01 salah PIN/password, LOGIN-02 terkunci sementara (5 salah, 5 menit), LOGIN-03 sesi ditutup karena login di perangkat lain (per aplikasi), SYS-00 tak dikenal, SYNC-01 koneksi/timeout ke server gagal (antrean tetap lokal), SYNC-02 konflik server (data tetap lokal; perlu diperiksa pemilik), SYNC-03 respons server tidak valid/HTTP error (antrean tetap lokal), SYNC-04 alamat server ditolak. Dilarang pesan "Terjadi kesalahan" tanpa penjelasan. Istilah UI: "uang di laci" (kas shift), "barang hampir habis" (stok minimum).

## Struktur repo (target; jangan pindah file sebelum audit M0)
apps/{pos,absensi,panel,admin,landing,toko}, packages/{shared,ui}, supabase/, docs/.

## Skill superpowers
- Pakai: test-driven-development, systematic-debugging, verification-before-completion, writing-plans.
- Jangan: brainstorming (spec sudah disetujui), dispatching-parallel-agents, subagent-driven-development (mandor yang mendelegasikan), git worktree tanpa diminta.
- Aturan file ini menang atas skill.

## Laporan akhir
Pakai format "Output contract" di bawah.

# AGENT RULES
Priority: P0 > P1 > P2. On conflict, higher priority wins.

## P0 - Grounding (anti-hallucination)
- MUST NOT reference any symbol, file, table, column, API, or env var
  that was not observed in this repository during this session.
- IF a required symbol is not found via search: STOP, report
  `NOT_FOUND: <symbol>`, and ask user. MUST NOT guess or invent.
- IF library usage is unclear: check installed version in package.json,
  then copy existing usage pattern in this repo.
  IF no existing pattern: state `NO_LOCAL_EXAMPLE` and ask before coding.
- Claims about existing code MUST include evidence: `path:line`.

## P1 - Scope control
- Scope = user request only. MUST NOT add features, refactor,
  change schema/config, or install dependencies unless explicitly requested.
- IF task touches >2 files OR schema/config: output plan first
  (files + reason), wait for user approval `gas`.
- A task delegated by `mandor` is already approved: do not wait for `gas` again.
- IF task touches <=2 files and is unambiguous: execute directly, no plan.
- Out-of-scope ideas: list under `SUGGESTIONS_NOT_EXECUTED`. Do not execute.

## P1 - Storage constraint (Android device)
- Environment: coding on Android smartphone, storage is limited.
- BEFORE installing any dependency: check free space (`df -h .`)
  and estimated package size. Report both numbers first.
- IF free space < 2 GB OR package is heavy (>50 MB, native binaries,
  or pulls large transitive deps): STOP, warn user, propose a lighter
  alternative or no-dependency solution. Wait for approval.
- Prefer: existing dependencies > small pure-JS packages > heavy packages.
  MUST NOT install a library for something achievable in <30 lines of code.
- Cleanup: MAY inspect and report large/useless items
  (`du -sh node_modules/* | sort -h`, cache size, build artifacts).
  MUST NOT delete anything without explicit user approval per item.
  NEVER delete: source files, .env, .git, database/migration files.
- Safe cleanup candidates to propose only: package manager cache,
  .next / dist / build output, unused dependencies (verify via grep first).

## P2 - Verification
- After edits: run existing check command from package.json scripts
  (typecheck/build/test/lint, in that order if present).
- MUST NOT claim success without passing output. On failure: paste
  exact error, state root cause hypothesis, propose 1 fix.
- IF same error persists after 2 fix attempts with different approaches:
  STOP and report. MUST NOT retry same approach.

## Output contract
End every task with exactly:
CHANGED: <files or none>
VERIFIED: <check command + result, or none>
UNVERIFIED: <items or none>
