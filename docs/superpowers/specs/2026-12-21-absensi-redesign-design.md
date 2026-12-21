# Design: Replikasi UI App Absensi Karyawan

Tanggal: 21 Des 2026 · Status: draft untuk implementasi sesi berikutnya
Target acuan: https://nuvora-workspace-7t3a.arcada.app (source asli tidak tersedia; pemilik lupa)
Inventaris bukti: `/tmp/opencode/nuvora-qa/arcada/` (6 state HTML + PNG, aset `nubi-wave.webp`, `nuvora-mark.png`)

## 1. Intent

Membangun ulang UI `apps/absensi` (Expo/React Native, Android+iOS) agar sama dengan deployment acuan, tanpa mengubah aturan bisnis: akun karyawan dibuat pemilik di panel, satu check-in/check-out per jadwal, banyak shift per hari.

## 2. Batas kejujuran

- 100% realistis untuk: layout, teks, warna, ikon, komponen, state statis.
- Tidak dijamin 100%: animasi, transisi, state tersembunyi (dark mode penuh, modal izin kamera/lokasi, error) yang tidak terekspos saat inventaris.
- Verifikasi visual: screenshot Playwright hasil build web vs screenshot acuan, berdampingan per layar.

## 3. Layar acuan (dari inventaris)

| Layar | Isi yang terlihat |
|---|---|
| Intro | Ilustrasi Nubi, "Halo!", "RUANG KARYAWAN", logo Nuvora, "Selamat datang di ruang kerjamu.", "Lewati intro" |
| Beranda | Header logo + tab Beranda/Riwayat/Jadwal + toggle tema + notifikasi + profil "Arya Pratama · Akun demo"; "Beranda"; badge Online; tanggal; kartu "HARI KERJA" "Halo, X!"; kartu "Absensi hari ini" (jam live WIB, shift, lokasi, tombol "Absen masuk"); "Jadwal minggu ini"; "Riwayat terbaru" + "Lihat semua absensi" |
| Riwayat | Daftar absensi |
| Jadwal | Jadwal shift |
| Modal izin | "Siapkan akses absensi": Kamera (untuk foto) + Lokasi (untuk titik kehadiran), "Siapkan izin" / "Nanti saja", catatan "Tidak ada foto atau lokasi yang disimpan" |

## 4. Token desain

- Font acuan: DM Sans / DM Bold / Space Bold (deployment), ikon feather.
- Brand dari konteks panel: biru `#2f6fed`, navy `#15233f`, kanvas `#e8eef8`.
- Warna yang muncul di render: `#3158ed`, `#4665db`, `#d9e4f1`, `#f2f6fc`, teks `#282a29`.
- `apps/absensi/src/theme.ts` saat ini: navy `#0B1536`, blue `#013EFB`, bg `#F5F8FF` → diselaraskan ke palet acuan, dipertahankan satu sumber token.

## 5. Arsitektur implementasi

- Tetap Expo/React Native (keputusan pemilik), satu kode Android+iOS.
- Reuse: `src/lib/supabase.ts`, `src/lib/api.ts`, `src/types.ts`, logika check-in/out yang ada.
- Ganti presentasi: `LoginScreen`, `MainScreen` (header/nav baru: Beranda, Riwayat, Jadwal), `TodayTab` → Beranda, `RecapTab` → Riwayat, `ScheduleTab` → Jadwal.
- Tambah: `IntroScreen` (disimpan di AsyncStorage), `PermissionModal` (expo-camera, expo-location - dependency baru butuh persetujuan), toggle tema (ringan: satu `theme.ts`).
- Tanpa dependency baru selain kamera/lokasi.

## 6. Fase

1. Token + kerangka header/nav + Beranda statis (jam live, shift, tombol).
2. Riwayat + Jadwal memakai data lama.
3. Intro + modal izin (kamera + lokasi).
4. QA: `tsc --noEmit`, `expo export --platform web`, screenshot per layar 390x844 & 1366x768, bandingkan dengan acuan.

## 8. Keputusan pemilik untuk implementasi

- Kamera **dan** GPS dipakai (berbeda dari PRD MVP lama yang melarang selfie/GPS; PRD harus diperbarui).
- **Foto absensi wajib** untuk check-in (bukan opsional).
- **Lokasi GPS diatur pemilik di Panel Merchant**: titik outlet + radius yang diizinkan; app absensi menolak check-in di luar radius dan mencatat titik kehadiran.
- Data memakai proyek Supabase repo ini (`.env.local` yang sudah ada), bukan proyek deployment acuan.
- **Light mode saja**; toggle tema tidak diimplementasikan di MVP.
- Stack Expo (A), Android+iOS.
- Akun karyawan dibuat pemilik di panel admin, bukan daftar mandiri.

Kontrak teknis yang masih perlu diputuskan sebelum wiring: bucket penyimpanan foto, kolom `photo_path`/`lat`/`lng`/`distance_m` di `attendance_events`, validasi radius di server (bukan hanya klien), dan cara pemilik mengisi koordinat (input manual atau "pakai lokasi saat ini" di panel).
