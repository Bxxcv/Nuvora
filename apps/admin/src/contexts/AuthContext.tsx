/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import supabase from '../lib/supabase';
import { apiRequest } from '../lib/api';
import type { AdminUser } from '../types';

interface SessionMeta {
  id: number;
  admin_id?: string;
  admin_email?: string;
  admin_name?: string;
  session_token?: string | null;
  device?: string;
  ip_masked?: string;
  location?: string;
  status?: string;
  reason?: string;
  is_current?: boolean;
  created_at?: string;
  expires_at: string;
  timeout_minutes?: number;
}

interface AuthContextValue {
  admin: AdminUser | null;
  sessionMeta: SessionMeta | null;
  loading: boolean;
  sessionExpiredMsg: string | null;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  unlockedTenants: Record<string, { reason: string; at: string }>;
  unreadNotifications: number;
  setUnreadNotifications: (n: number) => void;
  setMaintenanceState: (mode: boolean, msg: string) => void;
  login: (email: string, password: string) => Promise<{ ok: boolean; code?: string; error?: string; locked_until?: string | null }>;
  logout: (expired?: boolean) => Promise<void>;
  unlockTenantAccess: (tenantId: string, reason: string) => void;
  clearSessionExpiredMsg: () => void;
  refreshPolicy: () => Promise<void>;
  actorPayload: () => { name: string; email: string; role: string };
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY = 'nuvora_admin_state_v1';

function readableAuthError(err: unknown): string {
  const raw = (err as { message?: string } | null)?.message || String(err || '');
  const lower = raw.toLowerCase();
  if (lower.includes('invalid login credentials') || lower.includes('invalid credentials')) {
    return 'LOGIN-01 — Email atau password salah. Periksa lalu coba lagi.';
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'LOGIN-02 — Terlalu banyak percobaan. Tunggu 5 menit lalu coba lagi.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('timeout')) {
    return 'SYNC-01 — Koneksi ke server gagal. Periksa internet lalu coba lagi.';
  }
  if (raw.includes('AKSES_SUPER_ADMIN_DITOLAK')) {
    return 'Akses Super Admin ditolak. Akun ini tidak terdaftar sebagai admin atau operator Nuvora.';
  }
  if (raw.includes('AKUN_ADMIN_NONAKTIF')) {
    return 'AKUN_ADMIN_NONAKTIF — Akun admin sedang nonaktif. Minta Super Admin lain mengaktifkan kembali.';
  }
  if (raw.includes('EMAIL_ADMIN_SUDAH_TERDAFTAR')) {
    return 'EMAIL_ADMIN_SUDAH_TERDAFTAR — Email sudah terdaftar sebagai admin atau sudah diundang.';
  }
  return raw || 'SYS-00 — Terjadi gangguan saat menghubungi server.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [sessionMeta, setSessionMeta] = useState<SessionMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpiredMsg, setSessionExpiredMsg] = useState<string | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [unlockedTenants, setUnlockedTenants] = useState<Record<string, { reason: string; at: string }>>({});
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const persist = (a: AdminUser | null, s: SessionMeta | null) => {
    if (!a || !s) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ admin: a, sessionMeta: s }));
    } catch {
      // ignore storage quota errors
    }
  };

  const refreshPolicy = useCallback(async () => {
    try {
      const p = await apiRequest('/api/auth?action=policy');
      setMaintenanceMode(Boolean(p?.maintenance_mode));
      setMaintenanceMessage(p?.maintenance_message || '');
    } catch {
      // ignore quietly on initial wake
    }
  }, []);

  const finishLogin = useCallback(async () => {
    const device = navigator.userAgent.includes('Mobile') ? 'Mobile Browser' : 'Chrome · Desktop';
    const result = await apiRequest('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'login_context', device, ip: '', location: '' }),
    });
    setAdmin(result.admin);
    setSessionMeta(result.session);
    persist(result.admin, result.session);
    return result;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      refreshPolicy();
      try {
        if (window.location.pathname === '/reset-password') return;
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session) {
          localStorage.removeItem(STORAGE_KEY);
          return;
        }
        const { data: pre, error: preErr } = await supabase.rpc('admin_login_precheck');
        if (preErr) {
          await supabase.auth.signOut().catch(() => {});
          localStorage.removeItem(STORAGE_KEY);
          return;
        }
        if (!active) return;
        setAdmin(pre.admin);

        const savedRaw = localStorage.getItem(STORAGE_KEY);
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw);
          if (parsed?.sessionMeta?.expires_at && new Date(parsed.sessionMeta.expires_at) > new Date()) {
            setAdmin(pre.admin);
            setSessionMeta(parsed.sessionMeta);
            persist(pre.admin, parsed.sessionMeta);
            return;
          }
          localStorage.removeItem(STORAGE_KEY);
          setSessionExpiredMsg('Sesi Anda sebelumnya telah berakhir. Silakan masuk kembali.');
          await supabase.auth.signOut().catch(() => {});
          setAdmin(null);
          return;
        }

        if (active) {
          try {
            await finishLogin();
          } catch (err) {
            await supabase.auth.signOut().catch(() => {});
            setAdmin(null);
            if (active) setSessionExpiredMsg(readableAuthError(err));
          }
        }
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshPolicy, finishLogin]);

  const logout = useCallback(async (expired = false) => {
    try {
      if (sessionMeta?.id) {
        await apiRequest('/api/auth', {
          method: 'POST',
          body: JSON.stringify({
            action: 'logout',
            session_id: sessionMeta.id,
            expired: Boolean(expired),
          }),
        });
      }
    } catch {
      // continue local cleanup
    }
    await supabase.auth.signOut().catch(() => {});
    setAdmin(null);
    setSessionMeta(null);
    setUnlockedTenants({});
    persist(null, null);
    if (expired) {
      setSessionExpiredMsg('Sesi Anda telah berakhir demi keamanan. Silakan masuk kembali.');
    }
  }, [sessionMeta]);

  useEffect(() => {
    if (!sessionMeta?.expires_at) return;
    const timer = setInterval(() => {
      if (new Date(sessionMeta.expires_at) <= new Date()) {
        logout(true);
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [sessionMeta, logout]);

  const login = async (email: string, password: string) => {
    setSessionExpiredMsg(null);
    const normalized = email.trim().toLowerCase();
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: normalized, password });
      if (error) {
        return { ok: false, error: readableAuthError(error) };
      }

      await finishLogin();
      return { ok: true };
    } catch (err) {
      await supabase.auth.signOut().catch(() => {});
      setAdmin(null);
      const raw = (err as { message?: string })?.message || '';
      return {
        ok: false,
        code: raw.includes('AKSES_SUPER_ADMIN_DITOLAK') ? 'NOT_SUPER_ADMIN' : (err as { code?: string })?.code,
        error: readableAuthError(err),
      };
    }
  };

  const unlockTenantAccess = (tenantId: string, reason: string) => {
    setUnlockedTenants((prev) => ({
      ...prev,
      [tenantId]: { reason, at: new Date().toISOString() },
    }));
  };

  const setMaintenanceState = (mode: boolean, msg: string) => {
    setMaintenanceMode(mode);
    setMaintenanceMessage(msg);
  };

  const actorPayload = () => ({
    name: admin?.name || 'Super Admin',
    email: admin?.email || 'admin@nuvora.id',
    role: admin?.role || 'Super Admin',
  });

  return (
    <AuthContext.Provider
      value={{
        admin,
        sessionMeta,
        loading,
        sessionExpiredMsg,
        maintenanceMode,
        maintenanceMessage,
        unlockedTenants,
        unreadNotifications,
        setUnreadNotifications,
        setMaintenanceState,
        login,
        logout,
        unlockTenantAccess,
        clearSessionExpiredMsg: () => setSessionExpiredMsg(null),
        refreshPolicy,
        actorPayload,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
