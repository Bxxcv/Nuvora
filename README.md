# Nuvora

POS + absensi untuk pedagang UMKM Indonesia. Pemilik: Muhammad Farid.
Acuan aturan produk aktif: `docs/specs/00-index.md` dan spec terkait. `STATUS.md` adalah snapshot implementasi bertanggal; verifikasi klaim penting ke source dan tes. `docs/PRD.md` dan `docs/FITUR.md` adalah arsip historis, bukan acuan aktif.

## Aplikasi dan deployment

| Aplikasi | Path | URL |
|---|---|---|
| Landing publik | `apps/landing` | https://nuvora-gray.vercel.app |
| POS / Dashboard Merchant | `apps/web` | https://nuvora-pos.vercel.app |
| Panel Merchant (pemilik) | `apps/panel` | https://nuvora-panel.vercel.app |
| Absensi (Ruang Karyawan) | `apps/absensi` | https://nuvora-absensi.vercel.app |

Super Admin (`apps/admin`) bersifat internal dan tautannya tidak dicantumkan di repo publik. Kredensial tidak pernah disimpan di repo.
Konfigurasi Vercel per aplikasi ada di repo; Root Directory dan status deployment live di dashboard Vercel belum diverifikasi dalam audit ini.

| POS | Panel Merchant |
|---|---|
| ![POS](reports/artifacts/deploy-pos.png) | ![Panel](reports/artifacts/deploy-panel.png) |

| Landing | Absensi |
|---|---|
| ![Landing](reports/artifacts/readme-landing.png) | ![Absensi](reports/artifacts/readme-absensi.png) |

## Alur: dari daftar sampai absensi

```mermaid
flowchart LR
  A["Landing<br/>nuvora-gray"] -->|"Mulai gratis"| B["Panel Merchant<br/>/daftar"]
  B -->|"Daftar Usaha"| C["Tenant + akun Pemilik<br/>paket Gratis"]
  C --> D["POS web<br/>kasir, produk, stok"]
  C --> E["Panel Merchant<br/>Karyawan -> Tambah Karyawan"]
  E -->|"Akun karyawan dibuat<br/>email + sandi"| F["App Absensi<br/>login karyawan"]
  F --> G["Beranda: check-in / check-out<br/>(kamera + lokasi)"]
  D --> H["Transaksi, struk, laporan"]
```

1. **Daftar pemilik** - buka Panel Merchant, pilih "Daftar Usaha", isi nama usaha, nama pemilik, email, sandi. Akun dan tenant dibuat sekaligus dengan paket Gratis.
2. **Setup outlet dan produk** - di Panel/POS lengkapi nama outlet, alamat, telepon, lalu tambahkan produk (harga, SKU, kategori, stok awal).
3. **Tambah karyawan** - Panel Merchant → Karyawan → Tambah Karyawan. Pemilik membuat akun karyawan; karyawan **tidak pernah mendaftar sendiri**.
4. **Login karyawan** - buka app Absensi, masuk dengan email + sandi yang dibuat pemilik. Ikon mata menampilkan/menyembunyikan sandi.
5. **Absen** - Beranda menampilkan jam WIB live, shift, dan lokasi. Tekan "Absen masuk" (foto + lokasi) lalu "Absen keluar". Satu check-in dan satu check-out per jadwal; banyak shift sehari boleh.
6. **Jualan di POS** - login di POS, buka Kasir, pilih produk, bayar tunai atau QRIS manual. QRIS belum terverifikasi tidak memotong stok.
7. **Pantau** - Ringkasan, Transaksi, Laporan, dan Persetujuan QRIS di Panel Merchant. Shift kas belum tersedia.

## Struktur repo

```
nuvora-kit/
├── apps/
│   ├── web/       POS + dashboard merchant (React + Vite + Supabase)
│   ├── admin/     Super Admin (internal)
│   ├── panel/     Panel Merchant pemilik
│   ├── landing/   Landing publik + API leads
│   └── absensi/   App absensi karyawan (Expo/React Native)
├── supabase/
│   ├── migrations/  migration SQL (jumlah lokal dicatat di STATUS.md)
│   └── tests/       test SQL + runner Docker
├── docs/            specs, PRD/FITUR, arsitektur, plan
├── reports/         hasil audit E2E + screenshot
├── src/, api/       implementasi POS root lama; masih punya build/config Vercel sendiri
└── Work flow ai/    salinan lama yang berbeda; jangan gunakan sebagai acuan aktif
```

Jangan hapus `src/` atau `api/` hanya berdasarkan label legacy: konfigurasi build dan Vercel root masih ada. Kepastian penggunaan deployment root perlu dicek di dashboard Vercel.

## Menjalankan lokal

```bash
pnpm install                      # workspace (apps/*)
pnpm --filter nuvora-web dev      # POS
pnpm --filter nuvora-panel dev    # Panel Merchant
pnpm --filter nuvora-landing dev  # Landing
pnpm --filter nuvora-admin dev    # Super Admin
pnpm --filter nuvora-absensi web  # Absensi (Expo web)
```

Build dan lint per app: `npm --prefix apps/<app> run build && npm --prefix apps/<app> run lint`.
Absensi: `npm --prefix apps/absensi run typecheck` dan `run build:web`.
Test database: `bash supabase/tests/run.sh` (butuh Docker).

Env disalin dari `.env.example` masing-masing app. Rahasia hanya di env server:

- Web/Panel: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (panel: `SUPABASE_SERVICE_ROLE_KEY` hanya server).
- Admin: `VITE_*`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `WEB_APP_URL`.
- Landing: `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
- Absensi: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_ABSENSI_API_URL`.

## Dokumen

| File | Isi |
|---|---|
| `AGENTS.md` | Instruksi utama; arahkan AI ke spec dan kode, bukan dokumen historis |
| `STATUS.md` | Inventaris kode dan status bukti bertanggal; periksa kode untuk status terbaru |
| `docs/specs/00-index.md`, `docs/specs/` | Acuan produk/spec yang dipakai sekarang |
| `docs/BACKLOG.md` | Batch kerja yang sedang berlaku |
| `docs/CLEANUP-AUDIT.md` | Bukti audit folder kandidat dan konfigurasi deploy |
| `apps/*/README.md`, `apps/*/AGENTS.md` | Panduan khusus app bila tersedia; cocokkan dengan `package.json` dan source app |
| `docs/PRD*.md`, `docs/FITUR*.md`, `docs/NUVORA_ARSITEKTUR_v0.2.md` | Snapshot/dokumen historis; bukan sumber status atau acuan utama bila berbeda dari `docs/specs/` dan kode |
| `docs/AUDIT.md`, `docs/DEVELOPMENT-ENVIRONMENT.md`, `docs/OPENCODE-SETUP.md`, `docs/SERVER-AUDIT.md`, `laporan.md` | Arsip kondisi lama; jangan gunakan sebagai status lingkungan saat ini |
| `docs/plans/`, `docs/superpowers/` | Rencana/desain bertanggal; gunakan hanya bila dirujuk backlog/spec aktif |
| `reports/NUVORA_E2E_AUDIT.md`, `reports/NUVORA_E2E_TEST_MATRIX.md` | Bukti historis 20 Des 2026, bukan hasil tes terkini |
| `Daftar fitur admin.md` | Snapshot scope/status admin 20 Des 2026 |

## Catatan

- Detail aturan bisnis dan prioritas spesifikasi ada di `docs/specs/00-index.md` dan spec terkait.
- Migration lama tidak diedit; perubahan skema lewat migration baru.
- Aset app absensi yang ada di repo berada di `apps/absensi/assets/`; folder source desain terpisah tidak ditemukan pada audit 28 Des 2026.
