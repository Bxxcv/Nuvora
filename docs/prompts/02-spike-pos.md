# Prompt 02: Spike POS (cetak struk + offline)

> **Status 20 Des 2026:** arsip prompt; aplikasi web saat ini belum memiliki antrean offline atau cetak printer thermal nyata. Lihat `STATUS.md`.

Spike = percobaan buangan. Hasilnya tidak dipakai langsung; keputusan lanjut kembali ke pemilik. Tempel blok utuh; lampirkan `AGENTS.md` dan `docs/PRD.md` (bagian 3, 7, 8).

```
ROLE: Engineer lintas platform (Tauri 2, TypeScript, SQLite/penyimpanan lokal).

KONTEKS: Nuvora POS harus jalan offline di Windows dan Android (lalu macOS, Linux, iOS) dari satu kode. Dua risiko terbesar belum terbukti: (1) mencetak struk ke printer thermal, (2) antrean transaksi offline yang tersinkron tanpa dobel.

TUGAS: Buat spike di folder spikes/pos-offline (label THROWAWAY di README-nya):
1. Aplikasi Tauri 2 minimal dengan satu layar: daftar 5 produk, tombol "Bayar tunai", antrean lokal.
2. Penyimpanan lokal + outbox; setiap transaksi punya idempotency key; tombol "Sinkronkan" mengirim ke endpoint tiruan dua kali dan hasilnya tetap satu transaksi.
3. Cetak struk teks ke printer thermal (ESC/POS): Android via Bluetooth, desktop via USB/serial atau LAN. Dokumentasikan opsi yang dipakai beserta versinya.
4. GitHub Actions yang membuat artefak untuk Windows, Linux, Android (macOS dan iOS dicoba; bila gagal, catat alasannya).

BATASAN: Jangan menyentuh kode produk atau migration. Tanpa secret. Dependency baru boleh, catat alasan dan versi. Jangan menyatakan "berfungsi" untuk platform yang tidak diuji; tulis "belum diverifikasi".

DONE JIKA:
- docs/SPIKE-POS.md berisi: apa yang berhasil per platform, apa yang gagal dan penyebabnya, opsi cetak terbaik, perkiraan usaha tiap platform.
- Bukti: link run CI dan output; foto/log hasil cetak bila ada printer.

LAPORAN (maks 6 baris): Hasil, Berubah, Bukti, Risiko/dilewati, Butuh keputusan, Langkah berikut.
```

## Inti prompt (untuk Farid, jangan ditempel)
Inti: membuktikan cetak struk dan sinkron offline sebelum POS dibangun penuh. Batasan kritis: spike buangan, tidak menyentuh kode produk. Bukti: run CI dan log cetak.
