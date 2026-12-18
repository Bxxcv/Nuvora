import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Loader2, LogIn, Store, WifiOff } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { configurationError, isSupabaseConfigured } from '../lib/api';
import { NuvoraLogo } from '../components/NuvoraLogo';
import ErrorNotice from '../components/ErrorNotice';

type Mode = 'login' | 'register';

export default function AuthPage() {
  const { signIn, signUp, authError, authNotice, clearAuthError, connection } = usePos();
  const [mode, setMode] = useState<Mode>('login');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  const switchMode = (next: Mode) => {
    setMode(next);
    clearAuthError();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      if (mode === 'login') await signIn(email, password);
      else await signUp(businessName, email, password);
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
              <div><b>Tidak ada koneksi internet.</b> Login dan pendaftaran tidak dapat diproses sampai koneksi pulih.</div>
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
              {mode === 'login' ? 'Masuk ke kasir' : 'Daftarkan usaha'}
            </h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
              {mode === 'login' ? 'Gunakan email dan password akun Nuvora Anda.' : 'Buat akun pemilik dan usaha baru dengan email dan password.'}
            </p>

            <div className="mt-5 grid grid-cols-2 rounded-[11px] border border-[#E9EDF4] bg-[#F7F9FC] p-1">
              <button type="button" onClick={() => switchMode('login')} className={`rounded-[8px] px-3 py-2 text-[11.5px] font-bold transition ${mode === 'login' ? 'bg-white text-[#101C34] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Masuk</button>
              <button type="button" onClick={() => switchMode('register')} className={`rounded-[8px] px-3 py-2 text-[11.5px] font-bold transition ${mode === 'register' ? 'bg-white text-[#101C34] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Daftar Usaha</button>
            </div>

            {authNotice && (
              <div className="mt-4 rounded-[12px] border border-blue-100 bg-blue-50 p-3.5 text-[11.5px] leading-relaxed text-blue-800">{authNotice}</div>
            )}
            {configError && <div className="mt-4"><ErrorNotice error={configError} onNext={() => window.location.reload()} /></div>}
            {authError && !configError && <div className="mt-4"><ErrorNotice error={authError} onNext={handleNext} /></div>}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="form-label" htmlFor="business-name">Nama Usaha</label>
                  <input id="business-name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Contoh: Warung Bu Sari" className="input" autoComplete="organization" required />
                </div>
              )}
              <div>
                <label className="form-label" htmlFor="email">Email</label>
                <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@usaha.com" className="input" autoComplete="email" required />
              </div>
              <div>
                <label className="form-label" htmlFor="password">Password</label>
                <input id="password" ref={passwordRef} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 6 karakter" className="input" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} required />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-[12.5px] disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? <Loader2 size={15} className="animate-spin" /> : <LogIn size={15} />}
                {submitting ? 'Memproses…' : mode === 'login' ? 'Masuk' : 'Daftar Usaha'}
              </button>
            </form>
            <p className="mt-4 text-center text-[10.5px] leading-relaxed text-slate-400">
              {mode === 'login' ? 'Belum punya akun? Pilih Daftar Usaha.' : 'Sudah punya akun? Pilih Masuk.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TenantSetupPage() {
  const { createTenant, signOut, authError, authNotice, clearAuthError, connection } = usePos();
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await createTenant(name);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="scroll-thin flex h-dvh items-center justify-center overflow-y-auto bg-[#F4F6FA] p-4">
      <div className="w-full max-w-[420px]">
        {connection === 'offline' && (
          <div className="mb-4 flex items-start gap-2.5 rounded-[12px] border border-amber-200 bg-amber-50 p-3.5 text-[11.5px] leading-relaxed text-amber-800">
            <WifiOff size={16} className="mt-0.5 shrink-0" />
            <div><b>Tidak ada koneksi internet.</b> Pendaftaran usaha tidak dapat diproses sampai koneksi pulih.</div>
          </div>
        )}
        <div className="card p-6">
          <div className="flex items-center gap-3">
            <NuvoraLogo size={40} />
            <div>
              <div className="text-[17px] font-extrabold tracking-[-0.03em] text-[#101C34]">Nuvora<span className="text-[var(--accent)]"> POS</span></div>
              <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Daftar Usaha</div>
            </div>
          </div>
          <h2 className="mt-5 text-[19px] font-extrabold tracking-[-0.03em] text-[#101C34]">Daftarkan usaha Anda</h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">Akun Anda belum terhubung ke usaha. Isi nama usaha untuk membuat tenant dan profil pemilik.</p>
          {authNotice && <div className="mt-4 rounded-[12px] border border-blue-100 bg-blue-50 p-3.5 text-[11.5px] leading-relaxed text-blue-800">{authNotice}</div>}
          {authError && <div className="mt-4"><ErrorNotice error={authError} onNext={clearAuthError} /></div>}
          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div>
              <label className="form-label" htmlFor="tenant-name">Nama Usaha</label>
              <input id="tenant-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Warung Bu Sari" className="input" autoComplete="organization" required />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-[12.5px] disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Store size={15} />}
              {submitting ? 'Mendaftarkan…' : 'Daftarkan Usaha'}
            </button>
          </form>
          <button type="button" onClick={() => void signOut()} className="mt-4 w-full text-center text-[11px] font-semibold text-slate-500 hover:text-slate-700">Keluar dari akun</button>
        </div>
      </div>
    </div>
  );
}
