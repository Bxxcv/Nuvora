import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import supabase from '../lib/supabase';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';
import type { AppError } from '../types/merchant';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { user, session, loading, logout } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError({
        code: 'VAL-01',
        title: 'Kata Sandi Terlalu Pendek',
        message: 'Kata sandi baru minimal terdiri dari 6 karakter.',
        action: 'Tulis kata sandi minimal 6 karakter lalu simpan kembali.',
      });
      return;
    }
    if (password !== confirmPassword) {
      setError({
        code: 'VAL-01',
        title: 'Konfirmasi Kata Sandi Tidak Cocok',
        message: 'Isian kata sandi baru dan ulangi kata sandi belum sama.',
        action: 'Ketik ulang kata sandi yang sama pada kedua kolom.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        const lower = String(updateError.message || '').toLowerCase();
        setError({
          code: lower.includes('expired') || lower.includes('session') ? 'LOGIN-03' : 'SYS-00',
          title: 'Gagal Memperbarui Kata Sandi',
          message:
            updateError.message ||
            'Tautan reset mungkin sudah kedaluwarsa atau sesi pemulihan tidak lagi aktif.',
          action: 'Minta tautan reset baru dari halaman Masuk lalu coba lagi.',
        });
        return;
      }
      setSuccess(true);
    } catch {
      setError({
        code: 'SYNC-01',
        title: 'Gagal Koneksi ke Server Nuvora',
        message: 'Permintaan pembaruan kata sandi tidak dapat dikirim ke server.',
        action: 'Periksa koneksi internet lalu coba simpan kembali.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackToLogin = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen nuvora-grid-bg flex items-center justify-center py-10 px-4 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md rounded-3xl border border-blue-100 bg-white p-6 sm:p-8 shadow-xl shadow-[#013EFB]/8"
      >
        <div className="inline-flex items-center gap-3 rounded-2xl border border-blue-100 bg-[#F8FAFF] px-3.5 py-2">
          <img
            src="/nuvora-logo.jpg"
            alt="Logo Nuvora"
            className="h-8 w-8 rounded-xl object-contain"
          />
          <div>
            <span className="font-display text-base font-extrabold tracking-tight text-[#0B1536]">
              Nuvora
            </span>
            <span className="ml-2 rounded-full bg-[#EBF1FF] px-2 py-0.5 text-[10px] font-bold text-[#013EFB]">
              Panel Merchant
            </span>
          </div>
        </div>

        {loading ? (
          <p className="mt-6 text-sm text-[#526082]">Memeriksa sesi pemulihan akun...</p>
        ) : success ? (
          <div className="mt-6 space-y-4">
            <SuccessBanner
              title="Kata Sandi Berhasil Diperbarui"
              message="Kata sandi baru sudah tersimpan. Silakan masuk kembali menggunakan kata sandi tersebut."
              nextLabel="Ke Halaman Masuk"
              onNext={handleBackToLogin}
            />
          </div>
        ) : !user || !session ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div>
                <h1 className="font-display text-lg font-bold text-[#0B1536]">
                  Tautan Reset Tidak Valid
                </h1>
                <p className="text-xs text-[#526082]">
                  Sesi pemulihan tidak ditemukan atau sudah kedaluwarsa.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#013EFB] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC] transition-all cursor-pointer"
            >
              Kembali ke Halaman Masuk
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <h1 className="font-display text-xl font-bold text-[#0B1536]">
                Buat Kata Sandi Baru
              </h1>
              <p className="mt-1 text-xs text-[#526082]">
                Masukkan kata sandi baru untuk akun <span className="font-semibold">{user.email}</span>.
              </p>
            </div>

            {error && <ErrorBanner error={error} onDismiss={() => setError(null)} />}

            <div>
              <label htmlFor="reset-new-password" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  id="reset-new-password"
                  name="new_password"
                  type="password"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  required
                  minLength={6}
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  aria-invalid={Boolean(error)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reset-confirm-password" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                Ulangi Kata Sandi Baru
              </label>
              <div className="relative">
                <KeyRound
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  id="reset-confirm-password"
                  name="confirm_password"
                  type="password"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  required
                  minLength={6}
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang kata sandi baru"
                  aria-invalid={Boolean(error)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#013EFB] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC] transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Menyimpan Kata Sandi...' : 'Simpan Kata Sandi Baru'}
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
