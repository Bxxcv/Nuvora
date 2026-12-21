import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import RingkasanPage from './pages/RingkasanPage';
import KaryawanPage from './pages/KaryawanPage';
import PengaturanPage from './pages/PengaturanPage';
import ResetPasswordPage from './pages/ResetPasswordPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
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
            <Route path="pengaturan" element={<PengaturanPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/ringkasan" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
