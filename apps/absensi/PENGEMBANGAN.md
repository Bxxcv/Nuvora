# Panduan pengembangan Absensi

Dokumen ini mengikuti implementasi di `apps/absensi`, bukan catatan demo lama. Untuk aturan produk, baca `../../AGENTS.md` dan `../../docs/specs/`; untuk status tes lihat `../../STATUS.md` beserta tanggal buktinya.

## Entry point dan navigasi

- Expo SDK dan script aktif tercatat di `package.json`.
- `index.ts` mendaftarkan `App.tsx` sebagai root aplikasi.
- `App.tsx` memakai React Navigation (`NavigationContainer` dan bottom tabs); layar utama ada di `screens/`.
- Komponen dan penyimpanan lokal berada di `components/`, `lib/`, dan `src/lib/`. Ikuti struktur yang sudah dipakai; jangan mengasumsikan struktur Expo Router.

## Perintah

Jalankan dari folder `apps/absensi`:

```bash
npm run start
npm run web
npm run typecheck
npm run build:web
```

`npm run build` mengekspor platform native/web dan menjalankan `scripts/finalize.cjs`; build perangkat fisik tetap perlu diverifikasi terpisah. Tidak ada script `lint` di `package.json` saat audit ini.

## Data dan sinkronisasi

- Integrasi API klien ada di `src/lib/api.ts`; endpoint server ada di `api/v2/absensi/[resource].js`.
- Implementasi storage dan sync ada di `lib/store.ts`, `lib/store.web.ts`, dan `lib/sync.ts`.
- Jangan menyatakan tes backend, native, kamera, atau GPS lulus tanpa bukti baru dari perintah atau perangkat yang relevan.

## Dependensi dan perubahan Expo

Periksa versi `expo` pada `package.json` sebelum mengubah API Expo/React Native. Gunakan dokumentasi Expo yang cocok dengan versi terpasang dan pola lokal yang ada. Jangan menambah dependency atau mengganti navigasi tanpa permintaan yang jelas.
