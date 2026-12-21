# Usulan: Desain Ulang App Absensi

Tanggal: 21 Des 2026 · Status: usulan, `PENDING_OWNER_DECISION`

## 1. Kenapa terasa berat

- Yang berat adalah tooling dev, bukan app: Metro/Expo CLI me-watch ratusan ribu file; di mesin ini batas inotify sistem menolak (`ENOSPC ... file watchers`), dan limit tidak bisa dinaikkan (permission denied).
- Hasil build produksi justru kecil: `expo export --platform web` hanya menghasilkan `dist/index.html` (1,2 KB) + `metadata.json`.
- Jadi "berat" = pengalaman mengembangkan, bukan pengalaman karyawan memakai.

## 2. Fitur yang ada sekarang (ada di repo)

| Fitur | Status | Catatan |
|---|---|---|
| Login akun karyawan (email + kata sandi) | Ada | Tidak ada layar daftar; akun dibuat pemilik di panel |
| Today: jadwal saya hari ini, check-in, check-out | Ada (H2) | Satu check-in dan satu check-out per jadwal |
| Jadwal: buat, ubah, batal (team leader) | Ada (H1) | Histori jadwal tersimpan |
| Rekap kehadiran saya / tim | Ada (H3) | Rentang maksimal 366 hari |
| Capability Supervisor Absensi | Ada | Diberi/dicabut pemilik |
| Shift kas POS butuh check-in (H4) | Belum | Ditunda di STATUS.md |
| Foto absensi / GPS | Tidak ada | PRD MVP: tanpa selfie/GPS (UU PDP); keputusan pemilik pending |
| Mode offline | Tidak ada | Perlu antrean lokal |

## 3. Fitur yang diusulkan untuk versi baru

Wajib (MVP):
- Login karyawan, lupa sandi lewat pemilik.
- Layar hari ini: jadwal, tombol Masuk kerja / Selesai kerja, status jelas (`Belum check-in`, `Check-in berhasil`).
- Jadwal: lihat sendiri, buat/ubah/batal oleh team leader/supervisor.
- Rekap hadir, telat, total jam kerja; filter tanggal.
- Sesi aman: satu sesi aktif, pesan error tiga bagian + kode.
- Shift kas terhubung (H4).

Usulan lanjutan (butuh keputusan):
- Foto absensi (kamera) + pilihan radius lokasi → bertentangan dengan PRD "tanpa selfie/GPS"; butuh update PRD + analisis privasi.
- Antrean offline (check-in tetap tercatat saat sinyal jelek).
- Notifikasi/reminder jadwal.
- Pengajuan izin/cuti.

## 4. Pilihan teknologi

| Opsi | Kelebihan | Kekurangan | Cocok bila |
|---|---|---|---|
| **A. Expo / React Native (sekarang), desain ulang UI** | Satu bahasa TypeScript dengan POS/panel/landing; Android+iOS; kamera mudah (`expo-camera`); OTA update; tim sudah punya kode | Tooling dev berat di mesin ini; APK lebih besar dari native | Ingin cepat, konsisten dengan ekosistem, dan dua platform |
| **B. Kotlin/Java native Android (APK)** | APK paling kecil, performa terbaik, kamera/lokasi/background paling andal | Hanya Android (iOS tertinggal); kode baru dari nol; logika tidak bisa dibagi dengan web | Prioritas Android-only dan aplikasi seringan mungkin |
| **C. Flutter (Dart)** | Cross-platform, UI cepat dan konsisten, animasi bagus | Ekosistem baru di proyek ini; SDK Flutter besar, belum terpasang di mesin; tidak berbagi TypeScript | Ingin UI kaya di Android+iOS tanpa menulis dua kali |
| **D. Rust (iced/egui/Tauri mobile)** | Ringan, cepat, aman memori | Paling banyak kerja untuk kebutuhan sederhana ini; PRD hanya memakai Rust sebagai cangkang Tauri; UI form/kamera lebih repot | Ada alasan khusus performa/keamanan |

Catatan: APK bukan berarti native. APK bisa dihasilkan Expo (A), Kotlin (B), Flutter (C), atau Tauri (D).

## 5. Rekomendasi

**A** dulu: tulis ulang tampilan (desain, navigasi, aksesibilitas) di Expo yang sudah ada, karena fitur H1-H3 dan identitas Supabase sudah jalan dan semua produk lain TypeScript. Pindah ke **B** hanya kalau kamu memutuskan Android-only dan APK kecil adalah tujuan utama; **C** kalau mau cross-platform dengan UI baru total; **D** tidak saya sarankan.

## 6. PENDING_OWNER_DECISION

- Stack final: A, B, C, atau D?
- Android saja atau Android+iOS?
- Foto absensi: ya atau tetap tanpa selfie/GPS?
- Mode offline diperlukan sekarang?
