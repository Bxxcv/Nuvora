# M0 POC — Tauri 2 + SQLite (THROWAWAY)

Spike buangan untuk membuktikan POS desktop dapat menyimpan transaksi lokal secara persisten.
Bukan POS final; jangan dipakai untuk data bisnis.

## Tujuan

1. Tauri 2 membungkus UI POS sederhana.
2. Transaksi disimpan ke SQLite lokal.
3. Daftar transaksi tampil dan tetap ada setelah aplikasi ditutup/dibuka.
4. Status database lokal terlihat.

## Teknologi

| Bagian | Pilihan | Catatan |
|---|---|---|
| Desktop shell | Tauri 2 | WebView OS, binary Linux/Windows/macOS |
| Backend lokal | Rust + `rusqlite` (`bundled`) | SQLite dikompilasi ikut binary, tanpa server DB |
| Frontend | HTML/CSS/JS vanilla (ES module) | Tanpa framework dan tanpa dependency npm |
| Database | SQLite file di app data dir | Tabel `transactions` |

Tidak ada Supabase, cloud sync, login, role, atau landing page pada spike ini.

## Struktur

```
spikes/m0-tauri-sqlite/
  dist/                    # UI statis (di-embed Tauri)
  src-tauri/               # Rust: command DB + self-test
    src/db.rs              # SQLite schema, insert, list, count
    src/lib.rs             # Tauri commands + setup
    src/main.rs            # entrypoint + mode self-test
    tests/persistence.rs   # test persistence & validasi
  tests/validate.test.mjs  # test validasi frontend (node:test)
```

## Prasyarat Linux (Debian 13)

```
sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev \
  libayatana-appindicator3-dev librsvg2-dev libxdo-dev
```

Rust 1.99 dan gcc/make sudah tersedia di VPS dev.

## Build

```
cd src-tauri
cargo build --release
```

Binary: `src-tauri/target/release/nuvora-poc`.

## Test

```
# 1. Test Rust: persistence lintas koneksi + validasi nominal
cd src-tauri && cargo test

# 2. Test validasi frontend
node --test tests/validate.test.mjs
```

### Bukti persistence lewat binary (restart proses)

Self-test menjalankan binary Tauri yang sama dengan database nyata di direktori uji.
Setiap perintah adalah proses terpisah, jadi ini mensimulasikan tutup/buka aplikasi.

```
export NUVORA_POC_DATA_DIR=/tmp/nuvora-poc-selftest
rm -rf "$NUVORA_POC_DATA_DIR"

./src-tauri/target/release/nuvora-poc --poc-selftest-write   # transaksi 1
./src-tauri/target/release/nuvora-poc --poc-selftest-read    # harus COUNT=1
./src-tauri/target/release/nuvora-poc --poc-selftest-write   # transaksi 2
./src-tauri/target/release/nuvora-poc --poc-selftest-read    # harus COUNT=2
./src-tauri/target/release/nuvora-poc --poc-selftest-invalid # harus INVALID_OK
```

## Jalankan GUI

Lingkungan VPS tidak punya layar fisik. Untuk smoke test:

```
xvfb-run -a ./src-tauri/target/release/nuvora-poc
```

Verifikasi visual (form, tombol, daftar) belum dilakukan tanpa display/desktop.
Jangan mengklaim GUI berjalan hanya dari keberhasilan build.

## Batasan

- Tanpa login, role, shift, printer, dan sinkronisasi cloud.
- Tanpa migration produksi; schema SQLite hanya untuk spike.
- Nominal disimpan sebagai integer rupiah, bukan desimal.
- Kode error `POC-01`/`SYS-00` hanya untuk spike; pemetaan kode produk menyusul.
- Data uji boleh dihapus kapan saja.
