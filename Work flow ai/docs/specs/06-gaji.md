# Gaji (Pro)

## Per karyawan (halaman detail di panel, bisa disalin)
Jenis: harian/mingguan/bulanan + nominal. Periode bayar: mingguan/dua mingguan/bulanan. Telat: tanpa potongan / per kejadian / per menit / per kelipatan menit. Toleransi (menit, bawaan 0). Maks potongan per hari (opsional). Tidak masuk (mingguan/bulanan): tanpa potongan atau nominal per hari. Uang makan per hari hadir. Tambahan/potongan rutin bebas. Semua potongan mati sampai diisi. Tanpa penyusun rumus. Lembur = tambahan manual.

## Alur
Pilih periode -> draf per karyawan (rincian harian) -> data bermasalah (belum check-out, izin belum diputuskan) menahan persetujuan -> penyesuaian dengan alasan -> Setujui (terkunci; koreksi ke periode berikut) -> Tandai dibayar (laci = kas keluar, atau uang pemilik).

## Aturan
Telat dihitung dari jam jadwal setelah toleransi. Hanya pemilik melihat semua; karyawan melihat slip sendiri di app absensi. Perubahan setelan tidak mengubah slip lama. Gaji disetujui masuk biaya sekali. Butuh internet. Aturan ketenagakerjaan soal potongan telat belum diperiksa.

## Tes
- [ ] Harian 60.000, makan 10.000, telat 5.000/kejadian, toleransi 10, hadir 6, sekali telat 20 menit = 415.000
- [ ] Telat 10 menit dengan toleransi 10: tidak dipotong
- [ ] Tanpa check-out menahan persetujuan
- [ ] Ubah nominal tidak mengubah slip
- [ ] RPC slip orang lain ditolak
- [ ] Gaji tidak dihitung dua kali di laba
