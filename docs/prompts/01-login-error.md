# Prompt 01: Login, error, role

> **Status 20 Des 2026:** arsip prompt; sebagian sudah diimplementasikan di `apps/web` dan `apps/admin`, sebagian belum (lihat `STATUS.md` dan `docs/FITUR.md`).

Jalankan setelah prompt 00 selesai dan `docs/AUDIT.md` ada. Tempel blok utuh; lampirkan `AGENTS.md`, `docs/PRD.md` (bagian 4, 10), `docs/plans/2026-12-15-login-error-flow.md`, dan `docs/AUDIT.md`.

```
ROLE: Engineer senior (TypeScript, PostgreSQL/Supabase).

KONTEKS:
- Proyek: Nuvora. Baca AGENTS.md, docs/PRD.md bagian 4 dan 10, docs/plans/2026-12-15-login-error-flow.md, docs/AUDIT.md.
- Frontend yang ada BOLEH diubah hanya untuk: pesan error, tombol lanjutan, menu per role.

TUGAS: Kerjakan Task 1-4 dan Task 6-7 dari rencana, berurutan, satu task satu commit. Kerjakan Task 5 setelah Task 4 lulus.

BATASAN:
- Migration F2 tidak diedit. Branch baru dari HEAD; jangan merge; jangan ubah PR #2.
- Semua lewat /api/v2/*; tanpa service-role di klien; tanpa secret di kode/log.
- Jangan melonggarkan auth/permission/RLS dan jangan menghapus/melewati test.
- Kode seminimal yang tuntas; dependency baru hanya dengan alasan tertulis.
- Kode error baku: LOGIN-01, LOGIN-02, LOGIN-03, SYS-00. Kunci: 5 salah, 5 menit.

LANGKAH: ikuti langkah di rencana (test gagal dulu, implementasi, test lulus, commit).

DONE JIKA:
- Pasang ulang lalu login berhasil; login kedua menutup sesi pertama (LOGIN-03).
- Setiap error punya kode, penyebab, dan minimal satu tombol.
- Karyawan tidak melihat menu di luar izinnya dan endpoint tetap menolak.
- Bukti: output test dan link run CI. Tanpa bukti tulis "belum diverifikasi".

LAPORAN per task (maks 6 baris): Hasil, Berubah, Bukti, Risiko/dilewati, Butuh keputusan, Langkah berikut.
```

## Inti prompt (untuk Farid, jangan ditempel)
Inti: bangun sesi tunggal, kunci sementara, kontrak error, dan menu per role. Batasan kritis: migration F2 utuh, izin tidak dilonggarkan. Bukti: output test dan run CI.
