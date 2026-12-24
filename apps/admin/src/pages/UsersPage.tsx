import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Eye,
  Ban,
  PauseCircle,
  PlayCircle,
  KeyRound,
  LogOut,
  ScrollText,
  Smartphone,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDateTime, timeAgo } from '../lib/format';
import {
  PageHeader,
  StatusBadge,
  SkeletonTable,
  ErrorState,
  EmptyState,
  Modal,
  ConfirmModal,
  useToast,
} from '../components/UI';
import { useAuth } from '../contexts/AuthContext';
import type { TenantUser } from '../types';

export default function UsersPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { actorPayload } = useAuth();

  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('semua');
  const [status, setStatus] = useState('semua');

  const [detailUser, setDetailUser] = useState<TenantUser | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteError, setNoteError] = useState('');
  const [confirmAction, setConfirmAction] = useState<{
    user: TenantUser;
    kind: 'suspend' | 'ban' | 'activate' | 'reset' | 'logout';
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ search, role, status });
      const res = await apiRequest<TenantUser[]>(`/api/users?${qs.toString()}`);
      setUsers(res || []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search, role, status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadUsers();
  }, [loadUsers]);

  const handleConfirm = async (reason: string) => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      const { user, kind } = confirmAction;
      if (kind === 'suspend' || kind === 'ban' || kind === 'activate') {
        const nextStatus = kind === 'activate' ? 'aktif' : kind === 'ban' ? 'banned' : 'suspended';
        await apiRequest('/api/users', {
          method: 'PUT',
          body: JSON.stringify({ id: user.id, status: nextStatus, reason, actor: actorPayload() }),
        });
        toast(`Status ${user.name} diperbarui menjadi ${nextStatus}.`, 'success');
      } else if (kind === 'reset') {
        const res = await apiRequest('/api/users', {
          method: 'POST',
          body: JSON.stringify({ action: 'reset_access', id: user.id, reason, actor: actorPayload() }),
        });
        toast(res.message, 'success');
      } else if (kind === 'logout') {
        const res = await apiRequest('/api/users', {
          method: 'POST',
          body: JSON.stringify({ action: 'force_logout', id: user.id, reason, actor: actorPayload() }),
        });
        toast(res.message, 'success');
      }
      setConfirmAction(null);
      setDetailUser(null);
      loadUsers();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailUser || busy) return;
    if (noteDraft.trim().length > 2000) {
      setNoteError('Catatan admin maksimal 2.000 karakter. Persingkat catatan lalu simpan kembali.');
      return;
    }
    setNoteError('');
    setBusy(true);
    try {
      const updated = await apiRequest<TenantUser>('/api/users', {
        method: 'PUT',
        body: JSON.stringify({ id: detailUser.id, admin_notes: noteDraft.trim(), actor: actorPayload() }),
      });
      setDetailUser(updated);
      setNoteDraft(updated.admin_notes || '');
      toast('Catatan admin berhasil disimpan.', 'success');
      loadUsers();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmCopy: Record<string, { title: string; desc: string; label: string; tone: 'danger' | 'warning' | 'primary'; check: boolean }> = {
    suspend: { title: 'Suspend Pengguna?', desc: 'Akses sementara pengguna ke POS dan panel akan dibekukan.', label: 'Suspend', tone: 'warning', check: false },
    ban: { title: 'Ban Pengguna Permanen?', desc: 'Akun ini akan diblokir dari seluruh tenant. Tindakan wajib konfirmasi dan tercatat di Audit Log.', label: 'Ya, Ban Pengguna', tone: 'danger', check: true },
    activate: { title: 'Aktifkan Kembali Pengguna?', desc: 'Akses pengguna akan dipulihkan sesuai role tenant.', label: 'Aktifkan', tone: 'primary', check: false },
    reset: { title: 'Kirim Email Reset Password?', desc: 'Tautan reset password akan dikirim ke email terdaftar pengguna. Wajib konfirmasi.', label: 'Kirim Email Reset', tone: 'warning', check: true },
    logout: { title: 'Paksa Logout Sesi?', desc: 'Seluruh sesi perangkat aktif pengguna akan diputus.', label: 'Paksa Logout', tone: 'warning', check: false },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengguna Lintas Tenant"
        subtitle="Pantau seluruh pemilik usaha dan karyawan lintas tenant dengan data kontak disamarkan."
      />

      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            name="user_search"
            maxLength={80}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            aria-label="Cari pengguna lintas tenant"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email tersamar, atau nama tenant..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0047FF]/25 focus:border-[#0047FF]"
          />
        </div>
        <div className="md:col-span-3">
          <label htmlFor="users-filter-role" className="sr-only">Filter role pengguna</label>
          <select id="users-filter-role" name="role_filter" value={role} onChange={(e) => setRole(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white">
            <option value="semua">Semua Role</option>
            <option value="Pemilik">Pemilik</option>
            <option value="Karyawan">Karyawan</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <label htmlFor="users-filter-status" className="sr-only">Filter status pengguna</label>
          <select id="users-filter-status" name="status_filter" value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white">
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="suspended">Suspended</option>
            <option value="banned">Banned</option>
          </select>
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadUsers} />
      ) : users.length === 0 ? (
        <EmptyState title="Tidak ada pengguna cocok" />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[920px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Pengguna</th>
                  <th className="px-4 py-3">Tenant</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Perangkat</th>
                  <th className="px-4 py-3">Terakhir Login</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-bold text-slate-900">{u.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{u.email_masked}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{u.tenant_name}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${u.role === 'Pemilik' ? 'bg-[#EEF3FF] text-[#0047FF]' : 'bg-slate-100 text-slate-700'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-4 py-3 text-slate-600">{u.device}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{timeAgo(u.last_login_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => { setDetailUser(u); setNoteDraft(u.admin_notes || ''); setNoteError(''); }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#EEF3FF] text-[#0047FF] px-2.5 py-1.5 font-semibold"
                        >
                          <Eye className="h-3.5 w-3.5" /> Detail
                        </button>
                        {u.status === 'aktif' ? (
                          <>
                            <button
                              type="button"
                              aria-label={`Suspend ${u.name}`}
                              onClick={() => setConfirmAction({ user: u, kind: 'suspend' })}
                              className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700"
                              title="Suspend"
                            >
                              <PauseCircle className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Ban ${u.name}`}
                              onClick={() => setConfirmAction({ user: u, kind: 'ban' })}
                              className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700"
                              title="Ban"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Aktifkan kembali ${u.name}`}
                            onClick={() => setConfirmAction({ user: u, kind: 'activate' })}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700"
                            title="Aktifkan kembali"
                          >
                            <PlayCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Detail Modal */}
      <Modal
        open={Boolean(detailUser)}
        onClose={() => setDetailUser(null)}
        title={detailUser?.name || ''}
        subtitle={`${detailUser?.role} · ${detailUser?.tenant_name}`}
        maxWidth="max-w-xl"
      >
        {detailUser && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-slate-500">Email Tersamar</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5">{detailUser.email_masked}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-slate-500">Telepon Tersamar</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5">{detailUser.phone_masked}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-slate-500">Status</div>
                <div className="flex items-center gap-1.5 mt-1">
                  <StatusBadge status={detailUser.status} />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-slate-500">Perangkat Utama</div>
                <div className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                  <Smartphone className="h-3.5 w-3.5 text-slate-400" /> {detailUser.device}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-900 mb-2">Riwayat Login Terakhir</div>
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs max-h-40 overflow-y-auto">
                {(detailUser.login_history || []).length === 0 ? (
                  <div className="p-3 text-slate-400 text-center">Belum ada riwayat login.</div>
                ) : (
                  detailUser.login_history.map((lh, i) => (
                    <div key={i} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-800">{lh.device}</span>{' '}
                        <span className="font-mono text-slate-400">{lh.ip}</span>
                      </div>
                      <span className="text-[11px] text-slate-500">{formatDateTime(lh.at)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <form onSubmit={handleSaveNote} noValidate>
              <label htmlFor="user-admin-note" className="block text-xs font-bold text-slate-900 mb-1.5">Catatan Admin</label>
              {noteError && (
                <div id="user-admin-note-error" role="alert" className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {noteError}
                </div>
              )}
              <textarea
                id="user-admin-note"
                name="admin_notes"
                rows={2}
                maxLength={2000}
                autoComplete="off"
                enterKeyHint="done"
                aria-invalid={Boolean(noteError)}
                aria-describedby={noteError ? 'user-admin-note-error' : undefined}
                value={noteDraft}
                onChange={(e) => { setNoteDraft(e.target.value); setNoteError(''); }}
                placeholder="Catatan internal tentang pengguna ini..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="mt-2 rounded-lg bg-slate-900 text-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-800 disabled:opacity-60"
              >
                {busy ? 'Menyimpan...' : 'Simpan Catatan'}
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setConfirmAction({ user: detailUser, kind: 'reset' })} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                <KeyRound className="h-3.5 w-3.5" /> Reset Password
              </button>
              <button type="button" onClick={() => setConfirmAction({ user: detailUser, kind: 'logout' })} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                <LogOut className="h-3.5 w-3.5" /> Paksa Logout
              </button>
              <button type="button" onClick={() => navigate(`/audit-log?tenant=${encodeURIComponent(detailUser.tenant_name)}`)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                <ScrollText className="h-3.5 w-3.5" /> Lihat Audit
              </button>
              {detailUser.status === 'aktif' ? (
                <button type="button" onClick={() => setConfirmAction({ user: detailUser, kind: 'ban' })} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 text-white px-3 py-2 text-xs font-semibold ml-auto">
                  <Ban className="h-3.5 w-3.5" /> Ban
                </button>
              ) : (
                <button type="button" onClick={() => setConfirmAction({ user: detailUser, kind: 'activate' })} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 text-white px-3 py-2 text-xs font-semibold ml-auto">
                  <PlayCircle className="h-3.5 w-3.5" /> Aktifkan
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirm}
        loading={busy}
        tone={confirmAction ? confirmCopy[confirmAction.kind].tone : 'warning'}
        title={confirmAction ? confirmCopy[confirmAction.kind].title : ''}
        description={confirmAction ? `${confirmAction.user.name} — ${confirmCopy[confirmAction.kind].desc}` : ''}
        confirmLabel={confirmAction ? confirmCopy[confirmAction.kind].label : 'Konfirmasi'}
        requireReason
        requireCheck={confirmAction ? confirmCopy[confirmAction.kind].check : false}
      />
    </div>
  );
}
