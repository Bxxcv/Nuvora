import { Check, Crown, Sparkles, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { isProPlan } from '../lib/format';

interface UpgradeModalProps {
  open: boolean;
  currentPlan: string;
  onClose: () => void;
}

const FREE_FEATURES = [
  'Hingga 5 pengguna dalam satu usaha',
  'Kasir, produk, stok, struk, dan absensi',
  'Ringkasan usaha di Panel Merchant',
];

const PRO_FEATURES = [
  'Hingga 10 pengguna dalam satu usaha',
  'Laporan penjualan lengkap dan analitik',
  'Ekspor CSV laporan & riwayat transaksi',
  'Tambah katalog melebihi batas 1.000 produk Gratis',
];

export default function UpgradeModal({ open, currentPlan, onClose }: UpgradeModalProps) {
  const isPro = isProPlan(currentPlan);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0B1536]/40 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-blue-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-md ${isPro ? 'bg-emerald-600 shadow-emerald-600/25' : 'bg-[#013EFB] shadow-[#013EFB]/25'}`}>
                  {isPro ? <Crown className="h-5 w-5" strokeWidth={1.75} /> : <Sparkles className="h-5 w-5" strokeWidth={1.75} />}
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B1536]">
                    {isPro ? 'Akun Premium Aktif' : 'Paket Nuvora Pro'}
                  </h3>
                  <p className="text-xs text-[#526082]">
                    {isPro ? 'Paket Pro • Akun berbayar' : <>Paket Anda saat ini: <span className="font-semibold">Gratis</span></>}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup informasi paket"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            {isPro ? (
              <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                  <Check className="h-4 w-4" strokeWidth={2.2} /> Paket Pro sudah aktif di akun usaha ini
                </div>
                <p className="mt-1 text-xs leading-relaxed text-emerald-700">
                  Semua fitur Premium di bawah ini sudah dapat digunakan tanpa perlu aktivasi ulang.
                </p>
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-[#013EFB]/20 bg-linear-to-br from-[#F3F7FF] to-[#EBF1FF] p-5">
                <div>
                  <span className="inline-flex rounded-full bg-[#013EFB] px-2.5 py-0.5 text-[11px] font-bold text-white uppercase tracking-wider">
                    Untuk Usaha Berkembang
                  </span>
                  <h4 className="mt-2 font-display text-2xl font-extrabold text-[#0B1536]">
                    Rp399.000 <span className="text-sm font-medium text-[#526082]">/ tahun</span>
                  </h4>
                </div>
                <ul className="mt-4 space-y-2.5 text-sm text-[#0B1536]">
                  {PRO_FEATURES.map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#013EFB]/15 text-[#013EFB]">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {isPro && (
              <div className="mt-4 rounded-2xl border border-blue-100 bg-[#F5F8FF] p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#526082]">Fitur yang Anda dapatkan</p>
                <ul className="mt-3 space-y-2.5 text-sm text-[#0B1536]">
                  {PRO_FEATURES.map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!isPro && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#526082]">Sudah aktif di Paket Gratis</p>
                <ul className="mt-2.5 space-y-1.5 text-xs text-[#526082]">
                  {FREE_FEATURES.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-slate-500" strokeWidth={2} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-4 rounded-xl border border-blue-100 bg-[#F8FAFF] px-3.5 py-3 text-xs leading-relaxed text-[#526082]">
              {isPro
                ? 'Aktivasi dan perpanjangan Paket Pro dikelola admin Nuvora. Hubungi admin bila perlu memperbarui masa aktif atau paket usaha.'
                : 'Aktivasi Paket Pro dilakukan melalui admin Nuvora. Hubungi admin Nuvora untuk pemeriksaan paket dan proses peningkatan akun usaha Anda.'}
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#013EFB] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC] transition-all cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
