# Login, Error, dan Alur Lanjutan Implementation Plan

> **Status 20 Des 2026:** rencana historis; implementasi aktual tidak memakai lapisan `/api/v2/*` (web memakai Supabase JS + RPC ber-RLS, admin memakai `/api/admin`). Yang sudah ada: error tiga bagian + kode, guard akses/suspend/maintenance, menu per role, permission admin, reset password. Belum ada: sesi tunggal untuk login baru pengguna tenant, kunci 5 menit untuk pengguna tenant, verifikasi E2E semua alur. Status terkini: `STATUS.md` dan `docs/FITUR.md`.

> **Untuk agent:** kerjakan task berurutan, satu task satu commit. Centang `- [ ]` saat selesai. Klaim PASS hanya dengan output perintah atau link run CI; tanpa bukti tulis "belum diverifikasi".

**Goal:** Pemilik dan karyawan awam bisa login tanpa terkunci, selalu tahu apa yang gagal dan langkah berikutnya, dan hanya melihat menu yang diizinkan.

**Architecture:** Server (`/api/v2/*`) jadi satu-satunya penentu sesi, kunci sementara, dan izin. Semua error server memakai satu kontrak `{code, title, cause, actions[]}` yang dirender satu komponen klien yang sama di POS, absensi, dan panel.

**Tech Stack:** PostgreSQL/Supabase (fondasi F2), TypeScript. Test runner dan struktur folder: ikuti repo (dipastikan di Task 0).

**Spec:** PRD Nuvora v3.0 §4 dan §17 (simpan di `docs/PRD.md`).

## Global Constraints

- Migration F2 yang ada tidak diedit; perubahan skema lewat migration baru di `supabase/migrations/`.
- Semua akses lewat `/api/v2/*`; dilarang CRUD legacy dengan service-role key.
- Tidak membaca, menampilkan, atau menulis secret ke log/prompt/commit.
- Kerja di branch baru dari HEAD F2; tidak merge, tidak ubah PR #2.
- Keputusan Farid (15 Des 2026): frontend yang ada boleh diubah untuk pesan error, tombol lanjutan, dan menu per role. Pembekuan frontend dari tugas database sebelumnya tidak berlaku di sini.
- Kode error baku: `LOGIN-01` PIN/password salah, `LOGIN-02` akun terkunci sementara, `LOGIN-03` sesi ditutup karena login di perangkat lain, `SYS-00` kegagalan tak dikenal.
- Kunci sementara: 5 kali salah berturut-turut, kunci 5 menit (konstanta di satu tempat).

## Review Focus

- Dua login bersamaan di dua perangkat: tepat satu sesi tersisa aktif.
- Penjualan POS yang antre offline saat sesinya ditutup: tidak hilang, tersinkron setelah login ulang.
- Penghitung salah PIN tidak reset oleh login perangkat lain yang berhasil pada akun berbeda.
- Pasang ulang di perangkat yang sama: dianggap sesi baru, tidak terkunci.
- Error tak dikenal dari server: tetap tampil dengan `SYS-00` dan tombol, tidak layar kosong.

---

### Task 0: Audit alur yang ada (tanpa mengubah kode)

**Files:**
- Create: `docs/AUDIT-login.md`

**Interfaces:**
- Produces: tabel `fungsi/file → tanggung jawab` untuk sesi, login, kunci IP, pengecekan izin, pembuatan error server, dan penanganan error klien.

- [ ] **Step 1:** Telusuri dan catat path persis: pembuatan sesi, validasi sesi, aturan kunci sesi/IP, tempat izin dicek, tempat error dibentuk, tempat klien menampilkan error.
- [ ] **Step 2:** Reproduksi masalah Windows (login, uninstall, pasang ulang, login) dan catat respons server persis. Bila tak bisa dijalankan, tulis "belum diverifikasi" dan langkahnya.
- [ ] **Step 3:** Commit `docs: audit alur login`.

Selesai jika: file memuat path nyata untuk keenam hal di atas dan penyebab akun terkunci (atau "belum diverifikasi").

### Task 1: Satu sesi per akun, login baru menggantikan

**Files:**
- Modify: berkas sesi/login hasil Task 0
- Test: test sesi pada folder test repo

**Interfaces:**
- Produces: `createSession(accountId, deviceId) -> {sessionId}` dan `validateSession(sessionId) -> {ok:true} | {ok:false, code:'LOGIN-03'}`.

- [ ] **Step 1:** Tulis test `login_kedua_menutup_sesi_pertama`: login dua kali pada akun yang sama, sesi pertama menghasilkan `LOGIN-03`, sesi kedua `ok:true`.
- [ ] **Step 2:** Jalankan, pastikan gagal.
- [ ] **Step 3:** Implementasikan penutupan sesi lama di dalam satu transaksi dengan pembuatan sesi baru (mencegah dua login bersamaan sama-sama aktif).
- [ ] **Step 4:** Tambah test `login_bersamaan_menyisakan_satu_sesi`; jalankan, pastikan lulus.
- [ ] **Step 5:** Commit `feat(auth): satu sesi aktif per akun`.

### Task 2: Hapus kunci IP

**Files:**
- Modify: berkas aturan kunci IP hasil Task 0
- Test: test login

- [ ] **Step 1:** Test `login_dari_ip_berbeda_berhasil` dan `pasang_ulang_device_baru_berhasil`; jalankan, pastikan gagal.
- [ ] **Step 2:** Hapus pengecekan IP dari alur login. Jangan melonggarkan pemeriksaan kredensial atau izin.
- [ ] **Step 3:** Jalankan semua test auth, pastikan lulus.
- [ ] **Step 4:** Commit `fix(auth): hapus kunci IP`.

### Task 3: Kunci sementara setelah salah berulang

**Files:**
- Create: migration baru untuk penghitung percobaan (jika belum ada)
- Modify: berkas login
- Test: test login

**Interfaces:**
- Produces: `LOCKOUT_MAX_ATTEMPTS = 5`, `LOCKOUT_MINUTES = 5`; respons `LOGIN-01` untuk salah, `LOGIN-02` saat terkunci.

- [ ] **Step 1:** Test: lima kali salah menghasilkan `LOGIN-02` pada percobaan berikutnya, meski kredensial benar; setelah 5 menit (waktu dimajukan di test) login benar berhasil; login berhasil mereset hitungan.
- [ ] **Step 2:** Jalankan, pastikan gagal.
- [ ] **Step 3:** Implementasikan hitungan per akun di sisi server. Waktu diambil dari server, bukan klien.
- [ ] **Step 4:** Jalankan test, pastikan lulus.
- [ ] **Step 5:** Commit `feat(auth): kunci sementara 5 menit`.

### Task 4: Kontrak error server

**Files:**
- Create: peta error terpusat (nama file mengikuti pola repo)
- Modify: handler `/api/v2/*` yang membentuk error
- Test: test peta error

**Interfaces:**
- Produces: `type AppError = { code: string; title: string; cause: string; actions: {label: string; action: string}[] }` dan `toAppError(e: unknown) -> AppError`.

- [ ] **Step 1:** Test `setiap_kode_punya_title_cause_dan_minimal_satu_action` untuk semua kode baku; test `error_tak_dikenal_menjadi_SYS-00_dengan_tombol`.
- [ ] **Step 2:** Jalankan, pastikan gagal.
- [ ] **Step 3:** Implementasikan peta dan `toAppError`. Teks dalam bahasa sehari-hari; tanpa stack trace, query, atau nama tabel di respons.
- [ ] **Step 4:** Arahkan handler login ke `toAppError`; jalankan test, pastikan lulus.
- [ ] **Step 5:** Commit `feat(api): kontrak error terstruktur`.

### Task 5: Komponen error dan "Selanjutnya" di klien

**Files:**
- Create: komponen `ErrorPanel` dan `SuccessNext` bersama untuk POS, absensi, panel
- Modify: layar login tiap aplikasi
- Test: test komponen

**Interfaces:**
- Consumes: `AppError` dari Task 4.
- Produces: `ErrorPanel({error: AppError})` menampilkan title, cause, tombol dari `actions`, dan kode; `SuccessNext({label, onNext})`.

- [ ] **Step 1:** Test: `ErrorPanel` merender ketiga bagian dan kode untuk `LOGIN-02`; untuk `SYS-00` tetap ada minimal satu tombol; `LOGIN-03` di layar sesi lama menampilkan pesan penutupan.
- [ ] **Step 2:** Jalankan, pastikan gagal.
- [ ] **Step 3:** Implementasikan komponen dan pasang di layar login; tanpa dependency baru.
- [ ] **Step 4:** Jalankan test dan build, pastikan lulus.
- [ ] **Step 5:** Commit `feat(ui): panel error dan tombol selanjutnya`.

### Task 6: Role sederhana dan menu sesuai izin

**Files:**
- Modify: pengecekan izin sisi server dan definisi menu
- Create: `docs/glossary-id.md` (istilah sehari-hari: kas shift = "uang di laci", stok minimum = "barang hampir habis")
- Test: test izin

**Interfaces:**
- Produces: `menuFor(permissions: string[]) -> MenuItem[]`.

- [ ] **Step 1:** Test: karyawan tanpa izin refund tidak mendapat menu refund dan endpoint refund menjawab ditolak dengan `AppError`; pemilik mendapat semua menu.
- [ ] **Step 2:** Jalankan, pastikan gagal.
- [ ] **Step 3:** Implementasikan `menuFor` dan pastikan server tetap memeriksa izin (menu hanya tampilan). Role tampil hanya Pemilik dan Karyawan; manager/kasir/dapur/team leader jadi paket izin.
- [ ] **Step 4:** Jalankan test izin, pastikan lulus.
- [ ] **Step 5:** Commit `feat(role): dua role dengan paket izin`.

### Task 7: Pemberitahuan login perangkat baru

**Files:**
- Modify: berkas login; Test: test login

- [ ] **Step 1:** Test: login dari `deviceId` baru membuat satu catatan notifikasi untuk pemilik; `deviceId` yang sama tidak membuat duplikat.
- [ ] **Step 2:** Jalankan, pastikan gagal; implementasikan catatan notifikasi (tampilannya menyusul).
- [ ] **Step 3:** Jalankan test, pastikan lulus; commit `feat(auth): notifikasi perangkat baru`.

---

**Laporan akhir tiap task (maks 6 baris):** Hasil, Berubah, Bukti, Risiko/dilewati, Butuh keputusan, Langkah berikut.
