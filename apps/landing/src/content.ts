import type { SiteContent } from "./types";

export const siteContent: SiteContent = {
  hero: {
    badge: "POS + absensi dalam satu ekosistem",
    title_first: "Bisnis lebih rapi.",
    title_second: "Tumbuh lebih",
    title_accent: "pasti",
    description:
      "Nuvora menyatukan kasir, stok, absensi tim, dan laporan penjualan dalam satu tempat. Dibuat sederhana untuk pedagang UMKM Indonesia.",
  },
  industries: [
    { name: "Warung makan", icon: "restaurant" },
    { name: "Kedai minuman", icon: "coffee" },
    { name: "Toko kelontong", icon: "retail" },
    { name: "Kafe", icon: "coffee" },
    { name: "Katering", icon: "restaurant" },
    { name: "Barber & salon", icon: "salon" },
  ],
  features: [
    {
      id: "pos",
      label: "Point of Sale",
      title: "Kasir cepat, stok tetap akurat.",
      description:
        "Catat penjualan tunai dan QRIS, hitung diskon, dan kurangi stok otomatis setelah pembayaran terverifikasi.",
      tagline: "KASIR YANG TIDAK BIKIN RIBET",
      detail_title: "Layani pelanggan cepat, catat semuanya dengan rapi.",
      detail_description:
        "Transaksi tunai dan QRIS manual dalam satu alur. QRIS yang belum diverifikasi tidak mengurangi stok; stok berkurang setelah kasir memastikan pembayaran sukses.",
      benefits: [
        "Transaksi tunai dan QRIS manual",
        "Diskon persen per produk, dihitung per unit",
        "Stok berbasis catatan yang tidak hilang diam-diam",
        "Struk siap dibagikan lewat WhatsApp",
      ],
    },
    {
      id: "attendance",
      label: "Absensi tim",
      title: "Tim datang, pemilik tahu.",
      description:
        "Atur jadwal shift dan catat kehadiran karyawan tanpa buku catatan. Rekap hadir dan telat tersusun otomatis.",
      tagline: "KEHADIRAN TANPA BUKU CATATAN",
      detail_title: "Tahu siapa bekerja, kapan, dan di outlet mana.",
      detail_description:
        "Satu check-in dan satu check-out per jadwal, dengan banyak shift dalam sehari tetap bisa dicatat. Rekap kehadiran membantu pemilik menghitung jam kerja dengan tenang.",
      benefits: [
        "Jadwal shift manual per karyawan",
        "Check-in dan check-out sesuai jadwal",
        "Rekap hadir dan telat yang konsisten",
        "Riwayat kehadiran tersimpan per karyawan",
      ],
    },
    {
      id: "owner",
      label: "Panel owner",
      title: "Semua angka penting di satu layar.",
      description:
        "Pantau penjualan, transaksi, produk terlaris, dan kehadiran tim. Ekspor laporan CSV tersedia di paket Pro.",
      tagline: "KENDALI PENUH DARI MANA SAJA",
      detail_title: "Keputusan bisnis berdasarkan angka, bukan perkiraan.",
      detail_description:
        "Lihat ringkasan penjualan harian, tren 14 hari terakhir, metode pembayaran yang paling sering dipakai, dan produk yang paling laku. Semua dalam bahasa yang mudah dipahami.",
      benefits: [
        "Ringkasan penjualan dan rata-rata transaksi",
        "Produk terlaris dan riwayat transaksi",
        "Laporan lengkap dengan ekspor CSV di paket Pro",
        "Akses pemilik dan karyawan sesuai peran",
      ],
    },
  ],
  stats: [
    {
      value: 3,
      suffix: "",
      label: "Modul dalam satu ekosistem",
      description: "Kasir, absensi, dan panel pemilik memakai data usaha yang sama.",
    },
    {
      value: 1,
      suffix: "",
      label: "Dasbor untuk pemilik",
      description: "Penjualan dan kehadiran tim terlihat dari satu layar.",
    },
    {
      value: 3,
      suffix: "",
      label: "Pengguna di paket Gratis",
      description: "Cukup untuk pemilik dan 5 karyawan aktif, tanpa biaya.",
    },
  ],
  benefits: [
    {
      icon: "cloud",
      title: "Data rapi di cloud",
      description:
        "Transaksi dan stok tercatat di server dengan pemisahan data tiap usaha. Tidak bergantung pada satu HP kasir.",
    },
    {
      icon: "layers",
      title: "Satu data, banyak manfaat",
      description:
        "Transaksi kasir langsung memperbarui stok dan laporan pemilik. Tidak perlu mencatat ulang di buku terpisah.",
    },
    {
      icon: "support",
      title: "Pendampingan manusia",
      description:
        "Butuh bantuan saat jam sibuk? Chat Layanan di aplikasi menghubungkan Anda dengan tim Nuvora.",
    },
  ],
  plans: [
    {
      name: "Gratis",
      icon: "zap",
      description: "Untuk warung dan toko yang baru mulai merapikan operasional.",
      price: 0,
      price_period: "",
      price_note: "Tanpa biaya, tanpa kartu kredit",
      popular: false,
      included_title: "YANG ANDA DAPATKAN",
      features: [
        "1 outlet usaha",
        "6 akun aktif: pemilik + 5 karyawan",
        "Transaksi tanpa batas",
        "Hingga 1.000 produk",
        "Kasir POS: tunai dan QRIS manual",
        "Struk standar dengan watermark Nuvora",
        "Stok dasar + penanda barang hampir habis",
        "Absensi check-in/out dasar",
        "Laporan harian sederhana",
        "Riwayat transaksi penuh",
      ],
    },
    {
      name: "Pro",
      icon: "layers",
      description: "Untuk bisnis yang siap memantau untung, uang laci, dan tim lebih dalam.",
      price: 399000,
      price_period: "tahun",
      price_note: "Ditagih Rp399.000 per tahun",
      popular: true,
      included_title: "SEMUA FITUR GRATIS, TAMBAH:",
      features: [
        "Kasir/pengguna tanpa batas",
        "Produk tanpa batas",
        "Hapus watermark + custom struk (logo, header/footer, pilihan field)",
        "Laporan lengkap + ekspor",
        "HPP & laba kotor sederhana + pengeluaran",
        "Rekap uang laci + approval void/diskon/refund",
        "Absensi terhubung performa kasir",
        "Rapor Pemilik",
      ],
    },
  ],
  faqs: [
    {
      question: "Apa bedanya paket Gratis dan Pro?",
      answer:
        "Paket Gratis mencakup 1 outlet, 6 akun aktif (pemilik + 5 karyawan; karyawan nonaktif tidak dihitung), transaksi tanpa batas, hingga 1.000 produk, kasir tunai dan QRIS manual, struk standar dengan watermark Nuvora, stok dasar dengan penanda barang hampir habis, absensi check-in/out dasar, dan laporan harian sederhana. Paket Pro Rp399.000 per tahun menghapus watermark dan menambah custom struk (logo, header/footer, pilihan field), kasir/pengguna dan produk tanpa batas, laporan lengkap dengan ekspor, HPP & laba kotor sederhana + pengeluaran, rekap uang laci + approval void/diskon/refund, absensi terhubung performa kasir, serta Rapor Pemilik.",
    },
    {
      question: "Apakah saya perlu kartu kredit untuk mulai?",
      answer:
        "Tidak. Paket Gratis bisa dipakai tanpa kartu kredit. Untuk naik ke Pro, pembayaran dikonfirmasi terlebih dahulu sebelum masa aktif ditambahkan.",
    },
    {
      question: "Apakah QRIS langsung mengurangi stok?",
      answer:
        "Belum saat pesanan dibuat. Stok baru berkurang setelah kasir memverifikasi bahwa pembayaran QRIS benar-benar masuk. Dengan begitu stok tidak berkurang untuk pesanan yang belum dibayar.",
    },
    {
      question: "Apakah data antar usaha tercampur?",
      answer:
        "Tidak. Setiap usaha memiliki ruang data sendiri dan akses dibatasi berdasarkan peran pengguna. Pemilik hanya melihat data usahanya, sedangkan karyawan hanya melihat menu yang diizinkan.",
    },
    {
      question: "Bagaimana cara memasang aplikasi Nuvora?",
      answer:
        "Nuvora POS berjalan di browser dan bisa dipasang seperti aplikasi di HP atau komputer. Setelah pendaftaran usaha selesai, Anda akan mendapat tautan workspace untuk mulai memakai kasir.",
    },
    {
      question: "Apakah ada uji coba berbayar atau biaya tersembunyi?",
      answer:
        "Tidak ada. Paket Gratis tidak berbayar dan tidak ada biaya tersembunyi. Paket Pro memiliki satu harga tahunan yang tertera di halaman ini.",
    },
  ],
};
