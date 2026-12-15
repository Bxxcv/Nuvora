# Catatan hardening POC — M0

Dokumen ini mencatat batas POC Tauri/SQLite dan rekomendasi sebelum kode dipakai di produk.
Bukan persetujuan produksi.

## 1. CSP eksplisit

POC memakai `"csp": null`, artinya tidak ada Content Security Policy. Untuk produk, CSP harus
eksplisit dan diuji, bukan dibiarkan null.

Titik awal yang disarankan untuk Tauri 2 (sesuaikan setelah API runtime diputuskan):

```json
"security": {
  "csp": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: asset: http://asset.localhost; connect-src 'self' https://<API_HOST>; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
}
```

Catatan:

- `connect-src` harus berisi host API final; jangan memakai wildcard.
- `asset:` dan `http://asset.localhost` mengikuti kebutuhan asset protocol Tauri; verifikasi
  ulang terhadap versi Tauri yang dipakai saat implementasi.
- Hindari `'unsafe-inline'` dan `'unsafe-eval'`. Frontend POC memakai file JS/CSS terpisah,
  jadi tidak membutuhkannya; uji ulang setelah integrasi.
- CSP di development bisa berbeda (dev server). Pisahkan konfigurasi dev/produksi dan uji
  build release, bukan hanya `tauri dev`.
- `frame-ancestors` tidak selalu efektif lewat meta tag; untuk desktop tidak ada framing web,
  tetapi tetap jangan longgarkan tanpa alasan.

## 2. Packaging dan distribusi

POC memakai `bundle.active: false`; belum ada installer. Packaging adalah pekerjaan terpisah:

- Ikon lengkap per platform, identifier final, dan metadata aplikasi.
- Windows: installer (NSIS/MSI), signing certificate, test install/uninstall/upgrade.
- macOS: signing + notarization, test Gatekeeper.
- Linux: AppImage/deb/rpm, test dependency WebKitGTK di distro target.
- Updater: signing key, rollout/rollback, test update dari versi lama.
- CI matrix Windows/macOS/Linux + smoke test artifact, bukan hanya compile.
- Data lokal harus bertahan saat upgrade; uji migrasi schema dan backup sebelum upgrade.

Jangan memakai konfigurasi POC sebagai konfigurasi rilis.

## 3. Jangan pakai POC sebagai produksi

Sebelum produksi, minimal perlu:

- Desain migration schema lokal + versioning dan rollback.
- Backup/recovery lokal dan prosedur korupsi database.
- Enkripsi at-rest dan manajemen kunci (SQLCipher atau setara) — keputusan pending.
- Tenant/auth/izin di server, RLS per tenant, dan uji lintas tenant.
- API runtime final, TLS, rate limit, audit log, metrics.
- Penanganan konflik sync dengan UI `needs_review`, bukan overwrite.
- Idempotency end-to-end termasuk retry, timeout, dan respons hilang di server nyata.
- Printer thermal per model/OS dan strategi cetak ulang.
- Uji lintas OS, lifecycle, dan beban data besar.
- Review keamanan sebelum menyimpan data bisnis nyata.

Engine sync spike ini bisa menjadi bahan implementasi, tetapi bukan kode produksi.

## 4. PENDING_OWNER_DECISION

- API runtime: Supabase Edge Functions vs service TypeScript/Node.
- Kebijakan offline auth, sesi revoked, dan cache izin/katalog.
- QRIS manual saat POS offline.
- Offline multi-device lewat LAN/local hub.
- Enkripsi lokal dan kebijakan backup/recovery.
- Model/SKU printer target dan metode koneksi yang dibeli.
- Pilot vertical pertama untuk acceptance test.
