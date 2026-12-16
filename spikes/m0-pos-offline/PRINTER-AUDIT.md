# Audit printer thermal — M0

Status: **PENDING hardware**. Tidak ada printer fisik, port USB, Bluetooth, atau CUPS di VPS
pengujian. Tidak ada hasil cetak yang diklaim PASS. Printer adalah non-goal Issue #5: POC
Tauri/outbox ini tidak menambahkan driver atau jalur cetak.

## Ringkasan audit

- Printer thermal murah umumnya memakai ESC/POS, tetapi implementasi per vendor/varian berbeda.
  Jangan anggap satu driver cocok untuk semua model.
- Jalur koneksi yang perlu diuji terpisah:
  - **USB**: printer class/USB serial; di Linux bisa lewat CUPS/raw, `usblp`, atau akses langsung.
  - **LAN**: umumnya raw TCP port `9100`; perlu cek manual dan timeout.
  - **Bluetooth**: bisa Serial Port Profile (RFCOMM/virtual COM) atau BLE GATT; perilaku beda
    per OS dan model. Banyak printer murah hanya SPP.
- Tauri/WebView tidak menyediakan API cetak thermal bawaan. `window.print()` bukan jalur yang
  cocok untuk struk, cutter, atau ESC/POS. Perlu transport native per interface.
- Cetak struk bersifat *at-least-once* kecuali ada mekanisme dedup di sisi printer/spooler.
  Retry setelah timeout dapat mencetak struk ganda; ini risiko produk yang belum diselesaikan.
- Karakter Indonesia yang dipakai di struk (huruf Latin dasar, `Rp`, titik/ribuan) harus diuji
  dengan code page printer. Simbol tipografi non-ASCII berisiko mojibake.
- Cutter kertas dan kick-out laci kasir bergantung model; jangan diasumsikan ada.

## Kandidat model untuk pengujian

Ketersediaan dan SKU final **belum diverifikasi**; ini target pengadaan, bukan hasil uji.

| Model | Lebar | Interface kandidat | Catatan |
|---|---|---|---|
| Epson TM-T82X | 80 mm | USB, LAN (tergantung SKU) | ESC/POS, umum di retail; cek varian port |
| Xprinter XP-58IIH | 58 mm | USB; varian Bluetooth | Murah; cek apakah varian yang dibeli punya Bluetooth/cutter |

Minimal dua model di atas dipilih agar lebar 58 mm dan 80 mm terwakili. Model dengan Bluetooth
perlu dipastikan saat pembelian; jika tidak tersedia, baris Bluetooth tetap PENDING.

## Test matrix

Semua baris berstatus **PENDING — hardware tidak tersedia**. Jangan menandai PASS tanpa
perangkat nyata dan bukti.

| Model | Interface | OS | Driver/transport | Kertas | Status | Bukti yang wajib |
|---|---|---|---|---|---|---|
| Epson TM-T82X | USB | Debian 13 | CUPS raw / usblp | 80 mm | PENDING | Foto struk, `lpstat`, versi driver |
| Epson TM-T82X | LAN | Debian 13 | TCP 9100 | 80 mm | PENDING | Foto, log IP/port, test timeout |
| Epson TM-T82X | USB | Windows 11 | Vendor driver + spooler RAW | 80 mm | PENDING | Foto, versi driver, device manager |
| Xprinter XP-58IIH | USB | Debian 13 | CUPS raw / usblp | 58 mm | PENDING | Foto struk, `lpstat` |
| Xprinter XP-58IIH | Bluetooth SPP | Debian 13 | BlueZ RFCOMM | 58 mm | PENDING | Foto, `bluetoothctl`, `/dev/rfcomm*` |
| Xprinter XP-58IIH | USB | Windows 11 | Vendor driver + spooler RAW | 58 mm | PENDING | Foto, versi driver |
| Kedua model | — | macOS | CUPS/vendor | 58/80 mm | PENDING | Butuh mesin macOS |

## Item uji per baris matrix

1. Enumerasi perangkat dan port terdeteksi.
2. Cetak struk uji: nama toko, 2 item, total `Rp15.000`, terima kasih.
3. Karakter Indonesia dan angka ribuan tidak mojibake.
4. Cut kertas (jika ada) dan feed yang cukup.
5. Printer offline/cover terbuka → error jelas, bukan diam.
6. USB dicabut / LAN mati / Bluetooth putus di tengah cetak → status gagal dan langkah retry.
7. Retry setelah timeout → cek apakah struk tercetak ganda.
8. Cetak dari proses aplikasi yang sama setelah restart (bukan hanya dari CLI driver).

## Audit lingkungan VPS (15 Desember 2026)

Perintah dan hasil:

```text
$ . /etc/os-release; echo "$PRETTY_NAME"
Debian GNU/Linux 13 (trixie)

$ command -v lsusb && lsusb
lsusb: tidak ada

$ ls -l /dev/bus/usb
ls: cannot access '/dev/bus/usb': No such file or directory

$ command -v lpstat && lpstat -p -d
lpstat/CUPS: tidak ada

$ command -v bluetoothctl && bluetoothctl list
bluetoothctl: tidak ada

$ command -v rfkill && rfkill list
rfkill: tidak ada

$ ls -l /dev/ttyUSB* /dev/ttyACM* /dev/rfcomm*
ls: cannot access '/dev/ttyUSB*': No such file or directory
ls: cannot access '/dev/ttyACM*': No such file or directory
ls: cannot access '/dev/rfcomm*': No such file or directory
```

Kesimpulan: tidak ada perangkat printer, adapter Bluetooth, atau layanan cetak yang bisa diuji
di VPS. Pengujian fisik harus dilakukan di mesin dengan akses perangkat.

## Definition of Done audit printer (non-goal Issue #5)

- [ ] Minimal dua model printer diuji nyata di OS target.
- [ ] Bukti foto/output, karakter Indonesia, cut, dan retry dicatat.
- [x] Audit jalur USB/LAN/Bluetooth dan matrix pengujian dibuat.
- [ ] Keputusan model/SKU final dan pembelian perangkat.

Status audit printer: **belum terpenuhi** karena hardware tidak tersedia; bukan PASS.
