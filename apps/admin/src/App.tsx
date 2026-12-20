import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './components/UI';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import OverviewPage from './pages/OverviewPage';
import TenantsPage from './pages/TenantsPage';
import TenantDetailPage from './pages/TenantDetailPage';
import UsersPage from './pages/UsersPage';
import SupportChatPage from './pages/SupportChatPage';
import BillingPage from './pages/BillingPage';
import CommissionsPage from './pages/CommissionsPage';
import AuditLogPage from './pages/AuditLogPage';
import SystemHealthPage from './pages/SystemHealthPage';
import FlagsAnnouncementsPage from './pages/FlagsAnnouncementsPage';
import AdminsPage from './pages/AdminsPage';
import NotificationsPage from './pages/NotificationsPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';

function PermissionRoute({ perm, children }: { perm: string; children: React.ReactNode }) {
  const { admin } = useAuth();
  const perms = admin?.permissions || [];
  const allowed = admin?.role === 'Super Admin'
    || (perm === 'laporan' ? ['usaha', 'langganan', 'audit'].some((p) => perms.includes(p)) : perms.includes(perm));
  if (!allowed) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <div className="font-bold">Akses modul ditolak</div>
        <p className="mt-1 text-xs leading-relaxed">Akun Anda tidak memiliki izin untuk membuka modul ini. Minta Super Admin menambah izin modul melalui menu Admin &amp; Operator.</p>
      </div>
    );
  }
  return <>{children}</>;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { admin, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FB]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-3 border-[#0047FF] border-t-transparent animate-spin" />
          <span className="text-xs font-semibold text-slate-500">Memuat konsol Nuvora...</span>
        </div>
      </div>
    );
  }
  if (!admin) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/reset-password" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<PermissionRoute perm="ringkasan"><OverviewPage /></PermissionRoute>} />
              <Route path="usaha" element={<PermissionRoute perm="usaha"><TenantsPage /></PermissionRoute>} />
              <Route path="usaha/:id" element={<PermissionRoute perm="usaha"><TenantDetailPage /></PermissionRoute>} />
              <Route path="pengguna" element={<PermissionRoute perm="pengguna"><UsersPage /></PermissionRoute>} />
              <Route path="chat-layanan" element={<PermissionRoute perm="pengguna"><SupportChatPage /></PermissionRoute>} />
              <Route path="langganan" element={<PermissionRoute perm="langganan"><BillingPage /></PermissionRoute>} />
              <Route path="komisi" element={<PermissionRoute perm="komisi"><CommissionsPage /></PermissionRoute>} />
              <Route path="audit-log" element={<PermissionRoute perm="audit"><AuditLogPage /></PermissionRoute>} />
              <Route path="kesehatan-sistem" element={<PermissionRoute perm="sistem"><SystemHealthPage /></PermissionRoute>} />
              <Route path="feature-flag" element={<PermissionRoute perm="flag"><FlagsAnnouncementsPage /></PermissionRoute>} />
              <Route path="admin" element={<PermissionRoute perm="admin"><AdminsPage /></PermissionRoute>} />
              <Route path="notifikasi" element={<NotificationsPage />} />
              <Route path="laporan" element={<PermissionRoute perm="laporan"><ReportsPage /></PermissionRoute>} />
              <Route path="pengaturan" element={<PermissionRoute perm="pengaturan"><SettingsPage /></PermissionRoute>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
