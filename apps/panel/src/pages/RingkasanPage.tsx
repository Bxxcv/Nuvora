import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet,
  Receipt,
  Award,
  PackageOpen,
  UserPlus,
  Clock,
  CheckCircle2,
  Circle,
  ArrowRight,
  Sparkles,
  Users,
  Info,
  Crown,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { apiFetch, ApiRequestError } from '../lib/api';
import { formatIDR, isProPlan } from '../lib/format';
import { useAuth } from '../contexts/AuthContext';
import AnimatedCounter from '../components/AnimatedCounter';
import { RingkasanSkeleton } from '../components/Skeletons';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';
import EmployeeModal from '../components/EmployeeModal';
import UpgradeModal from '../components/UpgradeModal';
import type { AppError, DashboardData } from '../types/merchant';

export default function RingkasanPage() {
  const navigate = useNavigate();
  const { setTenant } = useAuth();

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [successMsg, setSuccessMsg] = useState<{ title: string; message: string; nextPath?: string } | null>(null);

  // Quick Add Employee modal from Ringkasan
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [empSaving, setEmpSaving] = useState(false);
  const [empError, setEmpError] = useState<AppError | null>(null);

  // Upgrade info modal
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await apiFetch<DashboardData>('/api/v2/panel/dashboard');
      setError(null);
      setData(res);
      setTenant(res.tenant);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.appError);
      } else {
        setError({
          code: 'SYNC-01',
          title: 'Gagal Memuat Ringkasan',
          message: 'Koneksi terputus saat mengambil data dashboard merchant.',
          action: 'Klik Coba Lagi untuk menyinkronkan ulang.',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [setTenant]);

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchDashboard(), 0);
    return () => window.clearTimeout(timer);
  }, [fetchDashboard]);

  const handleQuickAddEmployee = async (payload: {
    nama: string;
    email: string;
    access_mode: 'invite' | 'password';
    initial_password?: string;
    supervisor_absensi: boolean;
    status_aktif: boolean;
    kasir_access: boolean;
  }) => {
    setEmpSaving(true);
    setEmpError(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/v2/panel/employees', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setEmpModalOpen(false);
      await fetchDashboard();
      setSuccessMsg({
        title: 'Karyawan Berhasil Ditambahkan',
        message: res.message,
        nextPath: '/karyawan',
      });
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setEmpError(err.appError);
      }
    } finally {
      setEmpSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-48 rounded-lg nuvora-skeleton" />
            <div className="h-4 w-72 rounded-lg nuvora-skeleton" />
          </div>
          <div className="h-11 w-44 rounded-xl nuvora-skeleton" />
        </div>
        <RingkasanSkeleton />
      </div>
    );
  }

  if (error && !data) {
    return <ErrorBanner error={error} onRetry={fetchDashboard} />;
  }

  if (!data) return null;

  const { tenant, summary, packageInfo } = data;
  const isPro = isProPlan(packageInfo.nama_paket);
  const attendanceAvailable = summary.attendance_available === true;
  const totalAttendance =
    summary.kehadiran_hari_ini.hadir +
    summary.kehadiran_hari_ini.telat +
    summary.kehadiran_hari_ini.belum_checkin;

  const checklistItems = [
    {
      key: 'setup_business_name',
      title: 'Lengkapi Nama Usaha & Outlet',
      desc: tenant.setup_business_name
        ? `Outlet "${tenant.outlet_name || tenant.business_name}" siap tampil di struk.`
        : 'Lengkapi nama outlet, alamat, dan nomor telepon agar siap tampil di struk.',
      done: tenant.setup_business_name,
      ctaLabel: tenant.setup_business_name ? 'Lihat Outlet' : 'Atur Outlet',
      onAction: () => navigate('/pengaturan'),
    },
    {
      key: 'setup_product',
      title: 'Siapkan Katalog Produk Awal',
      desc: tenant.setup_product
        ? 'Katalog produk sudah berisi minimal 1 produk.'
        : 'Belum ada produk tercatat. Tambahkan produk melalui aplikasi POS Nuvora.',
      done: tenant.setup_product,
      ctaLabel: 'Muat Ulang',
      onAction: fetchDashboard,
    },
    {
      key: 'setup_employee',
      title: 'Tambah Karyawan Pertama',
      desc:
        packageInfo.batas_pengguna == null
          ? `Terpakai ${packageInfo.aktif_terpakai ?? packageInfo.pengguna_terpakai} akun aktif pada kuota Akun Premium (tanpa batas, termasuk akun Pemilik).`
          : `Terpakai ${packageInfo.aktif_terpakai ?? packageInfo.pengguna_terpakai}/${packageInfo.batas_pengguna} kuota ${isPro ? 'Akun Premium' : 'Paket Gratis'} (akun aktif, termasuk Pemilik; karyawan nonaktif tidak dihitung).`,
      done: tenant.setup_employee,
      ctaLabel: tenant.setup_employee ? 'Kelola Tim' : 'Tambah Karyawan',
      onAction: () => {
        if (tenant.setup_employee) {
          navigate('/karyawan');
          return;
        }
        setEmpError(null);
        setEmpModalOpen(true);
      },
    },
    {
      key: 'setup_trial_tx',
      title: 'Lakukan Transaksi Pertama',
      desc: tenant.setup_trial_tx
        ? 'Transaksi pertama sudah tercatat di Ringkasan.'
        : 'Belum ada transaksi. Lakukan penjualan melalui aplikasi POS Nuvora.',
      done: tenant.setup_trial_tx,
      ctaLabel: 'Muat Ulang',
      onAction: fetchDashboard,
    },
  ];

  const completedSteps = checklistItems.filter((item) => item.done).length;
  const progressPct = Math.round((completedSteps / checklistItems.length) * 100);

  const metricCards = [
    {
      label: 'Penjualan Hari Ini',
      icon: Wallet,
      color: 'bg-[#EBF1FF] text-[#013EFB]',
      value: <AnimatedCounter value={summary.penjualan_hari_ini} formatter={formatIDR} />,
      subtext: 'Total omzet lunas hari ini',
    },
    {
      label: 'Jumlah Transaksi',
      icon: Receipt,
      color: 'bg-indigo-50 text-indigo-600',
      value: (
        <AnimatedCounter
          value={summary.jumlah_transaksi}
          formatter={(v) => `${Math.round(v)} transaksi`}
        />
      ),
      subtext: 'Transaksi lunas tercatat hari ini',
    },
    ...(isPro
      ? [{
          label: 'Untung Hari Ini',
          icon: TrendingUp,
          color: 'bg-emerald-50 text-emerald-600',
          value: <AnimatedCounter value={summary.untung_hari_ini || 0} formatter={formatIDR} />,
          subtext: (summary.item_modal_belum_diisi || 0) > 0
            ? `Belum lengkap: ${summary.item_modal_belum_diisi} item modal belum diisi`
            : 'Dari item terjual dengan modal terisi',
        }]
      : []),
    {
      label: 'Produk Terlaris',
      icon: Award,
      color: 'bg-emerald-50 text-emerald-600',
      value: <span className="text-lg sm:text-xl leading-snug block truncate">{summary.produk_terlaris}</span>,
      subtext:
        summary.produk_terlaris_qty > 0
          ? `${summary.produk_terlaris_qty} terjual hari ini`
          : 'Menunggu transaksi pertama',
    },
    {
      label: 'Stok Hampir Habis',
      icon: PackageOpen,
      color: summary.stok_hampir_habis > 0 ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-600',
      value: (
        <AnimatedCounter
          value={summary.stok_hampir_habis}
          formatter={(v) => `${Math.round(v)} item`}
        />
      ),
      subtext: summary.stok_items_note,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header + Quick Action */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B1536]">
            Ringkasan Usaha
          </h1>
          <p className="mt-1 text-sm text-[#526082]">
            Pantau performa harian <span className="font-semibold text-[#0B1536]">{tenant.business_name}</span> dan selesaikan setup merchant.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEmpError(null);
            setEmpModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#013EFB] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC] transition-all cursor-pointer shrink-0"
        >
          <UserPlus className="h-4.5 w-4.5" strokeWidth={1.75} />
          Tambah Karyawan
        </button>
      </motion.div>

      {error && <ErrorBanner error={error} onRetry={fetchDashboard} onDismiss={() => setError(null)} />}

      {successMsg && (
        <SuccessBanner
          title={successMsg.title}
          message={successMsg.message}
          nextLabel="Selanjutnya"
          onNext={() => {
            const target = successMsg.nextPath;
            setSuccessMsg(null);
            if (target) navigate(target);
          }}
          onDismiss={() => setSuccessMsg(null)}
        />
      )}

      {/* Plan Status */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.02 }}
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 shadow-xs ${
          isPro
            ? 'border-emerald-200 bg-emerald-50/70'
            : 'border-blue-100 bg-linear-to-r from-[#F3F7FF] to-white'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
            isPro ? 'bg-emerald-600' : 'bg-[#013EFB]'
          }`}>
            <Crown className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-sm font-bold text-[#0B1536]">
                {isPro ? 'Akun Premium Aktif' : 'Paket Gratis'}
              </p>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isPro ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-800'
              }`}>
                {isPro ? 'Pro Aktif' : 'Belum Berlangganan'}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#526082]">
              {isPro
                ? 'Fitur Premium terbuka: pengguna tanpa batas, custom struk/hapus watermark, laporan lengkap & ekspor CSV, serta HPP, laba & pengeluaran.'
                : 'Paket dasar untuk 6 akun aktif (pemilik + 5 karyawan). Upgrade ke Pro untuk pengguna tanpa batas, custom struk/hapus watermark, laporan lengkap & ekspor CSV, serta HPP, laba & pengeluaran.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setUpgradeOpen(true)}
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
            isPro
              ? 'border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50'
              : 'bg-[#013EFB] text-white shadow-sm hover:bg-[#0032CC]'
          }`}
        >
          {isPro ? 'Lihat Fitur Premium' : 'Lihat Fitur Paket Pro'}
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </motion.div>

      {/* 4 Key Metric Cards with Stagger */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 ${isPro ? 'xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
        {metricCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: index * 0.06 }}
              className="rounded-2xl border border-blue-100/90 bg-white p-5 shadow-xs card-hover"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#526082]">
                  {card.label}
                </span>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.color}`}>
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
              </div>
              <div className="mt-3 font-display text-2xl font-extrabold text-[#0B1536] min-h-[32px]">
                {card.value}
              </div>
              <p className="mt-1.5 text-xs text-[#526082] truncate">{card.subtext}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Attendance Card + Checklist Setup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Kehadiran Hari Ini */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="lg:col-span-5 rounded-3xl border border-blue-100/90 bg-white p-6 shadow-xs flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF1FF] text-[#013EFB]">
                  <Clock className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1536]">
                    Kehadiran Hari Ini
                  </h2>
                  <p className="text-xs text-[#526082]">Ringkasan check-in tim outlet</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[#526082]">
                <Info className="h-3 w-3" strokeWidth={1.75} />
                {attendanceAvailable ? 'Hari Ini' : 'Belum Tersedia'}
              </span>
            </div>

            {/* Segmented Bar */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs font-semibold text-[#526082] mb-2">
                <span>Total Jadwal Shift</span>
                <span className="text-[#0B1536]">
                  {attendanceAvailable ? `${totalAttendance} Karyawan` : '—'}
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                {attendanceAvailable && totalAttendance > 0 ? (
                  <>
                    <div
                      style={{
                        width: `${(summary.kehadiran_hari_ini.hadir / totalAttendance) * 100}%`,
                      }}
                      className="bg-emerald-500 transition-all duration-500"
                    />
                    <div
                      style={{
                        width: `${(summary.kehadiran_hari_ini.telat / totalAttendance) * 100}%`,
                      }}
                      className="bg-amber-400 transition-all duration-500"
                    />
                    <div
                      style={{
                        width: `${
                          (summary.kehadiran_hari_ini.belum_checkin / totalAttendance) * 100
                        }%`,
                      }}
                      className="bg-slate-300 transition-all duration-500"
                    />
                  </>
                ) : (
                  <div className="w-full bg-slate-200" />
                )}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3.5 text-center">
                <p className="font-display text-2xl font-extrabold text-emerald-700">
                  {attendanceAvailable ? (
                    <AnimatedCounter value={summary.kehadiran_hari_ini.hadir} />
                  ) : (
                    '—'
                  )}
                </p>
                <p className="mt-1 text-xs font-semibold text-emerald-800">Hadir</p>
              </div>
              <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-3.5 text-center">
                <p className="font-display text-2xl font-extrabold text-amber-700">
                  {attendanceAvailable ? (
                    <AnimatedCounter value={summary.kehadiran_hari_ini.telat} />
                  ) : (
                    '—'
                  )}
                </p>
                <p className="mt-1 text-xs font-semibold text-amber-800">Telat</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-center">
                <p className="font-display text-2xl font-extrabold text-slate-700">
                  {attendanceAvailable ? (
                    <AnimatedCounter value={summary.kehadiran_hari_ini.belum_checkin} />
                  ) : (
                    '—'
                  )}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-600">Belum Check-in</p>
              </div>
            </div>

            {!attendanceAvailable && (
              <p className="mt-4 text-xs leading-relaxed text-[#526082]">
                Modul Absensi belum aktif untuk usaha ini. Angka kehadiran akan tampil setelah fitur absensi tersedia.
              </p>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between rounded-2xl border border-blue-100 bg-[#F5F8FF] px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-[#526082]">
              <Users className="h-4 w-4 text-[#013EFB]" strokeWidth={1.75} />
              <span>Atur izin Supervisor Absensi di menu Karyawan</span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/karyawan')}
              className="font-bold text-[#013EFB] hover:underline shrink-0 cursor-pointer"
            >
              Kelola Tim
            </button>
          </div>
        </motion.div>

        {/* Checklist Setup */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.26 }}
          className="lg:col-span-7 rounded-3xl border border-blue-100/90 bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#013EFB] text-white shadow-sm shadow-[#013EFB]/25">
                <Sparkles className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B1536]">
                  Checklist Setup Merchant
                </h2>
                <p className="text-xs text-[#526082]">
                  Status setup berdasarkan data nyata usaha Anda
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#013EFB]">
                {completedSteps}/{checklistItems.length} Selesai
              </span>
              <span className="rounded-full bg-[#EBF1FF] px-2.5 py-1 text-xs font-bold text-[#013EFB]">
                {progressPct}%
              </span>
            </div>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full rounded-full bg-[#013EFB] transition-all duration-500"
            />
          </div>

          <div className="mt-5 space-y-3">
            {checklistItems.map((item) => (
              <div
                key={item.key}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 transition-all ${
                  item.done
                    ? 'border-emerald-100 bg-emerald-50/40'
                    : 'border-blue-100/80 bg-[#F8FAFF] hover:border-[#013EFB]/30'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 shrink-0" aria-hidden="true">
                    {item.done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" strokeWidth={2} />
                    ) : (
                      <Circle className="h-5 w-5 text-slate-300" strokeWidth={1.75} />
                    )}
                  </span>
                  <div>
                    <h3
                      className={`font-display text-sm font-bold ${
                        item.done ? 'text-emerald-950' : 'text-[#0B1536]'
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#526082]">{item.desc}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={item.onAction}
                  className={`inline-flex items-center gap-1.5 self-end sm:self-center rounded-xl px-3.5 py-2 text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                    item.done
                      ? 'border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                      : 'bg-[#013EFB] text-white hover:bg-[#0032CC] shadow-xs'
                  }`}
                >
                  {item.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Quick Add Employee Modal */}
      <EmployeeModal
        key={empModalOpen ? 'quick-add-open' : 'quick-add-closed'}
        open={empModalOpen}
        editingEmployee={null}
        saving={empSaving}
        error={empError}
        onClose={() => setEmpModalOpen(false)}
        onSubmit={handleQuickAddEmployee}
        onUpgradeClick={() => {
          setEmpModalOpen(false);
          setUpgradeOpen(true);
        }}
      />

      <UpgradeModal
        open={upgradeOpen}
        currentPlan={packageInfo.nama_paket}
        onClose={() => setUpgradeOpen(false)}
      />
    </div>
  );
}
