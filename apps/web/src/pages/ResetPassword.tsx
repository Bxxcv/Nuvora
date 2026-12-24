import { useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, WifiOff } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { supabase } from '../lib/api';
import { NuvoraLogo } from '../components/NuvoraLogo';

function friendlyResetError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('should be at least') || lower.includes('weak password')) return 'Password terlalu pendek. Gunakan minimal 6 karakter.';
  if (lower.includes('should be different') || lower.includes('same password')) return 'Password baru harus berbeda dari password lama.';
  if (lower.includes('session') || lower.includes('jwt') || lower.includes('expired')) return 'Tautan reset sudah tidak berlaku. Minta admin mengirim ulang email reset.';
  return 'Password gagal diubah. Periksa koneksi lalu coba lagi.';
}

export default function ResetPasswordPage({ onDone }: { onDone: () => void }) {
  const { authLoading, session, connection } = usePos();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    if (password.length < 6) {
      setError('Password terlalu pendek. Gunakan minimal 6 karakter.');
      return;
    }
    if (password !== confirm) {
      setError('Konfirmasi password tidak sama. Ketik ulang password yang sama.');
      return;
    }
    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(friendlyResetError(updateError.message));
        return;
      }
      setDone(true);
    } catch {
      setError('Password gagal diubah karena koneksi terputus. Periksa internet lalu coba lagi.');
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
            <div><b>Tidak ada koneksi internet.</b> Password tidak dapat diubah sampai koneksi pulih.</div>
          </div>
        )}
        <div className="card p-6">
          <div className="flex items-center gap-3">
            <NuvoraLogo size={40} />
            <div>
              <div className="text-[17px] font-extrabold tracking-[-0.03em] text-[#101C34]">Nuvora<span className="text-[var(--accent)]"> POS</span></div>
              <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Reset Password</div>
            </div>
          </div>

          {authLoading ? (
            <div className="mt-8 flex flex-col items-center gap-3 py-6 text-slate-500">
              <Loader2 size={22} className="animate-spin text-[var(--accent)]" />
              <div className="text-[12px] font-semibold">Memeriksa tautan reset…</div>
            </div>
          ) : done ? (
            <div className="mt-5">
              <h2 className="text-[19px] font-extrabold tracking-[-0.03em] text-[#101C34]">Password berhasil diubah</h2>
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">Gunakan password baru untuk masuk. Semua perangkat lain yang masih memakai password lama akan diminta masuk ulang.</p>
              <button type="button" onClick={onDone} className="btn-primary mt-5 flex w-full items-center justify-center gap-2 py-2.5 text-[12.5px]">
                <KeyRound size={15} />
                Lanjut ke aplikasi
              </button>
            </div>
          ) : !session ? (
            <div className="mt-5">
              <h2 className="text-[19px] font-extrabold tracking-[-0.03em] text-[#101C34]">Tautan reset tidak valid</h2>
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">Tautan sudah kedaluwarsa atau pernah dipakai. Minta admin Nuvora mengirim ulang email reset password.</p>
              <button type="button" onClick={onDone} className="btn-primary mt-5 flex w-full items-center justify-center gap-2 py-2.5 text-[12.5px]">
                Kembali ke halaman masuk
              </button>
            </div>
          ) : (
            <>
              <h2 className="mt-5 text-[19px] font-extrabold tracking-[-0.03em] text-[#101C34]">Atur ulang password</h2>
              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">Masukkan password baru untuk akun {session.user.email}.</p>
              {error && (
                <div id="reset-password-error" role="alert" className="mt-4 rounded-[12px] border border-rose-200 bg-rose-50 p-3.5 text-[11.5px] leading-relaxed text-rose-800">
                  {error}
                </div>
              )}
              <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
                <div>
                  <label className="form-label" htmlFor="new-password">Password Baru</label>
                  <div className="relative">
                    <input
                      id="new-password"
                      name="new_password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); setError(''); }}
                      maxLength={72}
                      placeholder="Minimal 6 karakter"
                      className={`input pr-11 ${error ? 'border-rose-300' : ''}`}
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                      minLength={6}
                      required
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'reset-password-error' : undefined}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      aria-pressed={showPassword}
                      className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="form-label" htmlFor="confirm-password">Ulangi Password Baru</label>
                  <input
                    id="confirm-password"
                    name="confirm_password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirm}
                    onChange={(e) => { setConfirm(e.target.value); setError(''); }}
                    maxLength={72}
                    placeholder="Ketik ulang password baru"
                    className={`input ${error ? 'border-rose-300' : ''}`}
                    autoComplete="new-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    minLength={6}
                    required
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'reset-password-error' : undefined}
                  />
                </div>
                <button type="submit" disabled={submitting || connection === 'offline'} className="btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-[12.5px] disabled:cursor-not-allowed disabled:opacity-60">
                  {submitting ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />}
                  {submitting ? 'Menyimpan…' : connection === 'offline' ? 'Menunggu koneksi…' : 'Simpan Password Baru'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
