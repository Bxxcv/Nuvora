import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Package,
  Boxes,
  BarChart3,
  ShieldCheck,
  Receipt,
  CalendarCheck,
  Settings,
  LogOut,
  Menu,
  X,
  Crown,
  Store,
  Wallet,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import UpgradeModal from './UpgradeModal';
import supabase from '../lib/supabase';
import { isProPlan, planLabel } from '../lib/format';

const navItems = [
  {
    to: '/ringkasan',
    label: 'Ringkasan',
    icon: LayoutDashboard,
    description: 'Performa & checklist',
  },
  {
    to: '/karyawan',
    label: 'Karyawan',
    icon: Users,
    description: 'Tim, izin & kuota',
  },
  {
    to: '/produk',
    label: 'Produk',
    icon: Package,
    description: 'Katalog & harga',
  },
  {
    to: '/stok',
    label: 'Stok',
    icon: Boxes,
    description: 'Persediaan & restok',
  },
  {
    to: '/keuangan',
    label: 'Keuangan',
    icon: Wallet,
    description: 'Pengeluaran & pembelian',
  },
  {
    to: '/laporan',
    label: 'Laporan',
    icon: BarChart3,
    description: 'Penjualan & kinerja',
  },
  {
    to: '/transaksi',
    label: 'Transaksi',
    icon: Receipt,
    description: 'Riwayat penjualan',
  },
  {
    to: '/absensi',
    label: 'Absensi',
    icon: CalendarCheck,
    description: 'Kehadiran tim',
  },
  {
    to: '/persetujuan',
    label: 'Persetujuan',
    icon: ShieldCheck,
    description: 'QRIS & riwayat',
  },
  {
    to: '/pengaturan',
    label: 'Pengaturan',
    icon: Settings,
    description: 'Outlet, struk & paket',
  },
];

export default function Layout() {
  const { tenant, user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const location = useLocation();
  const isPro = isProPlan(tenant?.plan_name);
  const planName = planLabel(tenant?.plan_name);

  useEffect(() => {
    let cancelled = false;
    void supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('payment_status', 'menunggu')
      .then(({ count }) => {
        if (!cancelled) setPendingCount(count || 0);
      });
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const scrollY = window.scrollY;
    const previousBodyStyle = {
      overflow: document.body.style.overflow,
      position: document.body.style.position,
      top: document.body.style.top,
      width: document.body.style.width,
    };

    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';

    return () => {
      document.body.style.overflow = previousBodyStyle.overflow;
      document.body.style.position = previousBodyStyle.position;
      document.body.style.top = previousBodyStyle.top;
      document.body.style.width = previousBodyStyle.width;
      window.scrollTo(0, scrollY);
    };
  }, [mobileMenuOpen]);

  const currentTitle =
    navItems.find((item) => location.pathname.startsWith(item.to))?.label || 'Panel Merchant';

  return (
    <div className="min-h-screen bg-[#F3F7FF] text-[#0B1536] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 border-r border-blue-100/90 bg-white/95 backdrop-blur-md z-30">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-blue-50">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-100 bg-white p-1 shadow-xs overflow-hidden">
            <img
              src="/nuvora-logo.jpg"
              alt="Logo Nuvora"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xl font-extrabold tracking-tight text-[#0B1536]">
                Nuvora
              </span>
              <span className="rounded-full bg-[#EBF1FF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#013EFB]">
                Merchant
              </span>
            </div>
            <p className="text-xs text-[#526082] truncate max-w-[165px]">
              {tenant?.business_name || 'Panel Pemilik'}
            </p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1.5">
          <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-[#526082]/70">
            Menu Utama
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-[#013EFB] text-white shadow-md shadow-[#013EFB]/25'
                      : 'text-[#526082] hover:bg-[#EBF1FF]/70 hover:text-[#013EFB]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-5 w-5 shrink-0 ${
                        isActive ? 'text-white' : 'text-[#526082] group-hover:text-[#013EFB]'
                      }`}
                      strokeWidth={1.75}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 leading-none">
                        {item.label}
                        {item.to === '/persetujuan' && pendingCount > 0 && (
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${isActive ? 'bg-white text-[#013EFB]' : 'bg-rose-500 text-white'}`}>
                            {pendingCount}
                          </span>
                        )}
                      </div>
                      <div
                        className={`mt-1 text-[11px] font-normal ${
                          isActive ? 'text-blue-100' : 'text-[#526082]/80'
                        }`}
                      >
                        {item.description}
                      </div>
                    </div>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-blue-50 space-y-3">
          <div className={`rounded-2xl border p-3.5 ${isPro ? 'border-emerald-200 bg-emerald-50/70' : 'border-blue-100 bg-[#F5F8FF]'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${isPro ? 'text-emerald-800' : 'text-[#013EFB]'}`}>
                <Crown className="h-3.5 w-3.5" strokeWidth={1.85} />
                {isPro ? 'Akun Premium' : `Paket ${planName}`}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${isPro ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-800'}`}>
                {isPro ? 'Pro Aktif' : 'Belum Berlangganan'}
              </span>
            </div>
            <p className={`mt-1.5 text-[11px] ${isPro ? 'text-emerald-800' : 'text-[#526082]'}`}>
              {isPro
                ? 'pengguna tanpa batas · custom struk · laporan lengkap · HPP/laba'
                : '6 akun aktif · kasir, stok & absensi dasar'}
            </p>
            <p className="mt-1.5 text-xs text-[#526082] truncate">
              Outlet: <span className="font-medium text-[#0B1536]">{tenant?.outlet_name || tenant?.business_name}</span>
            </p>
            {!isPro && (
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="mt-2.5 w-full rounded-lg bg-[#013EFB] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#0032CC] cursor-pointer"
              >
                Upgrade ke Pro
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-[#0B1536] truncate">
                  {tenant?.owner_name || 'Pemilik Usaha'}
                </p>
                <span className="rounded-md bg-[#EBF1FF] px-1.5 py-0.5 text-[10px] font-bold text-[#013EFB]">
                  Pemilik
                </span>
              </div>
              <p className="text-[11px] text-[#526082] truncate">
                {tenant?.owner_email || user?.email}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Keluar dari Panel Merchant"
              className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
            >
              <LogOut className="h-4.5 w-4.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-blue-100 bg-white/95 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-100 bg-white p-0.5 overflow-hidden">
            <img src="/nuvora-logo.jpg" alt="Nuvora" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-base font-extrabold text-[#0B1536]">Nuvora</span>
              <span className="rounded-full bg-[#EBF1FF] px-2 py-0.5 text-[10px] font-bold text-[#013EFB]">
                {currentTitle}
              </span>
              {isPro && (
                <span title="Akun Premium" className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                  <Crown className="h-2.5 w-2.5" strokeWidth={2} /> PRO
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={mobileMenuOpen}
          className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-2 text-[#0B1536] cursor-pointer"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" strokeWidth={1.75} />
          ) : (
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          )}
        </button>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-40 overflow-hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 touch-none bg-[#0B1536]/40 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col overflow-hidden bg-white p-5 shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/nuvora-logo.jpg"
                    alt="Nuvora"
                    className="h-9 w-9 rounded-xl border border-blue-100 object-contain"
                  />
                  <div>
                    <p className="font-display text-base font-extrabold text-[#0B1536]">Nuvora</p>
                    <p className="text-[11px] text-[#526082] truncate max-w-[140px]">
                      {tenant?.business_name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </div>

              <nav className="mt-5 flex-1 space-y-1.5 overflow-y-auto overscroll-contain pr-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition-all ${
                          isActive
                            ? 'bg-[#013EFB] text-white shadow-sm'
                            : 'text-[#526082] hover:bg-[#EBF1FF]/60 hover:text-[#013EFB]'
                        }`
                      }
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>

              <div className="shrink-0 space-y-3 border-t border-slate-100 pt-4">
                <div className={`rounded-2xl border p-3 text-xs ${isPro ? 'border-emerald-200 bg-emerald-50/70' : 'bg-[#F5F8FF] border-blue-100'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 font-bold ${isPro ? 'text-emerald-800' : 'text-[#013EFB]'}`}>
                      <Crown className="h-3.5 w-3.5" strokeWidth={1.85} />
                      {isPro ? 'Akun Premium' : `Paket ${planName}`}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${isPro ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-800'}`}>
                      {isPro ? 'Pro Aktif' : 'Belum Berlangganan'}
                    </span>
                  </div>
                  <p className={`mt-1.5 text-[11px] leading-relaxed ${isPro ? 'text-emerald-800' : 'text-[#526082]'}`}>
                    {isPro
                      ? 'Paket Pro aktif: pengguna tanpa batas, custom struk/hapus watermark, laporan lengkap & ekspor CSV, HPP/laba/pengeluaran.'
                      : 'Paket dasar: 6 akun aktif. Upgrade untuk pengguna tanpa batas, custom struk, laporan lengkap, dan HPP/laba.'}
                  </p>
                  {!isPro && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setUpgradeOpen(true);
                      }}
                      className="mt-2.5 w-full rounded-lg bg-[#013EFB] px-2.5 py-2 text-[11px] font-bold text-white transition hover:bg-[#0032CC] cursor-pointer"
                    >
                      Lihat Fitur Paket Pro
                    </button>
                  )}
                </div>
                <div className="rounded-2xl bg-[#F5F8FF] p-3 text-xs">
                  <p className="font-bold text-[#0B1536]">
                    {tenant?.owner_name} <span className="text-[#013EFB]">• Pemilik</span>
                  </p>
                  <p className="text-[#526082] truncate">{tenant?.owner_email}</p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} />
                  Keluar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        <div className="hidden lg:flex items-center justify-between border-b border-blue-100/80 bg-white/80 backdrop-blur-md px-8 py-4 sticky top-0 z-20">
          <div className="flex items-center gap-2.5 text-sm text-[#526082]">
            <Store className="h-4 w-4 text-[#013EFB]" strokeWidth={1.75} />
            <span className="font-medium text-[#0B1536]">{tenant?.outlet_name || tenant?.business_name}</span>
            <span>•</span>
            <span>Panel Merchant Pemilik</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              title={isPro ? 'Akun Premium aktif' : 'Lihat fitur Paket Pro'}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                isPro
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-blue-100 bg-[#F5F8FF] text-[#013EFB] hover:border-[#013EFB]/40'
              }`}
            >
              <Crown className="h-3.5 w-3.5" strokeWidth={1.75} />
              {isPro ? 'Akun Premium' : `Paket ${planName}`}
              {!isPro && <span className="rounded-full bg-[#013EFB] px-1.5 py-0.5 text-[9px] font-bold text-white">UPGRADE</span>}
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#526082] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
              Keluar
            </button>
          </div>
        </div>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
      <UpgradeModal open={upgradeOpen} currentPlan={planName} onClose={() => setUpgradeOpen(false)} />
    </div>
  );
}
