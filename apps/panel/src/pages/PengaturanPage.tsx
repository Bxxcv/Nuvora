import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Store,
  MapPin,
  Phone,
  ReceiptText,
  Save,
  Crown,
  ArrowUpRight,
  Check,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { apiFetch, ApiRequestError } from '../lib/api';
import { isProPlan } from '../lib/format';
import { cleanText, formatPhoneID, isValidPhoneID } from '../lib/validation';
import { useAuth } from '../contexts/AuthContext';
import { PengaturanSkeleton } from '../components/Skeletons';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';
import UpgradeModal from '../components/UpgradeModal';
import type { AppError, PackageInfo, Tenant } from '../types/merchant';

export default function PengaturanPage() {
  const navigate = useNavigate();
  const { setTenant } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [successMsg, setSuccessMsg] = useState<{ title: string; message: string } | null>(null);

  const [outletName, setOutletName] = useState('');
  const [outletAddress, setOutletAddress] = useState('');
  const [outletPhone, setOutletPhone] = useState('');
  const [receiptInfo, setReceiptInfo] = useState('');
  const [packageInfo, setPackageInfo] = useState<PackageInfo>({
    nama_paket: 'Gratis',
    pengguna_terpakai: 0,
    aktif_terpakai: 0,
    batas_pengguna: 6,
  });

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const isPro = isProPlan(packageInfo.nama_paket);
  const usedUsers = packageInfo.aktif_terpakai ?? packageInfo.pengguna_terpakai;

  const fetchSettings = useCallback(async () => {
    try {
      const res = await apiFetch<{ tenant: Tenant; packageInfo: PackageInfo }>('/api/v2/panel/settings');
      setError(null);
      setOutletName(res.tenant.outlet_name || '');
      setOutletAddress(res.tenant.outlet_address || '');
      setOutletPhone(res.tenant.outlet_phone || '');
      setReceiptInfo(res.tenant.receipt_info || '');
      setPackageInfo(res.packageInfo);
      setTenant(res.tenant);
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.appError);
      else
        setError({
          code: 'SYNC-01',
          title: 'Gagal Memuat Pengaturan',
          message: 'Tidak dapat menyinkronkan informasi outlet dan paket.',
          action: 'Klik Coba Lagi untuk mengulang permintaan.',
        });
    } finally {
      setLoading(false);
    }
  }, [setTenant]);

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchSettings(), 0);
    return () => window.clearTimeout(timer);
  }, [fetchSettings]);

  const handleSaveOutlet = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const name = cleanText(outletName);
    if (!name) {
      setError({
        code: 'VAL-01',
        title: 'Nama Outlet Wajib Diisi',
        message: 'Nama outlet tidak boleh kosong karena akan dicetak pada header struk pelanggan.',
        action: 'Isi kolom Nama Outlet lalu klik Simpan Pengaturan.',
      });
      return;
    }
    if (!isValidPhoneID(outletPhone)) {
      setError({
        code: 'VAL-01',
        title: 'Nomor Telepon Outlet Tidak Valid',
        message: 'Gunakan 8–15 digit angka, boleh diawali 08 atau +62. Huruf tidak diperbolehkan.',
        action: 'Periksa kembali nomor telepon outlet pada formulir lalu simpan.',
      });
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch<{ tenant: Tenant; packageInfo: PackageInfo; message: string }>(
        '/api/v2/panel/settings',
        {
          method: 'PUT',
          body: JSON.stringify({
            outlet_name: name,
            outlet_address: outletAddress.trim(),
            outlet_phone: outletPhone,
            receipt_info: isPro ? receiptInfo.trim() : receiptInfo,
          }),
        }
      );
      setTenant(res.tenant);
      setPackageInfo(res.packageInfo);
      setSuccessMsg({
        title: 'Pengaturan Outlet Tersimpan',
        message: res.message,
      });
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.appError);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 rounded-lg nuvora-skeleton" />
        <PengaturanSkeleton />
      </div>
    );
  }

  const quotaPct =
    packageInfo.batas_pengguna == null
      ? 0
      : Math.min(
          100,
          Math.round(
            (usedUsers / Math.max(1, packageInfo.batas_pengguna)) * 100
          )
        );
  const planFeatures = isPro
    ? [
        'Pengguna tanpa batas (termasuk Pemilik)',
        'Custom struk & hapus watermark Nuvora',
        'Laporan lengkap & ekspor CSV',
        'HPP, laba & pengeluaran',
      ]
    : [
        'Hingga 6 akun aktif: pemilik + 5 karyawan (nonaktif tidak dihitung)',
        'Kasir, produk, stok, struk & absensi',
        'Watermark Nuvora di struk',
        'Laporan ringkas',
      ];

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B1536]">
          Pengaturan Outlet & Paket
        </h1>
        <p className="mt-1 text-sm text-[#526082]">
          Perbarui identitas outlet untuk struk pelanggan dan pantau status paket Nuvora Anda.
        </p>
      </motion.div>

      {error && (
        <ErrorBanner
          error={error}
          onRetry={fetchSettings}
          onDismiss={() => setError(null)}
        />
      )}

      {successMsg && (
        <SuccessBanner
          title={successMsg.title}
          message={successMsg.message}
          nextLabel="Selanjutnya"
          onNext={() => {
            setSuccessMsg(null);
            navigate('/ringkasan');
          }}
          onDismiss={() => setSuccessMsg(null)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Outlet Form */}
        <motion.form
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          onSubmit={handleSaveOutlet}
          noValidate
          className="lg:col-span-7 rounded-3xl border border-blue-100/90 bg-white p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF1FF] text-[#013EFB]">
              <Store className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B1536]">Informasi Outlet</h2>
              <p className="text-xs text-[#526082]">
                Data ini digunakan pada tampilan profil usaha & catatan struk transaksi.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="outlet-name" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
              Nama Outlet
            </label>
            <div className="relative">
              <Store
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                id="outlet-name"
                name="outlet_name"
                type="text"
                value={outletName}
                required
                autoComplete="organization"
                maxLength={120}
                onChange={(e) => setOutletName(e.target.value)}
                placeholder="Contoh: Kopi Nuvora - Kemang"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
              />
            </div>
          </div>

          <div>
            <label htmlFor="outlet-address" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
              Alamat Lengkap
            </label>
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3.5 top-3 h-4.5 w-4.5 text-slate-400"
                strokeWidth={1.75}
              />
              <textarea
                id="outlet-address"
                name="outlet_address"
                rows={3}
                value={outletAddress}
                autoComplete="street-address"
                maxLength={500}
                onChange={(e) => setOutletAddress(e.target.value)}
                placeholder="Jl. Kemang Raya No. 28, Jakarta Selatan"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
              />
            </div>
          </div>

          <div>
            <label htmlFor="outlet-phone" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
              Nomor Telepon Outlet
            </label>
            <div className="relative">
              <Phone
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                id="outlet-phone"
                name="outlet_phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={formatPhoneID(outletPhone)}
                required
                maxLength={19}
                aria-describedby="outlet-phone-help"
                onChange={(e) => setOutletPhone(formatPhoneID(e.target.value))}
                placeholder="0812-3456-7890"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
              />
            </div>
            <p id="outlet-phone-help" className="mt-1.5 text-[11px] text-[#526082]">
              8–15 digit angka, otomatis diformat. Nomor ini tercetak pada struk pelanggan.
            </p>
          </div>

          <div>
            <label htmlFor="receipt-info" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
              Informasi Struk (Catatan Bawah)
            </label>
            <div className="relative">
              <ReceiptText
                className="pointer-events-none absolute left-3.5 top-3 h-4.5 w-4.5 text-slate-400"
                strokeWidth={1.75}
              />
              <textarea
                id="receipt-info"
                name="receipt_info"
                rows={3}
                value={receiptInfo}
                maxLength={500}
                disabled={!isPro}
                onChange={(e) => setReceiptInfo(e.target.value)}
                placeholder="Terima kasih telah berkunjung! Wi-Fi: NuvoraGuest"
                aria-describedby={!isPro ? 'receipt-info-pro-note' : undefined}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>
            {!isPro && (
              <div
                id="receipt-info-pro-note"
                className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
              >
                <p className="font-semibold">Informasi struk khusus Paket Pro</p>
                <p className="mt-0.5 text-[11px] text-amber-800">
                  Upgrade ke Paket Pro untuk mengubah catatan struk dan menghapus watermark Nuvora.
                </p>
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#013EFB] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC] transition-all cursor-pointer disabled:opacity-60"
            >
              <Save className="h-4 w-4" strokeWidth={1.75} />
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </motion.form>

        {/* Right Column: Paket + Receipt Live Preview */}
        <div className="lg:col-span-5 space-y-6">
          {/* Paket Card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="rounded-3xl border border-blue-100 bg-white p-6 shadow-xs space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${isPro ? 'bg-emerald-600' : 'bg-[#013EFB]'}`}>
                  <Crown className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1536]">
                    {isPro ? 'Akun Premium' : 'Paket Gratis'}
                  </h2>
                  <p className="text-xs text-[#526082]">
                    {isPro ? 'Paket Pro • akun berbayar' : 'Paket dasar • belum berlangganan'}
                  </p>
                </div>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${isPro ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                {isPro ? 'Pro Aktif' : 'Belum Berlangganan'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#F5F8FF] p-4 space-y-2.5 border border-blue-100/80">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#526082]">Pengguna Terpakai / Batas</span>
                <span className="text-[#0B1536]">
                  {packageInfo.batas_pengguna == null
                    ? `${usedUsers} Akun Aktif (Tanpa batas)`
                    : `${usedUsers} / ${packageInfo.batas_pengguna} Akun Aktif`}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white">
                <div
                  style={{ width: `${quotaPct}%` }}
                  className={`h-full rounded-full transition-all duration-500 ${isPro ? 'bg-emerald-600' : 'bg-[#013EFB]'}`}
                />
              </div>
              <p className="text-[11px] text-[#526082]">
                {isPro
                  ? 'Paket Pro aktif: pengguna tanpa batas, custom struk/hapus watermark, laporan lengkap & ekspor CSV, serta HPP, laba & pengeluaran.'
                  : 'Paket Gratis mendukung 6 akun aktif (pemilik + 5 karyawan; karyawan nonaktif tidak dihitung). Upgrade ke Pro untuk pengguna tanpa batas, custom struk/hapus watermark, laporan lengkap, serta HPP, laba & pengeluaran.'}
              </p>
            </div>

            <ul className="space-y-2 text-xs text-[#526082]">
              {planFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Check className={`mt-0.5 h-4 w-4 shrink-0 ${isPro ? 'text-emerald-600' : 'text-[#013EFB]'}`} strokeWidth={2} />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            {!isPro ? (
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0032CC] transition-all cursor-pointer"
              >
                Lihat Fitur Paket Pro
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-bold text-emerald-700">
                Akun Premium aktif — fitur Paket Pro sudah terbuka untuk usaha ini.
              </div>
            )}
          </motion.div>

          {/* Live Receipt Preview */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="rounded-3xl border border-blue-100 bg-white p-6 shadow-xs"
          >
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#526082]">
              Pratinjau Struk Outlet
            </h3>
            <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-[#F9FBFF] p-5 text-center font-mono text-xs text-[#0B1536] space-y-1.5">
              <p className="font-bold text-sm">{outletName || 'Nama Outlet Anda'}</p>
              <p className="text-[11px] text-[#526082]">{outletAddress || 'Alamat outlet'}</p>
              <p className="text-[11px] text-[#526082]">Telp: {outletPhone || '-'}</p>
              <div className="my-2 border-t border-dashed border-slate-300" />
              <div className="flex justify-between text-[11px]">
                <span>Es Kopi Susu Nuvora x2</span>
                <span>Rp 48.000</span>
              </div>
              <div className="my-2 border-t border-dashed border-slate-300" />
              <p className="text-[11px] text-[#526082] whitespace-pre-line">
                {receiptInfo || 'Terima kasih telah berbelanja!'}
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      <UpgradeModal
        open={upgradeOpen}
        currentPlan={packageInfo.nama_paket}
        onClose={() => setUpgradeOpen(false)}
      />
    </div>
  );
}
