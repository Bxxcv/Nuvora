import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, tenant, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F7FF] flex flex-col items-center justify-center p-6">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-100 bg-white p-1.5 shadow-sm animate-pulse">
          <img src="/nuvora-logo.jpg" alt="Nuvora" className="h-full w-full object-contain" />
        </div>
        <p className="mt-4 font-display text-sm font-semibold text-[#526082]">
          Memverifikasi akses Pemilik Nuvora...
        </p>
      </div>
    );
  }

  if (!user || !tenant) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
