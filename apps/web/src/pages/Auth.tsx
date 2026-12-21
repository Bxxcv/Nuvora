import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff, Loader2, LogIn, Store, WifiOff } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { configurationError, isSupabaseConfigured } from '../lib/api';
import { panelUrl } from '../lib/panel';
import { NuvoraLogo } from '../components/NuvoraLogo';
import ErrorNotice from '../components/ErrorNotice';

export default function AuthPage() {
  const { signIn, authError, clearAuthError, connection } = usePos();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await signIn(email, password);
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (authError?.cause.includes('Konfigurasi server')) {
      window.location.reload();
      return;
    }
    clearAuthError();
    passwordRef.current?.focus();
  };

  const configError = !isSupabaseConfigured ? configurationError('Layanan belum siap') : null;

  return (
    <div className="scroll-thin h-dvh overflow-y-auto bg-[#F4F6FA]">
      <div className="mx-auto grid min-h-full max-w-[1060px] items-center gap-6 px-4 py-6 lg:grid-cols-[1fr_420px] lg:gap-10 lg:px-8">
        <div className="relative hidden overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0C1B36] via-[#132A52] to-[#1B3C77] p-9 text-white lg:block">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[var(--accent)] opacity-25 blur-3xl" />
          <NuvoraLogo size={56} className="relative" />
          <div className="relative mt-8 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8FB6FF]">Nuvora POS</div>
          <h1 className="relative mt-2 max-w-[360px] text-[30px] font-extrabold leading-tight tracking-[-0.04em]">
            Kasir modern untuk UMKM Indonesia.
          </h1>
          <p className="relative mt-3 max-w-[340px] text-[12.5px] leading-relaxed text-white/60">
            Kelola produk, transaksi tunai, stok, struk, dan laporan harian dalam satu aplikasi yang bisa dipasang di perangkat.
          </p>
          <div className="relative mt-10 space-y-3 text-[12px] text-white/75">
            <div className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-[9px] bg-white/10"><Store size={14} /></span> Satu akun untuk satu usaha</div>
            <div className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-[9px] bg-white/10"><LogIn size={14} /></span> Data usaha terpisah aman per tenant</div>
          </div>
        </div>

        <div className="w-full">
          {connection === 'offline' && (
            <div className="mb-4 flex items-start gap-2.5 rounded-[12px] border border-amber-200 bg-amber-50 p-3.5 text-[11.5px] leading-relaxed text-amber-800">
              <WifiOff size={16} className="mt-0.5 shrink-0" />
              <div><b>Tidak ada koneksi internet.</b> Login tidak dapat diproses sampai koneksi pulih.</div>
            </div>
          )}
          <div className="card p-5 sm:p-7">
            <div className="flex items-center gap-3 lg:hidden">
              <NuvoraLogo size={38} />
              <div>
                <div className="text-[17px] font-extrabold tracking-[-0.03em] text-[#101C34]">Nuvora<span className="text-[var(--accent)]"> POS</span></div>
                <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Point of Sale</div>
              </div>
            </div>
            <h2 className="mt-4 text-[20px] font-extrabold tracking-[-0.03em] text-[#101C34] lg:mt-0">
              Masuk ke kasir
            </h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
              Gunakan email dan password akun yang dibuat Pemilik melalui Panel Merchant.
            </p>

            {configError && <div className="mt-4"><ErrorNotice error={configError} onNext={() => window.location.reload()} /></div>}
            {authError && !configError && <div className="mt-4"><ErrorNotice error={authError} onNext={handleNext} /></div>}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div>
                <label className="form-label" htmlFor="email">Email</label>
                <input id="email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} placeholder="nama@usaha.com" className="input" autoComplete="email" autoCapitalize="none" spellCheck={false} enterKeyHint="next" required />
              </div>
              <div>
                <label className="form-label" htmlFor="password">Password</label>
                <div className="relative">
                  <input id="password" ref={passwordRef} type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} maxLength={72} placeholder="Masukkan password" className="input pr-11" autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done" minLength={6} required />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    aria-pressed={showPassword}
                    title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={submitting || connection === 'offline'} className="btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-[12.5px] disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? <Loader2 size={15} className="animate-spin" /> : <LogIn size={15} />}
                {submitting ? 'Memproses…' : connection === 'offline' ? 'Menunggu koneksi…' : 'Masuk'}
              </button>
            </form>
            <div className="mt-4 space-y-1.5 text-center text-[10.5px] leading-relaxed text-slate-500">
              <p>
                Belum punya akun usaha?{' '}
                <a href={panelUrl('/daftar')} className="font-semibold text-[var(--accent)] hover:underline">Daftar di Panel Merchant</a>
              </p>
              <p>Akun karyawan dibuat oleh Pemilik melalui Panel Merchant.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TenantSetupPage() {
  const { signOut, authError } = usePos();

  return (
    <div className="scroll-thin flex h-dvh items-center justify-center overflow-y-auto bg-[#F4F6FA] p-4">
      <div className="w-full max-w-[420px]">
        <div className="card p-6">
          <div className="flex items-center gap-3">
            <NuvoraLogo size={40} />
            <div>
              <div className="text-[17px] font-extrabold tracking-[-0.03em] text-[#101C34]">Nuvora<span className="text-[var(--accent)]"> POS</span></div>
              <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Akun Belum Terhubung</div>
            </div>
          </div>
          <h2 className="mt-5 text-[19px] font-extrabold tracking-[-0.03em] text-[#101C34]">Akun belum terhubung ke usaha</h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
            Minta Pemilik usaha menambahkan akun Anda melalui menu Karyawan di Panel Merchant, lalu masuk kembali.
          </p>
          {authError && <div className="mt-4"><ErrorNotice error={authError} onNext={() => void signOut()} /></div>}
          <a href={panelUrl('/login')} className="btn-primary mt-5 flex w-full items-center justify-center gap-2 py-2.5 text-[12.5px]">
            <Store size={15} />
            Buka Panel Merchant
          </a>
          <button type="button" onClick={() => void signOut()} className="mt-4 w-full text-center text-[11px] font-semibold text-slate-500 hover:text-slate-700">Keluar dari akun</button>
        </div>
      </div>
    </div>
  );
}
