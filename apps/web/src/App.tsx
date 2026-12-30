import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, WifiOff, X } from 'lucide-react';
import { useState } from 'react';
import { PosProvider, usePos } from './contexts/PosContext';
import type { AccessReason } from './lib/types';
import ResetPasswordPage from './pages/ResetPassword';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ToastStack from './components/ToastStack';
import ErrorNotice from './components/ErrorNotice';
import { LoadingState } from './components/Skeleton';
import AuthPage, { TenantSetupPage } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Kasir from './pages/Kasir';
import Transaksi from './pages/Transaksi';
import Produk from './pages/Produk';
import Stok from './pages/Stok';
import Pelanggan from './pages/Pelanggan';
import Laporan from './pages/Laporan';
import KeuanganPos from './pages/KeuanganPos';
import Pengaturan from './pages/Pengaturan';
import ChatLayanan from './pages/ChatLayanan';

function Shell() {
  const { loading, error, refresh, connection, announcements, flags } = usePos();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dismissedAnnouncements, setDismissedAnnouncements] = useState<number[]>([]);
  const banners = announcements.filter((a) => a.show_as_banner && !dismissedAnnouncements.includes(a.id));
  const ownerPanelEnabled = flags.panel_pemilik !== false;

  return (
    <div className="flex h-dvh min-h-0 w-full overflow-hidden bg-[#F7F8FC] text-slate-900">
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Tutup navigasi"
          className="fixed inset-0 z-[60] bg-[#0C1B36]/45 backdrop-blur-[2px] xl:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <Sidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Header onMenuClick={() => setMobileNavOpen(true)} />
        {banners.map((a) => {
          const tone = a.type === 'maintenance' || a.type === 'peringatan'
            ? 'border-amber-200 bg-amber-50 text-amber-950'
            : a.type === 'rilis'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-blue-200 bg-blue-50 text-blue-950';
          return (
            <div key={a.id} role="status" className={`flex shrink-0 items-start justify-between gap-3 border-b px-3 py-2 text-[11.5px] leading-relaxed sm:px-5 ${tone}`}>
              <div className="min-w-0"><span className="font-bold">{a.title}</span> — {a.message}</div>
              <button
                type="button"
                aria-label="Tutup pengumuman"
                onClick={() => setDismissedAnnouncements((prev) => [...prev, a.id])}
                className="mt-0.5 shrink-0 rounded p-0.5 opacity-70 transition hover:bg-black/5 hover:opacity-100"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
        {connection === 'offline' && (
          <div role="status" className="flex shrink-0 items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-900">
            <WifiOff size={14} className="shrink-0" />
            Mode Offline: tidak ada koneksi internet. Transaksi disimpan di perangkat dan dikirim otomatis saat koneksi pulih.
          </div>
        )}
        <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
          {error ? (
            <div className="flex h-full flex-col items-center justify-center p-4">
              <div className="w-full max-w-[420px]">
                <ErrorNotice error={error} onNext={() => void refresh()} />
              </div>
            </div>
          ) : loading ? (
            <LoadingState />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname + location.search}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="h-full"
              >
                <Routes location={location}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/kasir" element={<Kasir />} />
                  <Route path="/transaksi" element={<Transaksi />} />
                  <Route path="/produk" element={<Produk />} />
                  <Route path="/stok" element={<Stok />} />
                  <Route path="/pelanggan" element={<Pelanggan />} />
                  <Route path="/laporan" element={ownerPanelEnabled ? <Laporan /> : <Navigate to="/" replace />} />
                  <Route path="/keuangan" element={<KeuanganPos />} />
                  <Route path="/pengaturan" element={ownerPanelEnabled ? <Pengaturan /> : <Navigate to="/" replace />} />
                  <Route path="/chat-layanan" element={<ChatLayanan />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>
      <ToastStack />
    </div>
  );
}

const ACCESS_COPY: Record<Exclude<AccessReason, 'LOGIN_REQUIRED' | 'MAINTENANCE'>, { title: string; body: string }> = {
  AKUN_DISUSPEND: {
    title: 'Akun Anda sedang disuspend',
    body: 'Akun ini dinonaktifkan sementara oleh admin Nuvora. Hubungi pemilik atau admin untuk mengaktifkan kembali.',
  },
  AKUN_DIBANNED: {
    title: 'Akun Anda diblokir',
    body: 'Akun ini diblokir oleh admin Nuvora. Hubungi admin untuk informasi lebih lanjut.',
  },
  SESI_DIPUTUS: {
    title: 'Sesi login diputus admin',
    body: 'Sesi di perangkat ini sudah diputus dari panel admin. Silakan masuk kembali dengan akun Anda.',
  },
  TENANT_DISUSPEND: {
    title: 'Usaha Anda sedang disuspend',
    body: 'Akses usaha ini dinonaktifkan sementara oleh admin Nuvora. Data tetap aman. Hubungi admin untuk mengaktifkan kembali.',
  },
  TENANT_EXPIRED: {
    title: 'Masa aktif usaha sudah berakhir',
    body: 'Akses usaha ini berakhir karena masa aktif langganan habis. Hubungi admin Nuvora untuk perpanjangan.',
  },
};

function AccessBlockedPage({ reason, maintenanceMessage, detail }: { reason: AccessReason | null; maintenanceMessage?: string; detail?: string }) {
  const { signOut } = usePos();
  const isMaintenance = reason === 'MAINTENANCE';
  const copy = isMaintenance
    ? {
        title: 'Nuvora sedang dalam pemeliharaan',
        body: maintenanceMessage || 'Sistem sedang dalam pemeliharaan terjadwal. Coba lagi beberapa saat lagi. Data Anda tetap aman.',
      }
    : reason && reason !== 'LOGIN_REQUIRED'
      ? ACCESS_COPY[reason]
      : {
          title: 'Akses belum dapat diperiksa',
          body: detail || 'Aplikasi gagal memeriksa status akun karena koneksi ke server terputus. Periksa internet lalu muat ulang halaman.',
        };
  const signOutSafely = () => {
    void signOut().catch(() => window.location.reload());
  };

  return (
    <div className="flex h-dvh items-center justify-center overflow-y-auto bg-[#F4F6FA] p-4">
      <div className="card w-full max-w-[440px] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
          <i className="bi bi-shield-exclamation text-xl" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-[19px] font-extrabold tracking-[-0.03em] text-[#101C34]">{copy.title}</h1>
        <p className="mt-2 text-[12px] leading-relaxed text-slate-500">{copy.body}</p>
        {reason && reason !== 'LOGIN_REQUIRED' && (
          <p className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">Kode: {reason}</p>
        )}
        <div className="mt-6 flex flex-col gap-2">
          {isMaintenance ? (
            <>
              <button type="button" onClick={() => window.location.reload()} className="btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-[12.5px]">
                Muat ulang halaman
              </button>
              <button type="button" onClick={signOutSafely} className="w-full rounded-lg px-3 py-2 text-[11.5px] font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-700">
                Keluar dari akun
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={signOutSafely} className="btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-[12.5px]">
                Keluar &amp; masuk kembali
              </button>
              {!reason || reason === 'LOGIN_REQUIRED' ? (
                <button type="button" onClick={() => window.location.reload()} className="w-full rounded-lg px-3 py-2 text-[11.5px] font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-700">
                  Muat ulang halaman
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function AppGate() {
  const { authLoading, profileLoading, session, profile, access } = usePos();

  if (authLoading || (session && profileLoading)) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-[#F7F8FC] text-slate-500">
        <Loader2 size={22} className="animate-spin text-[var(--accent)]" />
        <div className="text-[12px] font-semibold">Memeriksa sesi…</div>
      </div>
    );
  }
  if (!session) return <AuthPage />;
  if (!access) return <AccessBlockedPage reason={null} />;
  if (!access.allowed) return <AccessBlockedPage reason={access.reason} maintenanceMessage={access.maintenance_message} />;
  if (!profile) return <TenantSetupPage />;
  return <Shell />;
}

function isRecoveryUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('reset') === 'password') return true;
    const hash = url.hash.replace(/^#/, '');
    if (!hash) return false;
    const hashParams = new URLSearchParams(hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : hash);
    return hashParams.get('type') === 'recovery' || /(?:^|[?&])type=recovery(?:&|$)/.test(hash);
  } catch {
    return false;
  }
}

function clearRecoveryUrl() {
  if (typeof window === 'undefined') return;
  window.history.replaceState({}, document.title, window.location.pathname || '/');
}

export default function App() {
  const [recovery, setRecovery] = useState(isRecoveryUrl);
  return (
    <HashRouter>
      <PosProvider>
        {recovery ? (
          <ResetPasswordPage onDone={() => { clearRecoveryUrl(); setRecovery(false); }} />
        ) : (
          <AppGate />
        )}
      </PosProvider>
    </HashRouter>
  );
}
