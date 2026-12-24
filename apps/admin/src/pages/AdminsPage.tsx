import { useState, useEffect, useCallback } from 'react';
import {
  UserPlus,
  LogOut,
  Power,
  Unlock,
  Monitor,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDateTime, timeAgo } from '../lib/format';
import {
  PageHeader,
  StatusBadge,
  SkeletonTable,
  ErrorState,
  Modal,
  useToast,
} from '../components/UI';
import { useAuth } from '../contexts/AuthContext';
import type { AdminUser, AdminSession, AuditLog } from '../types';

const ALL_PERMS = ['ringkasan', 'usaha', 'pengguna', 'langganan', 'komisi', 'audit', 'sistem', 'flag', 'admin', 'pengaturan'];

export default function AdminsPage() {
  const { toast } = useToast();
  const { admin: currentAdmin, sessionMeta, actorPayload } = useAuth();

  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [activities, setActivities] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminUser['role']>('Operator Support');
  const [perms, setPerms] = useState<string[]>(['ringkasan', 'usaha', 'pengguna']);
  const [busy, setBusy] = useState(false);
  const [inviteError, setInviteError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin-ops?resource=admins');
      setAdmins(res.admins || []);
      setSessions(res.sessions || []);
      setActivities(res.activities || []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const validRoles: AdminUser['role'][] = ['Operator Support', 'Operator Keuangan', 'Auditor', 'Super Admin'];
    if (cleanName.length < 2 || cleanName.length > 100) {
      setInviteError('Nama lengkap wajib diisi 2–100 karakter. Perbaiki nama lalu kirim undangan kembali.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
      setInviteError('Email resmi harus berformat email yang valid, maksimal 254 karakter. Perbaiki email lalu kirim undangan kembali.');
      return;
    }
    if (!validRoles.includes(role)) {
      setInviteError('Role admin tidak dikenal. Pilih role dari daftar lalu kirim undangan kembali.');
      return;
    }
    setInviteError('');
    setBusy(true);
    try {
      await apiRequest('/api/admin-ops', {
        method: 'POST',
        body: JSON.stringify({
          action: 'invite_operator',
          name: cleanName,
          email: cleanEmail,
          role,
          permissions: perms,
          actor: actorPayload(),
        }),
      });
      toast(`Undangan operator dikirim ke ${cleanEmail}.`, 'success');
      setInviteOpen(false);
      setName('');
      setEmail('');
      setInviteError('');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (target: AdminUser) => {
    const next = target.status === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await apiRequest('/api/admin-ops', {
        method: 'PUT',
        body: JSON.stringify({ type: 'admin', id: target.id, status: next, actor: actorPayload() }),
      });
      toast(`Akun ${target.name} ${next === 'aktif' ? 'diaktifkan' : 'dinonaktifkan'}.`, 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleUnlock = async (target: AdminUser) => {
    try {
      await apiRequest('/api/auth', {
        method: 'POST',
        body: JSON.stringify({ action: 'unlock_admin', admin_id: target.id, ...actorPayload() }),
      });
      toast(`Kunci sementara ${target.name} dibuka.`, 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleForceLogoutOthers = async () => {
    try {
      const res = await apiRequest('/api/auth', {
        method: 'POST',
        body: JSON.stringify({
          action: 'force_logout_others',
          admin_id: currentAdmin?.id,
          current_session_id: sessionMeta?.id,
          ...actorPayload(),
        }),
      });
      toast(`${res.revoked_count || 0} sesi admin lain berhasil dipaksa logout.`, 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const togglePerm = (p: string) => {
    setPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
    setInviteError('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Admin & Operator"
        subtitle="Kelola tim internal Nuvora, hak akses, dan riwayat login/sesi aktif. Tanpa pendaftaran mandiri."
        actions={
          <>
            <button type="button" onClick={handleForceLogoutOthers} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 px-3.5 py-2 text-xs font-semibold">
              <LogOut className="h-4 w-4" /> Paksa Logout Sesi Lain
            </button>
            <button type="button" onClick={() => { setInviteOpen(true); setInviteError(''); }} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-4 py-2 text-xs font-semibold">
              <UserPlus className="h-4 w-4" /> Undang Operator
            </button>
          </>
        }
      />

      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[860px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Nama & Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Izin Modul</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Login Terakhir</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {admins.map((a) => {
                    const isLocked = a.locked_until && new Date(a.locked_until) > new Date();
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            {a.name}
                            {a.id === currentAdmin?.id && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EEF3FF] text-[#0047FF]">Anda</span>}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">{a.email}</div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-700">{a.role}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[240px]">
                            {(a.permissions || []).slice(0, 4).map((p) => (
                              <span key={p} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{p}</span>
                            ))}
                            {(a.permissions || []).length > 4 && (
                              <span className="text-[10px] text-slate-400">+{a.permissions.length - 4}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {isLocked ? <StatusBadge status="critical" label="Terkunci" /> : <StatusBadge status={a.status} />}
                        </td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{timeAgo(a.last_login_at)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {isLocked && (
                              <button onClick={() => handleUnlock(a)} className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-amber-800 font-semibold">
                                <Unlock className="h-3.5 w-3.5" /> Buka Kunci
                              </button>
                            )}
                            {a.id !== currentAdmin?.id && (
                              <button
                                onClick={() => handleToggleStatus(a)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-semibold ${a.status === 'aktif' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}
                              >
                                <Power className="h-3.5 w-3.5" /> {a.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Login History & Active Sessions */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <Monitor className="h-4 w-4 text-[#0047FF]" />
                <h2 className="text-sm font-bold text-slate-900">Riwayat Login & Sesi Admin</h2>
              </div>
              <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                {sessions.map((s) => (
                  <div key={s.id} className="px-5 py-3 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {s.admin_name} <span className="font-normal text-slate-400">({s.device})</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        <span className="font-mono">{s.ip_masked}</span> · {s.location} · {s.reason}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{formatDateTime(s.created_at)}</div>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>
                ))}
              </div>
            </div>

            {/* Activity History */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">Riwayat Aktivitas Tim</h2>
              </div>
              <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                {activities.map((act) => (
                  <div key={act.id} className="px-5 py-3 text-xs space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{act.actor_name}</span>
                      <span className="text-[10px] text-slate-400">{timeAgo(act.created_at)}</span>
                    </div>
                    <div className="text-slate-600">
                      <span className="font-mono text-[#0047FF] font-semibold">{act.action_type}</span> pada {act.tenant_name}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Invite Operator Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Undang Operator Baru"
        subtitle="Akses panel hanya diberikan melalui undangan resmi Super Admin (tanpa registrasi mandiri)."
      >
        <form onSubmit={handleInvite} noValidate className="space-y-4">
          {inviteError && (
            <div id="admin-invite-error" role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {inviteError}
            </div>
          )}
          <div>
            <label htmlFor="admin-invite-name" className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
            <input
              id="admin-invite-name"
              name="name"
              type="text"
              required
              maxLength={100}
              autoComplete="name"
              enterKeyHint="next"
              aria-invalid={Boolean(inviteError)}
              aria-describedby={inviteError ? 'admin-invite-error' : undefined}
              value={name}
              onChange={(e) => { setName(e.target.value); setInviteError(''); }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="admin-invite-email" className="block text-xs font-semibold text-slate-700 mb-1">Email Resmi *</label>
            <input
              id="admin-invite-email"
              name="email"
              type="email"
              inputMode="email"
              required
              maxLength={254}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              aria-invalid={Boolean(inviteError)}
              aria-describedby={inviteError ? 'admin-invite-error' : undefined}
              value={email}
              onChange={(e) => { setEmail(e.target.value); setInviteError(''); }}
              placeholder="operator@nuvora.id"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="admin-invite-role" className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
            <select
              id="admin-invite-role"
              name="role"
              value={role}
              onChange={(e) => { setRole(e.target.value as AdminUser['role']); setInviteError(''); }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              <option value="Operator Support">Operator Support</option>
              <option value="Operator Keuangan">Operator Keuangan</option>
              <option value="Auditor">Auditor (Baca Saja)</option>
              <option value="Super Admin">Super Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">Izin Modul</label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Izin modul admin">
              {ALL_PERMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={perms.includes(p)}
                  onClick={() => togglePerm(p)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${perms.includes(p) ? 'bg-[#EEF3FF] border-[#0047FF] text-[#0047FF]' : 'bg-white border-slate-200 text-slate-500'}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Batal</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#0047FF] text-white px-4 py-2 text-xs font-semibold disabled:opacity-60">{busy ? 'Mengirim...' : 'Kirim Undangan'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
