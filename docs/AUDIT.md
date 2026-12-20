# AUDIT — Repo Nuvora

> **Status dokumen (20 Des 2026):** ini arsip audit 15 Des 2026 saat repo belum berisi kode aplikasi. Kondisi terkini ada di `STATUS.md` dan `docs/FITUR.md`; temuan di bawah tidak boleh dibaca sebagai status repo saat ini.

Tanggal: 15 Desember 2026
Commit yang diaudit: `70b81b3` (`main`), repo `Bxxcv/Nuvora`.
Metode: audit dokumentasi + isi Git + GitHub API. **Tidak ada kode aplikasi di repo**, sehingga
sebagian besar butir tidak bisa diverifikasi dan ditulis **BELUM / belum diverifikasi**.
Tidak ada perubahan kode, migration, database, branch, PR, atau landing page dalam audit ini.

## Ringkasan

- Repo berisi 11 file: `README.md`, `AGENTS.md`, dan 9 file `docs/`. Tidak ada `package.json`,
  lockfile, `Cargo.toml`, `apps/`, `packages/`, `supabase/`, atau `.github/`.
- Branch hanya `main`. Tidak ada PR, tag, release, atau workflow GitHub Actions.
- Fondasi F2 yang disebut PRD (auth/owner/employee/session/permission, branch/PR #2) **tidak ada
  di repo ini**.
- GitHub API: `"private": false`, `"default_branch": "main"`, `"language": null`, `"size": 0`.
- SSH GitHub lewat deploy key read-only **berhasil**; remote `git@github.com:Bxxcv/Nuvora.git`.

## 1. Daftar aplikasi, framework, build, test

| Target (PRD §16) | Status | Framework/versi | Cara build | Cara test |
|---|---|---|---|---|
| `apps/pos` | tidak ada | belum ada | belum ada | belum ada |
| `apps/absensi` | tidak ada | belum ada | belum ada | belum ada |
| `apps/panel` | tidak ada | belum ada | belum ada | belum ada |
| `apps/admin` | tidak ada | belum ada | belum ada | belum ada |
| `apps/landing` | tidak ada | belum ada | belum ada | belum ada |
| `apps/toko` | tidak ada | belum ada | belum ada | belum ada |
| `packages/shared` | tidak ada | belum ada | belum ada | belum ada |
| `packages/ui` | tidak ada | belum ada | belum ada | belum ada |
| `supabase/` | tidak ada | belum ada | belum ada | belum ada |

Bukti (dijalankan di `/data/workspace/nuvora`):

```
$ git ls-files
AGENTS.md
README.md
docs/DEVELOPMENT-ENVIRONMENT.md
docs/FITUR.md
docs/OPENCODE-SETUP.md
docs/PRD.md
docs/SERVER-AUDIT.md
docs/plans/2026-12-15-login-error-flow.md
docs/prompts/00-audit-repo.md
docs/prompts/01-login-error.md
docs/prompts/02-spike-pos.md

$ for f in package.json pnpm-lock.yaml package-lock.json bun.lockb Cargo.toml apps supabase .github; do ...
MISSING package.json
MISSING pnpm-lock.yaml
MISSING package-lock.json
MISSING bun.lockb
MISSING Cargo.toml
MISSING apps
MISSING supabase
MISSING .github
```

Konsekuensi: tidak ada perintah build/test yang bisa dijalankan. Tidak ada output build/test
untuk dilaporkan, jadi statusnya **belum diverifikasi**.

## 2. Status fitur terhadap `docs/FITUR.md`

Semua ID **BELUM**: tidak ada file implementasi di repo. Bukti untuk tiap baris adalah `git ls-files`
di atas (hanya dokumentasi). `docs/FITUR.md:3` sendiri menyatakan status awal semua belum diverifikasi.

### Akun, login, role

| ID | Fitur | Status | Bukti |
|---|---|---|---|
| L1 | Satu sesi per akun | BELUM | tidak ada kode auth/session |
| L2 | Tanpa kunci IP | BELUM | tidak ada kode login |
| L3 | Kunci 5 menit setelah 5 salah | BELUM | tidak ada kode login |
| L4 | Notifikasi login perangkat baru | BELUM | tidak ada kode notifikasi |
| L5 | Login karyawan dengan PIN | BELUM | tidak ada app POS |
| R1 | Dua role + paket izin | BELUM | tidak ada kode izin/menu |
| E1 | Error tiga bagian + kode | BELUM | tidak ada peta error/UI |
| E2 | Tombol "Selanjutnya" setelah sukses | BELUM | tidak ada UI |

### POS

| ID | Fitur | Status | Bukti |
|---|---|---|---|
| P1 | Login perangkat + PIN kasir | BELUM | tidak ada app POS |
| P2 | Buka/tutup shift, kas masuk/keluar | BELUM | tidak ada app POS |
| P3 | Transaksi, diskon, tunai, QRIS manual | BELUM | tidak ada app POS |
| P4 | Struk thermal + WhatsApp | BELUM | tidak ada printer/struk |
| P5 | Stok, resep, HPP | BELUM | tidak ada ledger/stok |
| P6 | Konfirmasi stok kurang | BELUM | tidak ada alur stok |
| P7 | Jual offline + sinkron | BELUM | tidak ada outbox/sinkron |
| P8 | Build semua platform via CI | BELUM | tidak ada workflow |
| P9 | Meal karyawan | BELUM | tidak ada ledger meal |
| P10 | Batal/refund | BELUM | tidak ada alur refund |

### Absensi, Panel, Landing, Super Admin

| ID | Fitur | Status | Bukti |
|---|---|---|---|
| H1 | Jadwal manual team leader | BELUM | tidak ada app absensi |
| H2 | Check-in/out per jadwal | BELUM | tidak ada app absensi |
| H3 | Rekap hadir dan telat | BELUM | tidak ada rekap |
| H4 | Shift kas butuh check-in | BELUM | tidak ada integrasi shift |
| M1 | Outlet, karyawan, izin | BELUM | tidak ada panel |
| M2 | Produk, bahan, stok, opname | BELUM | tidak ada panel |
| M3 | Laporan + ekspor CSV | BELUM | tidak ada laporan |
| M4 | Persetujuan batal/refund | BELUM | tidak ada panel |
| W1 | Landing Nuvora | BELUM | tidak ada landing (sesuai batasan audit) |
| T1 | Landing toko | BELUM | tidak ada landing toko |
| S1-S7 | Super Admin | BELUM | tidak ada app admin |

## 3. Alur login

Komponen yang diminta prompt dan hasilnya:

| Komponen | Status | Path/bukti |
|---|---|---|
| Pembuatan sesi | belum diverifikasi | tidak ada kode |
| Validasi sesi | belum diverifikasi | tidak ada kode |
| Aturan kunci sesi/IP | belum diverifikasi | tidak ada kode |
| Pengecekan izin | belum diverifikasi | tidak ada kode |
| Pembentukan error server | belum diverifikasi | tidak ada kode |
| Penanganan error klien | belum diverifikasi | tidak ada kode |

**Penyebab akun terkunci setelah pasang ulang di Windows: belum diverifikasi.** Tidak ada kode
untuk ditelusuri, jadi penyebab tidak bisa dipastikan dan tidak boleh ditebak.

Cara mereproduksi setelah kode tersedia:

1. Login di perangkat Windows A; catat respons server, ID sesi, dan catatan perangkat.
2. Uninstall aplikasi, pastikan data lokal/device ID ikut terhapus, lalu install ulang.
3. Login lagi dengan kredensial benar; catat status HTTP dan kode error.
4. Periksa apakah server menolak karena device ID baru, pencocokan IP, atau penghitung gagal.
5. Bandingkan dengan PRD §10: tanpa kunci IP, pasang ulang tidak boleh mengunci akun.

## 4. Build statis untuk Tauri dan mode offline

- **UI web bisa di-build statis: belum diverifikasi.** Tidak ada `package.json`, konfigurasi build,
  atau frontend di repo.
- **Pemanggilan jaringan yang memblokir offline: belum diverifikasi.** Tidak ada kode pemanggilan
  jaringan. PRD §8 menyebut syarat ini sebagai "belum dicek"; audit ini juga belum bisa mengeceknya.

## 5. Risiko keamanan

Format: `[status] judul — aktor/batas/hasil; bukti; perbaikan`.

1. **[confirmed] Fondasi F2 tidak ada di repo** — developer/agent tidak bisa mulai M1; auth, sesi,
   dan izin tidak bisa diaudit. Bukti: `git ls-files` (hanya docs), GitHub API branches hanya
   `main`, PR kosong. Perbaikan: sediakan branch/PR #2 atau repo F2; jangan mulai ulang tanpa
   keputusan pemilik.
2. **[confirmed] Repo public memuat metadata infrastruktur** — siapa pun di internet bisa membaca
   machine ID, port internal, path, versi tool, dan keputusan yang belum final. Bukti:
   `docs/SERVER-AUDIT.md:8,43-46,51-53,69-71`, `docs/DEVELOPMENT-ENVIRONMENT.md:32-38,63-70`,
   GitHub API `"private": false`. Perbaikan: jadikan private atau sanitasi dokumen; rotasi kredensial yang
   pernah terekspos.
3. **[confirmed] Tidak ada CI/workflow** — build dan test tidak punya bukti otomatis. Bukti:
   GitHub API `actions/workflows` kosong; tidak ada `.github/`. Perbaikan: tambah workflow setelah
   baseline kode ada.
4. **[confirmed] Docker data-root di root disk** — image Supabase berpotensi memenuhi root 16 GiB
   (sisa ~9.9 GiB). Bukti: `docker info` → `root=/var/lib/docker`; `df -h /`. Perbaikan:
   pindahkan data-root ke `/data` atau pantau disk; menunggu keputusan pemilik.
5. **[needs_validation] Token GitHub pernah ditempel di chat** — bila belum di-revoke, siapa pun
   yang melihat log bisa menulis ke repo. Bukti: catatan operasional (tidak ditulis di repo).
   Perbaikan: revoke token, gunakan deploy key/token baru, audit commit tak dikenal.
6. **[needs_validation] Auth, RLS, dan penanganan secret belum bisa dinilai** — belum ada kode,
   migration, atau test. Perbaikan: audit ulang setelah F2 tersedia; uji RLS per role dan lintas
   tenant; pastikan service-role hanya di server.

## 6. Rekomendasi pemetaan struktur (tanpa memindahkan file)

Target PRD §16 sudah benar; repo sekarang belum punya file untuk dipindah:

```
apps/pos  apps/absensi  apps/panel  apps/admin  apps/landing  apps/toko
packages/shared  packages/ui
supabase/migrations  supabase/functions  supabase/test
docs/
```

Rekomendasi: jangan buat folder kosong dulu. Setelah sumber F2/frontend tersedia, petakan file nyata
ke target di atas, lalu pindahkan pada commit terpisah setelah audit baseline.

## 7. Konflik dokumen dan referensi usang

| # | Temuan | Bukti |
|---|---|---|
| 1 | Rencana login merujuk "PRD v3.0 §4 dan §17", padahal PRD v3.1 hanya 16 bagian | `docs/plans/2026-12-15-login-error-flow.md:11` vs `docs/PRD.md:1-109` |
| 2 | PRD menyebut "lanjutkan frontend yang ada", tetapi frontend tidak ada di repo dan tidak disebut mana (TokoLink/arcada/baru) | `docs/PRD.md:45` |
| 3 | PRD menyebut audit panel admin `arcada.app`; aplikasi itu tidak ada di repo | `docs/PRD.md:52` |
| 4 | Harga paket disebut "keputusan final" sekaligus "hipotesis yang diuji di pilot" | `docs/PRD.md:71-72` vs `docs/PRD.md:87-100` |
| 5 | Payroll ada di aturan agent, tetapi PRD §5 menyebut payroll nominal sebagai non-goal dan FITUR tidak memuatnya | `AGENTS.md` (bagian batasan), `docs/PRD.md:26`, `docs/FITUR.md` |
| 6 | Ambang opname belum ditetapkan; PRD hanya menyebut "sampai ada ambang" | `docs/PRD.md:98` |
| 7 | Fase "shift kas butuh check-in" ada di Absensi M3 (FITUR H4), sedangkan shift POS ada di M1 | `docs/FITUR.md:37` vs `docs/PRD.md:78` |
| 8 | `maxRunMinutes` dokumen lama 480, API sekarang 120 | `docs/SERVER-AUDIT.md` (sebelum koreksi) vs API mesin |
| 9 | Status repo di dokumen lingkungan sempat menyatakan "belum tersedia/404" | `docs/DEVELOPMENT-ENVIRONMENT.md`, `docs/SERVER-AUDIT.md` (sudah dikoreksi di audit ini) |
| 10 | PRD menyebut VPS sandbox berhenti 30 menit idle; konsisten dengan API (1800 detik) | `docs/PRD.md:49`, `docs/SERVER-AUDIT.md:16` |

## 8. Keputusan yang belum disetujui Farid

Teknis:

1. **PENDING_OWNER_DECISION** Sumber fondasi F2: branch/PR #2 dan migration tidak ada. Perlu
   disediakan atau diputuskan untuk membangun ulang.
2. **PENDING_OWNER_DECISION** Visibilitas repo: public (sekarang) atau private.
3. **PENDING_OWNER_DECISION** Frontend yang ada: TokoLink, arcada, atau aplikasi baru.
4. **PENDING_OWNER_DECISION** Supabase: hosted untuk MVP atau stack lokal via Docker untuk test RLS.
5. **PENDING_OWNER_DECISION** Git identity VPS dan kredensial push (setelah token chat di-revoke).
6. **PENDING_OWNER_DECISION** Lokasi Docker data-root (root disk vs `/data`).
7. **PENDING_OWNER_DECISION** Menjalankan OpenCode di VPS atau tetap di lokal.
8. **PENDING_OWNER_DECISION** Ukuran/template mesin bila 4 vCPU / 8 GiB tidak cukup.

Bisnis:

9. **PENDING_OWNER_DECISION** Payroll: tidak dibuat (sesuai PRD non-goal) atau ditambahkan ke PRD
   beserta formula nominalnya.
10. **PENDING_OWNER_DECISION** Ambang selisih opname untuk auto-approve vs semua `pending_review`.
11. **PENDING_OWNER_DECISION** Harga Gratis/Pro Rp399.000/tahun: final atau masih hipotesis pilot.
12. **PENDING_OWNER_DECISION** Tarif meal karyawan: Rp10.000 tetap atau mengikuti tarif pemilik.
13. **PENDING_OWNER_DECISION** Model printer thermal yang wajib lulus P4 (minimal 2 model nyata).
14. **PENDING_OWNER_DECISION** Backup: penyedia, retensi, jadwal restore test.
15. **PENDING_OWNER_DECISION** Metode 2FA Super Admin dan kebijakan audit log.
16. **PENDING_OWNER_DECISION** Wawancara 10 pedagang (gate M0) belum ada catatan.

## 9. Kesiapan implementasi

- **M0 (audit):** sebagian. Audit dokumen dan repo selesai; wawancara 10 pedagang belum.
- **M1 (POS login/shift/tunai/struk):** belum siap. Tidak ada baseline F2, frontend, atau POS.
- **M2-M4:** belum bisa dinilai; tidak ada kode/CI/DB.

Urutan yang disarankan setelah keputusan pemilik:

1. Sediakan F2 (branch/PR #2, migration) atau putuskan baseline baru.
2. Tentukan frontend dan visibilitas repo; siapkan kredensial push yang aman.
3. Baru buat `apps/`/`packages/`/`supabase/` dari baseline yang ada, satu commit per langkah.
4. Ulangi audit kode (prompt 00) setelah baseline masuk, lalu lanjut prompt 01/02.
5. Tambah CI build/test sebelum klaim PASS apa pun.

## 10. Bukti perintah (ringkas)

```
# di /data/workspace/nuvora
$ git log --oneline
70b81b3 docs: tambah AGENTS.md dan dokumentasi proyek
096aa74 Initial commit

$ git branch -a
* main
  remotes/origin/HEAD -> origin/main
  remotes/origin/main

$ ssh -T git@github.com
Hi Bxxcv/Nuvora! You've successfully authenticated, but GitHub does not provide shell access.

$ git ls-remote origin HEAD
70b81b36443802eab1cd6861c4a0370e73284994

$ git status -sb
## main...origin/main

$ git remote get-url origin
git@github.com:Bxxcv/Nuvora.git
```

GitHub API (tanpa secret): `private=false`, `default_branch=main`, `language=null`, `size=0`;
branches=`main`; pulls/tags/releases/workflows kosong.

Tidak ada perintah build/test yang dijalankan karena tidak ada manifest, source, atau workflow.
Status build/test: **belum diverifikasi**.
