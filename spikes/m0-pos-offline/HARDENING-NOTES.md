# Catatan hardening POC — M0 (Issue #5)

Dokumen ini mencatat batas POC Tauri/SQLite + mock API dan rekomendasi sebelum kode dipakai
di produk. Bukan persetujuan produksi.

## 1. CSP eksplisit

POC ini memakai CSP eksplisit di `src-tauri/tauri.conf.json`:

```json
"security": {
  "csp": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' ipc: http://ipc.localhost; object-src 'none'; base-uri 'self'"
}
```

- Build release diuji di Xvfb Linux: frontend termuat, command Tauri (`invoke`) berjalan, dan
  seluruh skenario E2E lulus.
- `connect-src` hanya mengizinkan origin aplikasi dan IPC Tauri; tidak ada host remote.
- Frontend tidak memakai `'unsafe-inline'`/`'unsafe-eval'`, tidak ada inline script/style, dan
  tidak ada plugin HTTP Tauri.
- Untuk produksi, `connect-src` perlu host API final (tanpa wildcard), verifikasi asset protocol
  Tauri sesuai versi, dan pengujian ulang CSP di semua target OS. `frame-ancestors` tidak selalu
  efektif lewat meta tag; desktop tidak memakai framing web, tetapi jangan longgarkan tanpa alasan.
- Endpoint kontrol mock API (`/__test__/faults`, `/__test__/stats`) hanya untuk test localhost;
  jangan pernah dibawa ke server produksi.

## 2. Batas localhost

- Backend Rust (`client.rs`) menolak semua URL selain `http://127.0.0.1` / `http://localhost`
  sebelum mengubah outbox. Frontend juga memvalidasi URL (`SYNC-04`).
- `localhost` dipetakan ke `127.0.0.1` agar tidak bergantung pada resolusi IPv6.
- Ini adalah pembatasan POC untuk mencegah panggilan remote tak sengaja, **bukan** pengganti
  TLS, auth, atau server-side authorization di produksi.
- Mock API tidak punya auth/RLS/TLS dan menyimpan data hanya di memori. Jangan diekspos ke
  jaringan.

## 3. Packaging dan distribusi

POC memakai `bundle.active: false`; belum ada installer. Packaging adalah pekerjaan terpisah:

- Ikon lengkap per platform, identifier final, dan metadata aplikasi.
- Windows: installer (NSIS/MSI), signing certificate, test install/uninstall/upgrade.
- macOS: signing + notarization, test Gatekeeper.
- Linux: AppImage/deb/rpm, test dependency WebKitGTK di distro target.
- Updater: signing key, rollout/rollback, test update dari versi lama.
- CI matrix Windows/macOS/Linux + smoke test artifact, bukan hanya compile.
- Data lokal harus bertahan saat upgrade; uji migrasi schema dan backup sebelum upgrade.

Jangan memakai konfigurasi POC sebagai konfigurasi rilis.

## 4. Jangan pakai POC sebagai produksi

Sebelum produksi, minimal perlu:

- Desain migration schema lokal + versioning dan rollback.
- Backup/recovery lokal dan prosedur korupsi database.
- Enkripsi at-rest dan manajemen kunci (SQLCipher atau setara) — keputusan pending.
- Tenant/auth/izin di server, RLS per tenant, dan uji lintas tenant.
- API runtime final, TLS, rate limit, audit log, metrics.
- Penanganan konflik sync dengan UI `needs_review` yang punya alur penyelesaian, bukan overwrite.
- Idempotency end-to-end termasuk retry, timeout, dan respons hilang di server nyata.
- Printer thermal per model/OS dan strategi cetak ulang.
- Uji lintas OS, lifecycle, dan beban data besar.
- Review keamanan sebelum menyimpan data bisnis nyata.

Engine outbox/sync POC ini bisa menjadi bahan implementasi, tetapi bukan kode produksi.

## 5. PENDING_OWNER_DECISION

- API runtime: Supabase Edge Functions vs service TypeScript/Node.
- Kebijakan offline auth, sesi revoked, dan cache izin/katalog.
- QRIS manual saat POS offline.
- Offline multi-device lewat LAN/local hub.
- Enkripsi lokal dan kebijakan backup/recovery.
- Model/SKU printer target dan metode koneksi yang dibeli.
- Alur penyelesaian `needs_review` (aktor, aksi, audit trail).
- Pilot vertical pertama untuk acceptance test.
