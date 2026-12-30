import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AuthPage from './pages/AuthPage';

const Layout = lazy(() => import('./components/Layout'));
const RingkasanPage = lazy(() => import('./pages/RingkasanPage'));
const KaryawanPage = lazy(() => import('./pages/KaryawanPage'));
const ProdukPage = lazy(() => import('./pages/ProdukPage'));
const StokPage = lazy(() => import('./pages/StokPage'));
const AbsensiPage = lazy(() => import('./pages/AbsensiPage'));
const LaporanPage = lazy(() => import('./pages/LaporanPage'));
const KeuanganPage = lazy(() => import('./pages/FinanceMonitorPage'));
const PersetujuanPage = lazy(() => import('./pages/PersetujuanPage'));
const TransaksiPage = lazy(() => import('./pages/TransaksiPage'));
const PengaturanPage = lazy(() => import('./pages/PengaturanPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] text-sm font-semibold text-slate-500">
              Memuat Nuvora…
            </div>
          }
        >
          <Routes>
            <Route path="/login" element={<AuthPage key="login" defaultMode="login" />} />
            <Route path="/daftar" element={<AuthPage key="register" defaultMode="register" />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/ringkasan" replace />} />
              <Route path="ringkasan" element={<RingkasanPage />} />
              <Route path="karyawan" element={<KaryawanPage />} />
              <Route path="produk" element={<ProdukPage />} />
              <Route path="stok" element={<StokPage />} />
              <Route path="keuangan" element={<KeuanganPage />} />
              <Route path="absensi" element={<AbsensiPage />} />
              <Route path="laporan" element={<LaporanPage />} />
              <Route path="persetujuan" element={<PersetujuanPage />} />
              <Route path="transaksi" element={<TransaksiPage />} />
              <Route path="pengaturan" element={<PengaturanPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/ringkasan" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
