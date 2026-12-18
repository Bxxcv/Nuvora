import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { PosProvider, usePos } from './contexts/PosContext';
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
import Pengaturan from './pages/Pengaturan';
import ChatLayanan from './pages/ChatLayanan';

function Shell() {
  const { loading, error, refresh, connection } = usePos();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
        {connection === 'offline' && (
          <div role="status" className="flex shrink-0 items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-900">
            <WifiOff size={14} className="shrink-0" />
            Mode Offline: tidak ada koneksi internet. Data tidak dapat dimuat atau transaksi disimpan sampai koneksi pulih.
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
                  <Route path="/laporan" element={<Laporan />} />
                  <Route path="/pengaturan" element={<Pengaturan />} />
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

function AppGate() {
  const { authLoading, profileLoading, session, profile } = usePos();

  if (authLoading || (session && !profile && profileLoading)) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-[#F7F8FC] text-slate-500">
        <Loader2 size={22} className="animate-spin text-[var(--accent)]" />
        <div className="text-[12px] font-semibold">Memeriksa sesi…</div>
      </div>
    );
  }
  if (!session) return <AuthPage />;
  if (!profile) return <TenantSetupPage />;
  return <Shell />;
}

export default function App() {
  return (
    <HashRouter>
      <PosProvider>
        <AppGate />
      </PosProvider>
    </HashRouter>
  );
}
