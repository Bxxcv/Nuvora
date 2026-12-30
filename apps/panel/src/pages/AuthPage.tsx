import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Lock,
  Mail,
  Store,
  User,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  Eye,
  EyeOff,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';
import { apiFetch, ApiRequestError } from '../lib/api';
import type { AppError } from '../types/merchant';

type AuthMode = 'login' | 'register' | 'reset';

export default function AuthPage({ defaultMode = 'login' }: { defaultMode?: AuthMode }) {
  const navigate = useNavigate();
  const { user, tenant, login, registerBusiness, authError, authNotice, clearAuthError, clearAuthNotice } = useAuth();

  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Reset password state
  const [resetError, setResetError] = useState<AppError | null>(null);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user && tenant) {
      navigate('/ringkasan', { replace: true });
    }
  }, [user, tenant, navigate]);

  const switchMode = (next: AuthMode) => {
    clearAuthError();
    clearAuthNotice();
    setResetError(null);
    setResetSuccessMsg(null);
    setMode(next);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await login(email, password);
    setSubmitting(false);
    if (ok) navigate('/ringkasan', { replace: true });
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await registerBusiness({
      businessName,
      ownerName,
      email,
      password,
    });
    setSubmitting(false);
    if (ok) navigate('/ringkasan', { replace: true });
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetSuccessMsg(null);
    setSubmitting(true);

    try {
      const res = await apiFetch<{ message: string }>('/api/v2/panel/auth?action=request-reset', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setResetSuccessMsg(res.message);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setResetError(err.appError);
      } else {
        setResetError({
          code: 'SYNC-01',
          title: 'Gagal Menghubungi Server',
          message: 'Permintaan reset kata sandi gagal karena koneksi terputus.',
          action: 'Coba lagi beberapa saat kemudian.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen nuvora-grid-bg flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Branding & Landing Aesthetic Column */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-6 space-y-6 text-center lg:text-left"
        >
          <div className="inline-flex items-center gap-3 rounded-2xl border border-blue-100 bg-white px-4 py-2 shadow-xs">
            <img
              src="/nuvora-logo.jpg"
              alt="Logo Nuvora"
              className="h-9 w-9 rounded-xl object-contain"
            />
            <div className="text-left">
              <span className="font-display text-lg font-extrabold tracking-tight text-[#0B1536]">
                Nuvora
              </span>
              <span className="ml-2 rounded-full bg-[#EBF1FF] px-2.5 py-0.5 text-[11px] font-bold text-[#013EFB]">
                Panel Merchant
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.15] tracking-tight text-[#0B1536]">
              Kelola Penjualan, Tim & Outlet dalam{' '}
              <span className="text-[#013EFB]">Satu Panel Ramah</span>
            </h1>
            <p className="text-base sm:text-lg text-[#526082] leading-relaxed max-w-xl mx-auto lg:mx-0">
              Daftarkan usaha Anda dalam hitungan detik dan langsung pantau ringkasan harian,
              kehadiran tim, serta izin Supervisor Absensi tanpa setup yang rumit.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-xl mx-auto lg:mx-0 text-left">
            {[
              {
                icon: Sparkles,
                title: 'Langsung Masuk Ringkasan',
                desc: 'Tanpa wizard panjang — daftar usaha langsung buka dashboard.',
              },
              {
                icon: ShieldCheck,
                title: 'Khusus Pemilik Usaha',
                desc: 'Guard otomatis menolak akun Karyawan masuk ke panel merchant.',
              },
            ].map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-blue-100/90 bg-white/90 p-4 shadow-xs card-hover"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF1FF] text-[#013EFB]">
                    <Icon className="h-4.5 w-4.5" strokeWidth={1.75} />
                  </div>
                  <h3 className="mt-3 font-display text-sm font-bold text-[#0B1536]">
                    {feature.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#526082]">{feature.desc}</p>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Right Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="lg:col-span-6 w-full max-w-md mx-auto"
        >
          <div className="rounded-3xl border border-blue-100 bg-white p-6 sm:p-8 shadow-xl shadow-[#013EFB]/8">
            {mode !== 'reset' && (
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F3F7FF] p-1.5 mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  aria-pressed={mode === 'login'}
                  className={`rounded-xl py-2.5 text-sm font-semibold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-[#013EFB] shadow-xs'
                      : 'text-[#526082] hover:text-[#0B1536]'
                  }`}
                >
                  Masuk Pemilik
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  aria-pressed={mode === 'register'}
                  className={`rounded-xl py-2.5 text-sm font-semibold transition-all cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-[#013EFB] shadow-xs'
                      : 'text-[#526082] hover:text-[#0B1536]'
                  }`}
                >
                  Daftar Usaha
                </button>
              </div>
            )}

            {authError && mode !== 'reset' && (
              <div className="mb-5">
                <ErrorBanner error={authError} onDismiss={clearAuthError} />
              </div>
            )}

            {authNotice && mode !== 'reset' && (
              <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={2} />
                <p className="leading-relaxed">{authNotice}</p>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label htmlFor="panel-login-email" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                    Email Pemilik
                  </label>
                  <div className="relative">
                    <Mail
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                      strokeWidth={1.75}
                    />
                    <input
                      id="panel-login-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      enterKeyHint="next"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="pemilik@usahaku.id"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="panel-login-password" className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                      Kata Sandi
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-semibold text-[#013EFB] hover:underline cursor-pointer"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                      strokeWidth={1.75}
                    />
                    <input
                      id="panel-login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="done"
                      required
                      minLength={6}
                      maxLength={72}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-11 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4.5 w-4.5" strokeWidth={1.75} /> : <Eye className="h-4.5 w-4.5" strokeWidth={1.75} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#013EFB] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC] transition-all cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Memverifikasi Akun...' : 'Masuk ke Panel Merchant'}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </button>

              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div>
                  <label htmlFor="panel-register-business" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                    Nama Usaha / Brand
                  </label>
                  <div className="relative">
                    <Store
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                      strokeWidth={1.75}
                    />
                    <input
                      id="panel-register-business"
                      name="business_name"
                      type="text"
                      autoComplete="organization"
                      autoCapitalize="words"
                      enterKeyHint="next"
                      required
                      maxLength={80}
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Contoh: Kedai Kopi Senja"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="panel-register-owner" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                    Nama Pemilik (Opsional)
                  </label>
                  <div className="relative">
                    <User
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                      strokeWidth={1.75}
                    />
                    <input
                      id="panel-register-owner"
                      name="owner_name"
                      type="text"
                      autoComplete="name"
                      autoCapitalize="words"
                      enterKeyHint="next"
                      maxLength={80}
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Nama Anda sebagai Pemilik"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="panel-register-email" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                    Email Pemilik
                  </label>
                  <div className="relative">
                    <Mail
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                      strokeWidth={1.75}
                    />
                    <input
                      id="panel-register-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      required
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@usahaku.id"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="panel-register-password" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                      strokeWidth={1.75}
                    />
                    <input
                      id="panel-register-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="done"
                      required
                      minLength={6}
                      maxLength={72}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-11 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      aria-pressed={showPassword}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4.5 w-4.5" strokeWidth={1.75} /> : <Eye className="h-4.5 w-4.5" strokeWidth={1.75} />}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F3F7FF] px-3.5 py-2.5 text-xs text-[#526082] flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#013EFB] shrink-0" strokeWidth={1.75} />
                  <span>Otomatis mendapatkan paket Gratis (kuota 6 akun aktif: pemilik + 5 karyawan).</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#013EFB] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC] transition-all cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Membuat Tenant & Akun...' : 'Daftar Usaha & Masuk'}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526082] hover:text-[#013EFB] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Kembali ke Masuk
                </button>

                <div>
                  <h2 className="font-display text-xl font-bold text-[#0B1536]">
                    Lupa Kata Sandi
                  </h2>
                  <p className="mt-1 text-xs text-[#526082]">
                    Masukkan email terdaftar. Kami akan mengirim tautan untuk membuat kata sandi baru.
                  </p>
                </div>

                {resetError && (
                  <ErrorBanner error={resetError} onDismiss={() => setResetError(null)} />
                )}

                {resetSuccessMsg ? (
                  <SuccessBanner
                    title="Cek Email Anda"
                    message={resetSuccessMsg}
                    nextLabel="Kembali ke Masuk"
                    onNext={() => switchMode('login')}
                  />
                ) : (
                  <form onSubmit={handleResetSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="panel-reset-email" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                        Email Terdaftar
                      </label>
                      <div className="relative">
                        <Mail
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400"
                          strokeWidth={1.75}
                        />
                        <input
                          id="panel-reset-email"
                          name="email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          autoCapitalize="none"
                          spellCheck={false}
                          enterKeyHint="send"
                          required
                          maxLength={254}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="pemilik@usahaku.id"
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#013EFB] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC] transition-all cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? 'Mengirim Tautan...' : 'Kirim Tautan Reset Kata Sandi'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
