import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import supabase from '../lib/supabase';
import { apiFetch, ApiRequestError } from '../lib/api';
import type { AppError, Tenant } from '../types/merchant';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  tenant: Tenant | null;
  loading: boolean;
  authError: AppError | null;
  authNotice: string | null;
  clearAuthError: () => void;
  clearAuthNotice: () => void;
  setTenant: React.Dispatch<React.SetStateAction<Tenant | null>>;
  login: (email: string, password: string) => Promise<boolean>;
  registerBusiness: (params: {
    businessName: string;
    ownerName?: string;
    email: string;
    password: string;
  }) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshRole: () => Promise<boolean>;
}

const LOGIN_ATTEMPTS_STORAGE_KEY = 'nuvora.login_attempts.v1';
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_MS = 5 * 60 * 1000;

type LoginAttempt = { count: number; lockedUntil: number };

function readLoginAttempts(): Record<string, LoginAttempt> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOGIN_ATTEMPTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, LoginAttempt>) : {};
  } catch {
    return {};
  }
}

function writeLoginAttempts(value: Record<string, LoginAttempt>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOGIN_ATTEMPTS_STORAGE_KEY, JSON.stringify(value));
  } catch {
    return;
  }
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<AppError | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearAuthNotice = useCallback(() => setAuthNotice(null), []);

  const verifyOwnerSession = useCallback(async (activeSession: Session | null): Promise<boolean> => {
    if (!activeSession) {
      setUser(null);
      setSession(null);
      setTenant(null);
      return false;
    }

    try {
      const data = await apiFetch<{ tenant: Tenant }>('/api/v2/panel/auth?action=check-role', {
        method: 'POST',
        headers: { Authorization: `Bearer ${activeSession.access_token}` },
      });

      setSession(activeSession);
      setUser(activeSession.user);
      setTenant(data.tenant);
      setAuthError(null);
      return true;
    } catch (err) {
      if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
        await supabase.auth.signOut();
        setUser(null);
        setSession(null);
        setTenant(null);
        setAuthError(err.appError);
        return false;
      }

      setUser(null);
      setSession(null);
      setTenant(null);
      setAuthError(
        err instanceof ApiRequestError
          ? err.appError
          : {
              code: 'SYNC-01',
              title: 'Gagal Memverifikasi Sesi Pemilik',
              message: 'Tidak dapat menghubungi server verifikasi akun Nuvora.',
              action: 'Periksa koneksi internet Anda lalu coba masuk kembali.',
            }
      );
      return false;
    }
  }, []);

  const refreshRole = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return verifyOwnerSession(data.session);
  }, [verifyOwnerSession]);

  useEffect(() => {
    let mounted = true;
    const isResetRoute = window.location.pathname.startsWith('/reset-password');

    supabase.auth.getSession().then(async ({ data: { session: initialSession } }) => {
      if (!mounted) return;
      if (initialSession && isResetRoute) {
        setSession(initialSession);
        setUser(initialSession.user);
      } else if (initialSession) {
        await verifyOwnerSession(initialSession);
      }
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        return;
      }
      if (!nextSession) {
        setSession(null);
        setUser(null);
        setTenant(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [verifyOwnerSession]);

  const login = async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    setAuthNotice(null);
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setAuthError({
        code: 'LOGIN-01',
        title: 'Email dan Kata Sandi Wajib Diisi',
        message: 'Kolom email maupun kata sandi tidak boleh kosong saat masuk.',
        action: 'Lengkapi email Pemilik dan kata sandi Anda lalu klik Masuk.',
      });
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError({
        code: 'LOGIN-01',
        title: 'Format Email Tidak Valid',
        message: 'Penulisan email tidak sesuai format yang dikenali.',
        action: 'Pastikan email ditulis lengkap, misalnya pemilik@kopinuvora.id.',
      });
      return false;
    }

    const attempts = readLoginAttempts();
    const savedAttempt = attempts[cleanEmail];
    const now = Date.now();
    if (savedAttempt?.lockedUntil && savedAttempt.lockedUntil > now) {
      const minutes = Math.max(1, Math.ceil((savedAttempt.lockedUntil - now) / 60000));
      setAuthError({
        code: 'LOGIN-02',
        title: 'Login Terkunci Sementara',
        message: `Terlalu banyak percobaan kata sandi salah. Coba lagi dalam ${minutes} menit.`,
        action: 'Tunggu hingga kunci berakhir lalu coba masuk kembali.',
      });
      return false;
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data.session) {
        const lower = String(error?.message || '').toLowerCase();
        if (lower.includes('too many') || lower.includes('rate limit') || error?.status === 429) {
          setAuthError({
            code: 'LOGIN-02',
            title: 'Login Terkunci Sementara',
            message: 'Terlalu banyak percobaan masuk dalam waktu singkat.',
            action: 'Tunggu 5 menit lalu coba lagi.',
          });
          return false;
        }
        if (lower.includes('email not confirmed')) {
          setAuthError({
            code: 'LOGIN-01',
            title: 'Email Belum Dikonfirmasi',
            message: 'Akun sudah terdaftar, tetapi alamat email belum dikonfirmasi.',
            action: 'Cek kotak masuk email lalu konfirmasi sebelum masuk.',
          });
          return false;
        }

        const base =
          savedAttempt && savedAttempt.lockedUntil > 0 && savedAttempt.lockedUntil <= now
            ? { count: 0, lockedUntil: 0 }
            : savedAttempt || { count: 0, lockedUntil: 0 };
        const count = base.count + 1;
        if (count >= MAX_LOGIN_ATTEMPTS) {
          attempts[cleanEmail] = { count, lockedUntil: now + LOGIN_LOCK_MS };
          writeLoginAttempts(attempts);
          setAuthError({
            code: 'LOGIN-02',
            title: 'Login Terkunci Sementara',
            message: 'Terlalu banyak percobaan kata sandi salah. Coba lagi dalam 5 menit.',
            action: 'Tunggu 5 menit lalu coba lagi.',
          });
          return false;
        }
        attempts[cleanEmail] = { count, lockedUntil: 0 };
        writeLoginAttempts(attempts);
        setAuthError({
          code: 'LOGIN-01',
          title: 'Email atau Kata Sandi Salah',
          message: `Kredensial tidak cocok dengan akun terdaftar. Sisa percobaan sebelum terkunci: ${MAX_LOGIN_ATTEMPTS - count}.`,
          action: 'Periksa kembali email/kata sandi Anda atau gunakan fitur Lupa Kata Sandi.',
        });
        return false;
      }

      if (attempts[cleanEmail]) {
        delete attempts[cleanEmail];
        writeLoginAttempts(attempts);
      }

      return await verifyOwnerSession(data.session);
    } catch {
      setAuthError({
        code: 'SYNC-01',
        title: 'Gagal Koneksi Saat Masuk',
        message: 'Terjadi gangguan jaringan ketika menghubungi server autentikasi Nuvora.',
        action: 'Pastikan internet aktif lalu tekan tombol Masuk kembali.',
      });
      return false;
    }
  };

  const registerBusiness = async ({
    businessName,
    ownerName,
    email,
    password,
  }: {
    businessName: string;
    ownerName?: string;
    email: string;
    password: string;
  }): Promise<boolean> => {
    setAuthError(null);
    setAuthNotice(null);
    try {
      const res = await apiFetch<{ ok: boolean; requiresConfirmation?: boolean; message?: string }>(
        '/api/v2/panel/auth?action=register',
        {
          method: 'POST',
          body: JSON.stringify({ businessName, ownerName, email, password }),
        }
      );

      if (res.requiresConfirmation) {
        setAuthNotice(
          res.message ||
            'Pendaftaran berhasil. Cek email untuk konfirmasi, lalu masuk melalui halaman Masuk Pemilik.'
        );
        return false;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error || !data.session) {
        setAuthError({
          code: 'LOGIN-01',
          title: 'Gagal Masuk Otomatis',
          message: 'Usaha berhasil dibuat, namun sesi otomatis gagal dibuka.',
          action: 'Silakan masuk menggunakan email dan kata sandi yang baru Anda daftarkan.',
        });
        return false;
      }

      return await verifyOwnerSession(data.session);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setAuthError(err.appError);
      } else {
        setAuthError({
          code: 'SYNC-01',
          title: 'Gagal Mendaftarkan Usaha',
          message: 'Terjadi gangguan koneksi ketika membuat tenant usaha baru.',
          action: 'Periksa koneksi internet Anda lalu coba daftar kembali.',
        });
      }
      return false;
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setTenant(null);
    setAuthError(null);
    setAuthNotice(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        tenant,
        loading,
        authError,
        authNotice,
        clearAuthError,
        clearAuthNotice,
        setTenant,
        login,
        registerBusiness,
        logout,
        refreshRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
