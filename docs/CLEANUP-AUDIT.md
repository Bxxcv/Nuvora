# Audit bersih-bersih (28 Des 2026)

Audit lokal untuk Batch 6. Acuan: isi repo, konfigurasi app, dan `docs/specs/`; bukan asumsi dari PRD. Source code dan migration tidak diubah. Setelah persetujuan pemilik, tujuh WebM, 88 PNG tak tertaut, dan tujuh salinan spec duplikat dihapus.

## Kandidat folder

| Path | Temuan dan bukti | Keputusan |
|---|---|---|
| `reports/` | Sebelum penghapusan: 127 file terlacak, sekitar 99 MB. `reports/artifacts/` memiliki 112 PNG (14,96 MB), 7 WebM (88,37 MB), 3 JSON, dan 1 Markdown. Ada 24 PNG yang dirujuk Markdown (4 oleh README, sisanya oleh laporan E2E); 88 PNG lain (11.599.235 byte) tidak dirujuk berdasarkan path maupun nama file. Pencarian rujukan di file non-Markdown juga nihil. Setelah penghapusan 7 WebM dan 88 PNG, folder sekitar 3,4 MB. | Tujuh WebM dan 88 PNG tanpa rujukan dihapus setelah persetujuan pemilik; ringkasan hasil, 24 screenshot yang dirujuk, dan JSON tetap ada. |
| `Work flow ai/` | Sebelum cleanup: 12 file sekitar 72 KB. Tujuh spec duplikat sudah dihapus setelah persetujuan pemilik. Tersisa 5 file (instruksi arsip, index arsip, dan 3 definisi agent yang berbeda dari `.opencode/agents/` di root); tidak ada rujukan dari aplikasi/deploy. | Spec duplikat dihapus. File unik tetap ditandai arsip; belum dihapus karena belum ada persetujuan. |
| `src/` | 29 file terlacak. Root `package.json:6-10` menyediakan build Vite; root `vite.config.ts` dan `vercel.json:1-3` masih ada. | Implementasi root terpisah; belum terbukti tidak dipakai. Jangan hapus. |
| `api/` | 8 handler terlacak, termasuk `api/db-client.js` dan endpoint produk/transaksi. Root `vercel.json` masih ada dan konfigurasi dashboard Vercel tidak diperiksa. | Belum terbukti tidak dipakai; jangan hapus. |
| `setup/`, `scratch/` | Tidak ditemukan sebagai folder atau path terlacak di checkout ini. | `NOT_FOUND`; tidak ada yang bisa dibersihkan. |
| `UI UX Dashboard panel/`, `Desain landing page/`, `Desain app absensi/` | Tidak ditemukan di checkout; rujukan lama ke folder-folder ini di README/STATUS dihapus. | Jangan membuat atau menghapus path yang tidak ada. |

`Work flow ai/` dan root `src/`/`api/` tidak dihapus. Khusus root, konfigurasi build dan Vercel masih ada; sebelum keputusan penghapusan perlu memeriksa Root Directory project di dashboard Vercel. Sebagian artefak `reports/` tetap menjadi bukti historis dan ada yang ditampilkan README; hanya media yang tidak dirujuk dihapus.

## Dokumen historis dan kandidat

Dokumen acuan yang dipertahankan: `AGENTS.md`, `STATUS.md`, `docs/specs/`, `docs/BACKLOG.md`, dan panduan app aktif. Dokumen PRD/FITUR, audit lama, rencana, prompt, dan desain bertanggal sudah diberi label historis pada entry point terkait, tetapi tidak dihapus.

`Work flow ai/` sebelumnya memuat tujuh spec duplikat identik; salinan tersebut sudah dihapus dengan persetujuan. Tiga definisi agent unik serta instruksi/index yang ditandai arsip dipertahankan. Arsip Markdown lama lainnya juga belum dihapus karena beberapa masih saling merujuk atau menyimpan catatan keputusan/evidence.

## Konfigurasi deploy yang ada di repo

| Path konfigurasi | Yang terlihat di file | Belum diverifikasi |
|---|---|---|
| `vercel.json` | Hanya menetapkan `installCommand`. | Root Directory, build/output override, dan target live di dashboard. |
| `apps/web/vercel.json` | Hanya menetapkan `installCommand`. | Root Directory dan status live. |
| `apps/panel/vercel.json` | `installCommand` dan rewrite SPA ke `/index.html`, kecuali `/api/`. | Root Directory dan status live. |
| `apps/admin/vercel.json` | Rewrite SPA ke `/index.html`, kecuali `/api/`. | Root Directory dan status live. |
| `apps/landing/vercel.json` | Hanya menetapkan `installCommand`. | Root Directory dan status live. |
| `apps/absensi/vercel.json` | Output `dist`, rewrite SPA dengan pengecualian asset/API. | Root Directory dan status live. |

Kelima app juga memiliki `package.json`; workspace pnpm menunjuk `apps/*` (`pnpm-workspace.yaml:1-2`). Konfigurasi Vercel yang ada berarti keberadaan `src/` dan `api/` root saja tidak cukup untuk menyimpulkan tidak terpakai. Tidak ada workflow terlacak di `.github/`.

## `.gitignore`

`.gitignore` root sudah mencakup dependency, output build/cache, Expo, Playwright, file env/secret, Vercel, Supabase lokal, dan file editor. Duplikasi pola `coverage/` dihapus. Tidak ditambahkan pola ignore baru tanpa artefak atau konfigurasi lokal yang membuktikan pola itu diperlukan; `.npmrc` hanya menetapkan `node-linker=hoisted`.

## Ketidakselarasan yang tidak diubah

Migration lokal `supabase/migrations/20261227000001_specs_plan_limits.sql:1-3,28-34` menetapkan batas Free enam akun aktif total (pemilik + lima karyawan). Namun teks landing, POS, dan Panel/API masih menyebut tiga pengguna: `apps/landing/src/content.ts:125,161`, `apps/web/src/lib/api.ts:171`, `apps/panel/api/v2/panel/[resource].js:163-165`. Status remote migration belum diperiksa. Ini perubahan perilaku/aturan kuota, jadi tidak diubah dalam batch bersih-bersih; perlu diselaraskan terpisah.

## Verifikasi

- Inventaris: `git ls-files`, pencarian referensi, perbandingan folder, dan pembacaan konfigurasi lokal.
- Tidak ada penghapusan; daftar di atas membedakan kandidat dari path yang terbukti aman dibuang.
- Root Directory/deployment Vercel live dan status penerapan migration remote belum diverifikasi.
