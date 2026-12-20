# Prompt 00: Audit repo (tanpa mengubah kode)

> **Status 20 Des 2026:** arsip prompt; konteks "F2 belum ada" sudah tidak berlaku. Status repo terkini ada di `STATUS.md`.

Tempel blok di bawah ini utuh ke agent. Lampirkan `AGENTS.md` dan `docs/PRD.md`.

```
ROLE: Auditor software senior (TypeScript, PostgreSQL/Supabase, Expo, Tauri).

KONTEKS:
- Proyek: Nuvora, POS + absensi untuk UMKM. Repo: Bxxcv/Nuvora; fondasi F2 (auth, owner, employee, session, permission) ada di branch/PR #2.
- Acuan wajib baca: AGENTS.md, docs/PRD.md, docs/FITUR.md.
- Aplikasi yang mungkin ada: frontend web, app absensi (Expo/TypeScript), panel admin web.

TUGAS: Petakan kondisi nyata repo terhadap docs/FITUR.md dan tulis docs/AUDIT.md.

BATASAN:
- Jangan ubah kode, migration, branch, atau PR. Hanya buat docs/AUDIT.md.
- Jangan minta atau tampilkan secret. Jangan menjalankan kode dari sumber tak dipercaya tanpa isolasi.
- Jangan menebak: tulis "belum diverifikasi" bila tidak bisa dibuktikan.

LANGKAH:
1. Daftar tiap aplikasi: framework, versi, cara build, cara test (perintah persis).
2. Untuk tiap ID di docs/FITUR.md: ADA / SEBAGIAN / BELUM + path file bukti.
3. Alur login: path pembuatan sesi, validasi sesi, aturan kunci sesi/IP, pengecekan izin, pembentukan error server, penanganan error klien. Jelaskan mengapa akun bisa terkunci setelah pasang ulang di Windows (atau "belum diverifikasi" + cara mereproduksi).
4. Cek apakah UI web bisa di-build statis (syarat Tauri) dan apakah ada pemanggilan jaringan yang memblokir mode offline.
5. Risiko keamanan (auth, RLS, secret) dengan format: [confirmed|needs_validation] judul, aktor/batas/hasil, bukti file:baris, perbaikan.
6. Rekomendasi pemetaan ke struktur apps/ dan packages/ (docs/PRD.md §16) tanpa memindahkan file.

DONE JIKA:
- docs/AUDIT.md memuat poin 1-6 dengan path nyata dan output perintah build/test yang dijalankan.
- Bukti: output perintah atau link run CI. Tanpa bukti tulis "belum diverifikasi".

LAPORAN (maks 6 baris): Hasil, Berubah, Bukti, Risiko/dilewati, Butuh keputusan, Langkah berikut.
Keputusan yang butuh pemilik: tandai PENDING_OWNER_DECISION, lanjutkan yang tidak terblokir.
```

## Inti prompt (untuk Farid, jangan ditempel)
Inti: agent hanya memetakan repo dan mencari penyebab akun terkunci. Batasan kritis: tanpa ubah kode dan tanpa secret. Bukti yang diminta: path file, output build/test.
