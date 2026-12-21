# Absensi Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replikasi UI App Absensi acuan (design doc `docs/superpowers/specs/2026-12-21-absensi-redesign-design.md`) ke `apps/absensi` tanpa mengubah aturan bisnis yang ada.

**Architecture:** Tetap Expo/React Native; ganti presentasi (header/nav, tab, Beranda statis) sambil memakai data & logika check-in/out yang sudah ada (`apiFetch`/`apiPost`, satu check-in/check-out per jadwal). Penambahan: IntroScreen (AsyncStorage), PermissionModal (kamera/lokasi), dependensi `expo-camera` + `expo-location` (SDK 58).

**Tech Stack:** Expo ~58, React Native, TypeScript, react-native-web untuk verifikasi export.

**Spec:** `docs/superpowers/specs/2026-12-21-absensi-redesign-design.md`

## Global Constraints

- Akses data lewat `/api/v2/*`; tidak ada CRUD legacy/service-role di klien.
- Idempotency & aturan absensi (satu check-in/check-out per jadwal, QRIS/stok tidak terkait) tidak berubah.
- RLS tidak disentuh.
- Tema: light mode saja, tanpa toggle tema (keputusan pemilik).
- Profil di header memakai data profil asli (keputusan user).
- Error format kode baku (LOGIN-01, SYNC-01, dll) tidak berubah.

## Review Focus

- Sesi belum ada (intro belum dilintasi) → tampilkan IntroScreen dulu, abaikan saat sudah dilihat.
- Refresh saat jam live berubah → clock WIB diperbarui tiap detik, tanpa reload data.
- Check-in dulu tanpa check-out → tombol "Absen masuk" hanya aktif untuk shift aktif tanpa check-in.
- Tab yang tidak punya data → tampilkan empty state, bukan blank.
- Web export tanpa expo-camera/expo-location aktif → modal izin tetap tampil, tombol izin tidak crash.

---

### Task 1: Dependensi + tema

**Files:**
- Modify: `apps/absensi/package.json`
- Modify: `apps/absensi/src/theme.ts`

**Interfaces:**
- Produces: `colors` token baru (navy `#15233F`, blue `#2F6FED`, bg `#e8eef8`, card `#FFFFFF`, border `#D9E4F1`, muted `#526082`, text `#282A29`).

- [ ] `npm install expo-camera@~58 expo-location@~58` di `apps/absensi`
- [ ] Perbarui `theme.ts` ke palet acuan (satu sumber token), pertahankan `statusMeta`.
- [ ] Verifikasi: `cd apps/absensi && npx tsc --noEmit`

### Task 2: IntroScreen + AsyncStorage

**Files:**
- Create: `apps/absensi/src/screens/IntroScreen.tsx`
- Modify: `apps/absensi/App.tsx`
- Create (aset): `apps/absensi/assets/nubi-wave.webp`, `apps/absensi/assets/nuvora-mark.png` (dari inventaris `/tmp/opencode/nuvora-qa/arcada/`)

**Interfaces:**
- Produces: `IntroScreen` props `{ onDone: () => void }`; key AsyncStorage `absensi_intro_seen`.

- [ ] Buat IntroScreen: ilustrasi Nubi, "Halo!", "RUANG KARYAWAN", logo Nuvora, "Selamat datang di ruang kerjamu.", tombol "Lewati intro".
- [ ] `App.tsx`: sebelum render LoginScreen/MainScreen, jika flag belum ada tampilkan IntroScreen; set flag pada "Lewiki intro".

### Task 3: Header/nav + tab baru

**Files:**
- Modify: `apps/absensi/src/screens/MainScreen.tsx`

**Interfaces:**
- Produces: tab `Beranda | Riwayat | Jadwal`; header: logo Nuvora, notifikasi (ikon bintang/bell + titik), profil dari `profile`.

- [ ] Header: logo asset Nuvora; tab baru; notifikasi bintang dengan titik kuning; profil `{nama}` + label per role; pertahankan logout.

### Task 4: Beranda (TodayTab) + Riwayat + Jadwal

**Files:**
- Modify: `apps/absensi/src/screens/TodayTab.tsx`
- Modify: `apps/absensi/src/screens/RecapTab.tsx`
- Modify: `apps/absensi/src/screens/ScheduleTab.tsx` (label UI)

**Interfaces:**
- Produces: Beranda berisi kartu "HARI KERJA" ("Selamat bekerja hari ini."), kartu "Absensi hari ini" (status, jam live WIB `HH:MM:SS`, shift dari jadwal hari ini, tombol "Absen masuk"), "Jadwal minggu ini", "Riwayat terbaru" + "Lihat semua absensi".

- [ ] TodayTab: greeting "Halo, {nama}!", kartu HARI KERJA, kartu Absensi hari ini dengan clock interval (Asia/Jakarta), shift dari jadwal hari ini, tombol "Absen masuk" memanggil check-in existing.
- [ ] Tab label "Riwayat" untuk RecapTab; Jadwal tetap.

### Task 5: PermissionModal

**Files:**
- Create: `apps/absensi/src/components/PermissionModal.tsx`

**Interfaces:**
- Produces: modal dengan teks dari design ("Siapkan akses absensi", Kamera "Untuk foto saat absen.", Lokasi "Untuk mencatat titik kehadiran.", "Tidak ada foto atau lokasi yang disimpan."), tombol "Siapkan izin" / "Nanti saja".

- [ ] Buat modal; "Nanti saja" menutup; "Siapkan izin" meminta izin kamera/lokasi hanya di native (Platform guard), web tetap menampilkan modal tanpa request.

### Task 6: PRD

**Files:**
- Modify: `docs/PRD.md`

- [ ] Perbarui catatan absensi: kamera dan GPS/keterbatasan lokasi dibenarkan sesuai desain.

### Task 7: Verifikasi

- [ ] `cd apps/absensi && npx tsc --noEmit`
- [ ] `cd apps/absensi && npx expo export --platform web`
- [ ] Screenshot per layar (intro, beranda, riwayat, jadwal, modal izin) via Playwright vs PNG acuan.
