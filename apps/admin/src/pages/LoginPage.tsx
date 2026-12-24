import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Lock,
  KeyRound,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldAlert,
} from 'lucide-react';
import NuvoraLogo from '../components/NuvoraLogo';
import { useAuth } from '../contexts/AuthContext';
import supabase from '../lib/supabase';

type Mode = 'login' | 'forgot' | 'reset' | 'denied';

export default function LoginPage() {
  const { login, admin, sessionExpiredMsg, clearSessionExpiredMsg } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<Mode>(() =>
    location.pathname === '/reset-password' ? 'reset' : 'login'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [countdown, setCountdown] = useState('');
  const [deniedEmail, setDeniedEmail] = useState('');

  useEffect(() => {
    if (admin && mode !== 'reset') {
      navigate('/', { replace: true });
    }
  }, [admin, mode, navigate]);

  useEffect(() => {
    if (!lockedUntil) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCountdown('');
      return;
    }
    const tick = () => {
      const diff = new Date(lockedUntil).getTime() - Date.now();
      if (diff <= 0) {
        setLockedUntil(null);
        setCountdown('');
        return;
      }
      const m = Math.floor(diff / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdown(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockedUntil]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    clearSessionExpiredMsg();
    if (!email.trim() || !password) {
      setError('Email dan kata sandi wajib diisi. Lengkapi kedua kolom lalu coba masuk kembali.');
      return;
    }
    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);

    if (!res.ok) {
      if (res.code === 'NOT_SUPER_ADMIN') {
        setDeniedEmail(email.trim());
        setMode('denied');
        return;
      }
      if (res.code === 'LOCKED' && res.locked_until) {
        setLockedUntil(res.locked_until);
      }
      setError(res.error || 'Gagal masuk.');
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Email admin wajib diisi. Tulis email terdaftar lalu kirim ulang tautan.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setInfo('Jika email terdaftar sebagai admin, tautan atur password telah dikirim. Periksa kotak masuk email Anda.');
    } catch (err) {
      const raw = (err as Error)?.message || '';
      if (raw.toLowerCase().includes('rate limit') || raw.toLowerCase().includes('too many')) {
        setError('LOGIN-02 — Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.');
      } else if (raw.toLowerCase().includes('failed to fetch')) {
        setError('SYNC-01 — Koneksi ke server gagal. Periksa internet lalu coba lagi.');
      } else {
        setError(`SYS-00 — Gagal mengirim tautan atur password. ${raw}`.trim());
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (newPass.length < 8) {
      setError('Kata sandi baru minimal 8 karakter. Tulis kata sandi yang lebih panjang lalu simpan kembali.');
      return;
    }
    if (newPass !== confirmPass) {
      setError('Konfirmasi kata sandi tidak cocok. Ketik ulang kata sandi yang sama pada kedua kolom.');
      return;
    }
    setSubmitting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        setError('Tautan atur password tidak valid atau sudah kedaluwarsa. Minta tautan baru melalui menu Lupa password.');
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: newPass });
      if (error) throw error;
      await supabase.auth.signOut().catch(() => {});
      setInfo('Kata sandi baru berhasil disimpan. Silakan masuk kembali.');
      setNewPass('');
      setConfirmPass('');
      setTimeout(() => setMode('login'), 1800);
    } catch (err) {
      const raw = (err as Error)?.message || '';
      setError(raw.toLowerCase().includes('should be different')
        ? 'Kata sandi baru harus berbeda dari kata sandi sebelumnya.'
        : `Gagal menyimpan kata sandi baru. ${raw}`.trim());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7FB]">
      {/* Left Brand Editorial Panel — flat architectural slate, zero glow slop */}
      <div className="hidden lg:flex lg:w-[44%] xl:w-[42%] bg-[#0E172A] text-white flex-col justify-between p-12 border-r border-slate-800">
        <div className="flex items-center gap-3 animate-fade-up">
          <div className="h-11 w-11 rounded-lg bg-white overflow-hidden flex items-center justify-center">
            <img src="/favicon.svg" alt="Logo Nuvora" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="text-xl font-extrabold tracking-tight text-white">Nuvora</div>
            <div className="text-[10px] uppercase tracking-[0.16em] text-slate-400 font-semibold">
              Konsol Super Admin
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="animate-fade-up stagger-1 space-y-4">
            <div className="inline-flex items-center gap-2 border-l-2 border-[#0047FF] pl-3 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
              <i className="bi bi-shield-lock text-[#60A5FA]" />
              Portal Khusus Internal
            </div>
            <h1 className="text-3xl xl:text-[36px] font-extrabold leading-[1.15] tracking-tight text-white">
              Operasional tenant, langganan, dan keamanan dalam satu kendali.
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed max-w-md">
              Dirancang dengan penguncian percobaan gagal otomatis, kontrol sesi aktif lintas perangkat, serta log audit permanen.
            </p>
          </div>

          <div className="border-t border-slate-800 divide-y divide-slate-800/80 max-w-md">
            {[
              { bi: 'bi-journal-check', label: 'Audit Permanen (Append-Only)', desc: 'Tidak tersedia edit maupun hapus log' },
              { bi: 'bi-laptop', label: 'Kontrol Sesi Aktif', desc: 'Sesi admin tercatat dan dapat diputus dari panel' },
              { bi: 'bi-eye-slash', label: 'Masking Data Sensitif', desc: 'Email, telepon, dan IP disamarkan di antarmuka' },
              { bi: 'bi-person-slash', label: 'Tanpa Pendaftaran Mandiri', desc: 'Akun operator hanya dibuat lewat undangan' },
            ].map((item, idx) => (
              <div key={item.label} className={`py-3 flex items-start gap-3 animate-fade-up stagger-${idx + 2}`}>
                <i className={`bi ${item.bi} text-[#60A5FA] text-sm mt-0.5 w-4 text-center shrink-0`} />
                <div>
                  <div className="text-xs font-bold text-slate-100">{item.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-500 flex items-center justify-between pt-6 border-t border-slate-800/70">
          <span>© 2026 Nuvora Platform</span>
          <span className="font-mono text-[11px]">v2.6.0</span>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 flex justify-center">
            <NuvoraLogo size="md" subtitle="Konsol Super Admin" />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8 animate-fade-up">
            {sessionExpiredMsg && mode === 'login' && (
              <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{sessionExpiredMsg}</span>
              </div>
            )}

            {/* LOGIN MODE */}
            {mode === 'login' && (
              <>
                <div className="mb-6">
                  <h2 className="text-xl font-extrabold text-slate-900">Masuk ke Panel Admin</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Hanya akun Super Admin atau Operator terdaftar. Pendaftaran mandiri dinonaktifkan.
                  </p>
                </div>

                {lockedUntil && countdown && (
                  <div role="alert" className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 flex items-start gap-2.5">
                    <Lock className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                    <div>
                      <div className="font-bold">Akun Terkunci Sementara</div>
                      <div className="mt-0.5">
                        Terlalu banyak percobaan gagal. Coba kembali dalam{' '}
                        <span className="font-mono font-bold">{countdown}</span>.
                      </div>
                    </div>
                  </div>
                )}

                {error && (
                  <div id="admin-login-error" role="alert" className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleLogin} noValidate className="space-y-4">
                  <div>
                    <label htmlFor="admin-login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">Email Admin</label>
                    <input
                      id="admin-login-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      maxLength={254}
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setError(''); }}
                      placeholder="admin@nuvora.id"
                      required
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'admin-login-error' : undefined}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0047FF]/25 focus:border-[#0047FF]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="admin-login-password" className="text-xs font-semibold text-slate-700">Kata Sandi</label>
                      <button
                        type="button"
                        onClick={() => { setError(''); setInfo(''); setMode('forgot'); }}
                        className="text-xs font-semibold text-[#0047FF] hover:underline"
                      >
                        Lupa password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="admin-login-password"
                        name="password"
                        type={showPass ? 'text' : 'password'}
                        autoComplete="current-password"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        enterKeyHint="done"
                        maxLength={72}
                        value={password}
                        onChange={(e) => { setPassword(e.target.value); setError(''); }}
                        placeholder="••••••••"
                        required
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? 'admin-login-error' : undefined}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-[#0047FF]/25 focus:border-[#0047FF]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        aria-pressed={showPass}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || Boolean(countdown)}
                    className="w-full rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white font-bold text-sm py-2.5 shadow-sm transition-colors disabled:opacity-60"
                  >
                    {submitting ? 'Memverifikasi...' : 'Masuk ke Konsol'}
                  </button>
                </form>

              </>
            )}

            {/* FORGOT PASSWORD */}
            {mode === 'forgot' && (
              <>
                <button
                  type="button"
                  onClick={() => { setError(''); setInfo(''); setMode('login'); }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-4"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke login
                </button>
                <div className="mb-5">
                  <h2 className="text-xl font-extrabold text-slate-900">Atur Ulang Kata Sandi</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Masukkan email Super Admin terdaftar. Kami akan mengirim tautan atur password baru.
                  </p>
                </div>
                {error && <div role="alert" className="mb-3 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">{error}</div>}
                {info && (
                  <div role="status" className="mb-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-xs text-emerald-800 flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                    <div>
                      <p>{info}</p>
                    </div>
                  </div>
                )}
                <form onSubmit={handleForgot} noValidate className="space-y-4">
                  <div>
                    <label htmlFor="admin-forgot-email" className="block text-xs font-semibold text-slate-700 mb-1.5">Email Admin Terdaftar</label>
                    <input
                      id="admin-forgot-email"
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
                      onChange={(e) => { setEmail(e.target.value); setError(''); }}
                      placeholder="superadmin@nuvora.id"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0047FF]/25 focus:border-[#0047FF]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white font-bold text-sm py-2.5 disabled:opacity-60"
                  >
                    {submitting ? 'Mengirim...' : 'Kirim Tautan Atur Password'}
                  </button>
                </form>
              </>
            )}

            {/* RESET PASSWORD PAGE */}
            {mode === 'reset' && (
              <>
                <button
                  type="button"
                  onClick={() => { setError(''); setInfo(''); setMode('login'); }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-4"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke login
                </button>
                <div className="h-11 w-11 rounded-2xl bg-[#EEF3FF] text-[#0047FF] flex items-center justify-center mb-3">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-extrabold text-slate-900">Atur Password Baru</h2>
                <p className="text-xs text-slate-500 mt-1 mb-5">
                  Buat kata sandi kuat minimal 8 karakter dengan kombinasi huruf, angka, dan simbol.
                </p>
                {error && <div id="admin-reset-error" role="alert" className="mb-3 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">{error}</div>}
                {info && <div role="status" className="mb-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">{info}</div>}
                <form onSubmit={handleResetConfirm} noValidate className="space-y-4">
                  <div>
                    <label htmlFor="admin-new-password" className="block text-xs font-semibold text-slate-700 mb-1.5">Password Baru</label>
                    <input
                      id="admin-new-password"
                      name="new_password"
                      type="password"
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                      required
                      minLength={8}
                      maxLength={72}
                      value={newPass}
                      onChange={(e) => { setNewPass(e.target.value); setError(''); }}
                      placeholder="Minimal 8 karakter"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'admin-reset-error' : undefined}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0047FF]/25 focus:border-[#0047FF]"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-confirm-password" className="block text-xs font-semibold text-slate-700 mb-1.5">Konfirmasi Password Baru</label>
                    <input
                      id="admin-confirm-password"
                      name="confirm_password"
                      type="password"
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="done"
                      required
                      minLength={8}
                      maxLength={72}
                      value={confirmPass}
                      onChange={(e) => { setConfirmPass(e.target.value); setError(''); }}
                      placeholder="Ulangi password baru"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'admin-reset-error' : undefined}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0047FF]/25 focus:border-[#0047FF]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white font-bold text-sm py-2.5 disabled:opacity-60"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Password Baru'}
                  </button>
                </form>
              </>
            )}

            {/* ACCESS DENIED */}
            {mode === 'denied' && (
              <div className="text-center py-4 space-y-4">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
                  <ShieldAlert className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Akses Ditolak</h2>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    Akun <strong className="text-slate-800">{deniedEmail}</strong> bukan merupakan akun Super Admin atau Operator Nuvora. Percobaan ini telah dicatat ke Audit Log keamanan.
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-500">
                  Jika Anda pemilik usaha, silakan masuk melalui panel Pemilik Toko Nuvora.
                </div>
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(''); }}
                  className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2.5"
                >
                  Kembali ke Halaman Login
                </button>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
