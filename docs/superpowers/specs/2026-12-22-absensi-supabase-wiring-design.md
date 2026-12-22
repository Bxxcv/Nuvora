# Design: Wiring Absensi ke Supabase Nuvora

Tanggal: 22 Des 2026 · Status: rencana (belum diimplementasikan)
Konteks: `apps/absensi` kini memakai UI/UX acuan Ruang Karyawan, tetapi data masih demo lokal.

## Temuan peta kode

| # | Lokasi | Isi |
|---|---|---|
| 1 | `App.tsx:766-769` | Identitas demo: `[name,N]=useState("Arya Pratama")`, `avatarId`/`draftAvatar`="arya"; preset di `components/Art.tsx:99` |
| 2 | `App.tsx:795-810, 1228-1245` | Nama/avatar ditimpa dari AsyncStorage `nuvora.name`/`nuvora.avatar` |
| 3 | `screens/Workspace.tsx:49-60` | Hanya menerima prop `name` (dipakai Hero) |
| 4 | `App.tsx:1359` + `Application.init()` 791 | Titik masuk yang harus menjadi gate sesi |
| 5 | `api/v2/absensi/[resource].js` `handleProfil` → RPC `absensi_profil` | Profil server sudah tersedia; tipe `Profile` di `src/types.ts` |
| 6 | `src/lib/supabase.ts`, `src/screens/LoginScreen.tsx:103`, `src/lib/api.ts` | Kode login/sesi lama sudah ada tapi tidak dipakai (App.tsx yang berjalan) |
| 7 | `lib/store.ts`, `lib/store.web.ts`, `lib/sync.ts` | Data lokal tanpa scoping user; sync POST tanpa Authorization padahal API v2 wajib Bearer (`requireAuthUser`) |

## Langkah implementasi

1. Gate sesi di `App.tsx`: jika `supabase.auth.getSession()` kosong, tampilkan layar login (pakai komponen UI acuan); jika ada, lanjut.
2. Ganti sumber nama/avatar: `profiles` (via RPC `absensi_profil`) mengisi `name`/`avatarId`; hapus ketergantungan AsyncStorage untuk identitas.
3. Scoping data lokal per `auth.uid()` di `store.ts`/`store.web.ts` (key IndexedDB/SQLite diberi prefix user) agar riwayat antar akun tidak tercampur.
4. Tambahkan `Authorization: Bearer <access_token>` di `lib/sync.ts`.
5. Foto wajib + GPS saat check-in: `expo-camera`, `expo-location`, unggah ke bucket `absensi-fotos` path `<tenant_id>/<employee_id>/<tanggal>-<arah>-<ts>.jpg`, isi `photo_path`, `lat`, `lng`, `distance_m` di `attendance_events`.
6. Radius outlet: baca koordinat dari data outlet/settings; bila belum ada, tandai `PENDING_OWNER_DECISION` (jangan buat tabel baru).
7. Hapus pemakaian `server/database.cjs`/`DATABASE_URL` dari runtime (file tetap disimpan).
8. Hapus `apps/absensi/src/` lama setelah langkah 1-4 stabil.

## Verifikasi

- `../../node_modules/.bin/tsc --noEmit` (TS 6 lokal korup; TS 5.9 root dipakai).
- `npx expo export --platform web` lalu Playwright: login akun demo, check-in tanpa foto harus ditolak, dengan foto tersimpan + stok/kehadiran tercatat.
- Uji di perangkat nyata untuk kamera/GPS.

## Risiko

- Dua implementasi paralel (App.tsx demo vs src/ lama) rawan salah file.
- Data lokal lama tidak ter-scope → wajib migrasi/prefix.
- Kamera/GPS tidak bisa diuji di mesin headless ini.
