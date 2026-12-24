import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  PauseCircle,
  PlayCircle,
  KeyRound,
  LogOut,
  Download,
  Plus,
  Layers,
  ShieldCheck,
  CalendarPlus,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  formatRupiah,
  formatNumber,
  formatDate,
  formatDateTime,
  timeAgo,
  exportToCsv,
  PAYMENT_METHOD_LABELS,
} from '../lib/format';
import {
  PageHeader,
  StatusBadge,
  SkeletonCards,
  SkeletonTable,
  ErrorState,
  EmptyState,
  ConfirmModal,
  Modal,
  useToast,
} from '../components/UI';
import { useAuth } from '../contexts/AuthContext';
import TenantAccessGate from '../components/TenantAccessGate';
import type {
  Tenant,
  TenantUser,
  Subscription,
  Payment,
  TenantNote,
  AuditLog,
} from '../types';

type Tab = 'ringkasan' | 'pengguna' | 'langganan' | 'audit' | 'catatan';

interface DetailPayload {
  tenant: Tenant;
  users: TenantUser[];
  subscriptions: Subscription[];
  payments: Payment[];
  notes: TenantNote[];
  audits: AuditLog[];
}

export default function TenantDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { actorPayload, unlockedTenants } = useAuth();

  const [tab, setTab] = useState<Tab>('ringkasan');
  const [data, setData] = useState<DetailPayload | null>(null);
  const [planPrices, setPlanPrices] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals & forms
  const [gateOpen, setGateOpen] = useState(false);
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const [confirmResetOwner, setConfirmResetOwner] = useState(false);
  const [confirmForceLogout, setConfirmForceLogout] = useState(false);
  const [planModal, setPlanModal] = useState(false);
  const [nextPlan, setNextPlan] = useState<'Gratis' | 'Pro'>('Pro');
  const [noteContent, setNoteContent] = useState('');
  const [noteType, setNoteType] = useState<'support' | 'tindakan' | 'keuangan'>('support');
  const [noteError, setNoteError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<DetailPayload>(`/api/tenants?id=${id}`);
      setData(res);
      setNextPlan(res.tenant.plan);
      try {
        const pol = await apiRequest<{ free_plan_price?: number; pro_plan_price?: number }>('/api/admin-ops?resource=settings');
        if (pol) setPlanPrices({ Gratis: pol.free_plan_price ?? 0, Pro: pol.pro_plan_price ?? 0 });
      } catch {
        // Harga paket hanya memengaruhi pilihan paket di modal.
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (id && !unlockedTenants[id]) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGateOpen(true);
    }
  }, [id, unlockedTenants]);

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonCards count={4} />
        <SkeletonTable rows={6} />
      </div>
    );
  }
  if (error) return <ErrorState message={error} onRetry={loadDetail} />;
  if (!data) return <EmptyState title="Usaha tidak ditemukan" />;

  const { tenant, users, subscriptions, payments, notes, audits } = data;
  const activeSub = subscriptions[0];

  const handleToggleSuspend = async (reason: string) => {
    setBusy(true);
    try {
      const nextStatus = tenant.status === 'suspended' ? 'aktif' : 'suspended';
      await apiRequest('/api/tenants', {
        method: 'PUT',
        body: JSON.stringify({ id: tenant.id, status: nextStatus, reason, actor: actorPayload() }),
      });
      toast(`Status ${tenant.name} diperbarui ke ${nextStatus}.`, 'success');
      setConfirmSuspend(false);
      loadDetail();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResetOwner = async (reason: string) => {
    setBusy(true);
    try {
      const res = await apiRequest('/api/tenants', {
        method: 'POST',
        body: JSON.stringify({
          action: 'reset_owner_access',
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          reason,
          actor: actorPayload(),
        }),
      });
      toast(res.message, 'success');
      setConfirmResetOwner(false);
      loadDetail();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleForceLogout = async (reason: string) => {
    setBusy(true);
    try {
      const res = await apiRequest('/api/tenants', {
        method: 'POST',
        body: JSON.stringify({
          action: 'force_logout_sessions',
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          reason,
          actor: actorPayload(),
        }),
      });
      toast(res.message, 'success');
      setConfirmForceLogout(false);
      loadDetail();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePlan = async () => {
    setBusy(true);
    try {
      await apiRequest('/api/tenants', {
        method: 'PUT',
        body: JSON.stringify({
          id: tenant.id,
          plan: nextPlan,
          reason: `Perubahan paket ke ${nextPlan}`,
          actor: actorPayload(),
        }),
      });
      toast(`Paket ${tenant.name} diubah ke ${nextPlan}.`, 'success');
      setPlanModal(false);
      loadDetail();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExtendSub = async () => {
    if (!activeSub) return;
    setBusy(true);
    try {
      await apiRequest('/api/billing', {
        method: 'POST',
        body: JSON.stringify({
          action: 'extend_subscription',
          subscription_id: activeSub.id,
          days: 30,
          reason: 'Perpanjangan dari detail usaha (+30 hari)',
          actor: actorPayload(),
        }),
      });
      toast('Masa aktif diperpanjang 30 hari.', 'success');
      loadDetail();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const content = noteContent.trim();
    if (content.length < 2) {
      setNoteError('Tulis catatan internal minimal 2 karakter sebelum menyimpan.');
      return;
    }
    if (content.length > 2000) {
      setNoteError('Catatan internal maksimal 2.000 karakter. Persingkat catatan lalu simpan kembali.');
      return;
    }
    if (!(['support', 'tindakan', 'keuangan'] as const).includes(noteType)) {
      setNoteError('Jenis catatan tidak dikenal. Pilih Support, Tindakan, atau Keuangan lalu simpan kembali.');
      return;
    }
    setNoteError('');
    setBusy(true);
    try {
      await apiRequest('/api/tenants', {
        method: 'POST',
        body: JSON.stringify({
          action: 'add_note',
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          content,
          note_type: noteType,
          actor: actorPayload(),
        }),
      });
      setNoteContent('');
      setNoteError('');
      toast('Catatan internal ditambahkan.', 'success');
      loadDetail();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportTenant = () => {
    exportToCsv(
      `nuvora-tenant-${tenant.code}.csv`,
      ['Field', 'Nilai'],
      [
        ['Kode', tenant.code],
        ['Nama Usaha', tenant.name],
        ['Outlet', tenant.outlet_name],
        ['Pemilik', tenant.owner_name],
        ['Email Tersamar', tenant.owner_email_masked],
        ['Kota', tenant.city],
        ['Status', tenant.status],
        ['Paket', tenant.plan],
        ['Jumlah Pengguna', tenant.user_count],
        ['Jumlah Transaksi', tenant.transaction_count],
        ['Omzet', tenant.revenue],
        ['Tanggal Bergabung', formatDate(tenant.joined_at)],
      ]
    );
    toast('Data tenant berhasil diekspor.', 'success');
  };

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate('/usaha')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Daftar Usaha
      </button>

      <PageHeader
        title={tenant.name}
        subtitle={`${tenant.outlet_name} · ${tenant.city} · Kode ${tenant.code}`}
        badge={
          <div className="flex items-center gap-1.5">
            <StatusBadge status={tenant.status} />
            <StatusBadge status={tenant.plan} />
          </div>
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={handleExportTenant} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Download className="h-3.5 w-3.5" /> Export Data
            </button>
            <button onClick={() => setPlanModal(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Layers className="h-3.5 w-3.5" /> Ubah Paket
            </button>
            <button onClick={() => setConfirmResetOwner(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100">
              <KeyRound className="h-3.5 w-3.5" /> Reset Akses Pemilik
            </button>
            <button onClick={() => setConfirmForceLogout(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <LogOut className="h-3.5 w-3.5" /> Paksa Logout
            </button>
            <button
              onClick={() => setConfirmSuspend(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white ${
                tenant.status === 'suspended' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {tenant.status === 'suspended' ? <PlayCircle className="h-3.5 w-3.5" /> : <PauseCircle className="h-3.5 w-3.5" />}
              {tenant.status === 'suspended' ? 'Aktifkan Kembali' : 'Suspend Usaha'}
            </button>
          </div>
        }
      />

      {unlockedTenants[tenant.id] && (
        <div className="rounded-xl bg-[#EEF3FF] border border-[#C7D8FF] px-3.5 py-2 text-xs text-slate-700 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#0047FF] shrink-0" />
          <span>
            Akses detail dibuka. Alasan tercatat: <strong>{unlockedTenants[tenant.id].reason}</strong>
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 pb-px">
        {(
          [
            { k: 'ringkasan', label: 'Ringkasan' },
            { k: 'pengguna', label: `Pengguna (${users.length})` },
            { k: 'langganan', label: 'Langganan' },
            { k: 'audit', label: `Audit (${audits.length})` },
            { k: 'catatan', label: `Catatan Internal (${notes.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={`px-4 py-2.5 text-xs font-bold whitespace-nowrap border-b-2 transition-colors ${
              tab === t.k
                ? 'border-[#0047FF] text-[#0047FF]'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'ringkasan' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Profil Usaha & Pemilik</h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {[
                ['Nama Usaha', tenant.name],
                ['Nama Outlet', tenant.outlet_name],
                ['Kategori', tenant.category],
                ['Kota', tenant.city],
                ['Pemilik', tenant.owner_name],
                ['Email Pemilik (tersamar)', tenant.owner_email_masked],
                ['Telepon (tersamar)', tenant.owner_phone_masked],
                ['Versi Aplikasi POS', tenant.app_version],
                ['Tanggal Bergabung', formatDate(tenant.joined_at)],
                ['Terakhir Aktif', `${formatDateTime(tenant.last_active_at)} (${timeAgo(tenant.last_active_at)})`],
              ].map(([label, val]) => (
                <div key={label} className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-[11px] font-semibold text-slate-500">{label}</dt>
                  <dd className="mt-1 font-bold text-slate-900">{val}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Statistik Operasional</h3>
              <div className="flex justify-between text-xs py-2 border-b border-slate-100">
                <span className="text-slate-500">Jumlah Pengguna</span>
                <span className="font-mono font-bold text-slate-900">{formatNumber(tenant.user_count)}</span>
              </div>
              <div className="flex justify-between text-xs py-2 border-b border-slate-100">
                <span className="text-slate-500">Total Transaksi</span>
                <span className="font-mono font-bold text-slate-900">{formatNumber(tenant.transaction_count)}</span>
              </div>
              <div className="flex justify-between text-xs py-2 border-b border-slate-100">
                <span className="text-slate-500">Omzet Kumulatif</span>
                <span className="font-mono font-bold text-[#0047FF]">{formatRupiah(tenant.revenue)}</span>
              </div>
              <div className="flex justify-between text-xs py-2 border-b border-slate-100">
                <span className="text-slate-500">Paket & Masa Aktif</span>
                <span className="font-semibold text-slate-900">{tenant.plan} · s/d {formatDate(tenant.subscription_end)}</span>
              </div>
              <div className="flex justify-between text-xs py-2">
                <span className="text-slate-500">Gagal Sinkron</span>
                <span className={`font-mono font-bold ${tenant.sync_failed_count > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {tenant.sync_failed_count}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'pengguna' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
          {users.length === 0 ? (
            <EmptyState title="Belum ada pengguna terdaftar di tenant ini" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[640px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Nama & Email Tersamar</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Perangkat</th>
                    <th className="px-4 py-3 text-right">Terakhir Login</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <div className="font-bold text-slate-900">{u.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{u.email_masked}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">{u.role}</td>
                      <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                      <td className="px-4 py-3 text-slate-600">{u.device}</td>
                      <td className="px-4 py-3 text-right text-slate-500">{timeAgo(u.last_login_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'langganan' && (
        <div className="space-y-4">
          {activeSub && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">Paket {activeSub.plan}</span>
                  <StatusBadge status={activeSub.status} />
                  <StatusBadge status={activeSub.billing_status} />
                </div>
                <p className="text-xs text-slate-500">
                  Periode: {formatDate(activeSub.start_date)} — {formatDate(activeSub.end_date)} · Tagihan: <strong className="font-mono">{formatRupiah(activeSub.amount_due)}</strong>
                </p>
              </div>
              <button
                onClick={handleExtendSub}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-4 py-2 text-xs font-semibold"
              >
                <CalendarPlus className="h-4 w-4" /> Perpanjang +30 Hari
              </button>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-bold text-slate-900">Riwayat Pembayaran</div>
            {payments.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">Belum ada riwayat pembayaran manual.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Tanggal</th>
                      <th className="px-4 py-3">Metode</th>
                      <th className="px-4 py-3">Periode</th>
                      <th className="px-4 py-3">Referensi</th>
                      <th className="px-4 py-3 text-right">Nominal</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="px-5 py-3 whitespace-nowrap">{formatDate(p.paid_at)}</td>
                        <td className="px-4 py-3">{PAYMENT_METHOD_LABELS[p.method] || p.method}</td>
                        <td className="px-4 py-3">{p.period_label}</td>
                        <td className="px-4 py-3 font-mono">{p.reference_no}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(p.amount)}</td>
                        <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
          {audits.length === 0 ? (
            <EmptyState title="Belum ada riwayat audit untuk usaha ini" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Waktu</th>
                    <th className="px-4 py-3">Pelaku</th>
                    <th className="px-4 py-3">Aksi</th>
                    <th className="px-4 py-3">Perubahan</th>
                    <th className="px-4 py-3">Alasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {audits.map((a) => (
                    <tr key={a.id}>
                      <td className="px-5 py-3 whitespace-nowrap text-slate-500">{formatDateTime(a.created_at)}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{a.actor_name}</td>
                      <td className="px-4 py-3"><StatusBadge status={a.severity} label={a.action_type} /></td>
                      <td className="px-4 py-3 font-mono text-[11px]">{a.old_value} → {a.new_value}</td>
                      <td className="px-4 py-3 text-slate-600">{a.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'catatan' && (
        <div className="space-y-4">
          <form onSubmit={handleAddNote} noValidate className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Tambah Catatan Internal</h3>
              <div>
                <label htmlFor="tenant-note-type" className="sr-only">Jenis catatan internal</label>
                <select
                  id="tenant-note-type"
                  name="note_type"
                  value={noteType}
                  onChange={(e) => { setNoteType(e.target.value as 'support' | 'tindakan' | 'keuangan'); setNoteError(''); }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs bg-white"
                >
                  <option value="support">Support</option>
                  <option value="tindakan">Tindakan</option>
                  <option value="keuangan">Keuangan</option>
                </select>
              </div>
            </div>
            {noteError && (
              <div id="tenant-note-error" role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {noteError}
              </div>
            )}
            <label htmlFor="tenant-note-content" className="sr-only">Isi catatan internal</label>
            <textarea
              id="tenant-note-content"
              name="note_content"
              rows={2}
              maxLength={2000}
              autoComplete="off"
              enterKeyHint="done"
              aria-invalid={Boolean(noteError)}
              aria-describedby={noteError ? 'tenant-note-error' : undefined}
              value={noteContent}
              onChange={(e) => { setNoteContent(e.target.value); setNoteError(''); }}
              placeholder="Catat hasil panggilan support, tindak lanjut, atau informasi penting..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0047FF]/25 focus:border-[#0047FF]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy || !noteContent.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" /> Simpan Catatan
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {notes.length === 0 ? (
              <EmptyState title="Belum ada catatan internal" />
            ) : (
              notes.map((n) => (
                <div key={n.id} className="bg-white rounded-2xl border border-slate-200/80 p-4">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={n.note_type === 'keuangan' ? 'info' : n.note_type === 'tindakan' ? 'warning' : 'aktif'} label={n.note_type} />
                      <span className="text-xs font-bold text-slate-900">{n.author}</span>
                    </div>
                    <span className="text-[11px] text-slate-400">{formatDateTime(n.created_at)}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{n.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <TenantAccessGate
        open={gateOpen}
        tenantId={tenant.id}
        tenantName={tenant.name}
        onClose={() => navigate('/usaha')}
        onGranted={() => setGateOpen(false)}
      />

      <ConfirmModal
        open={confirmSuspend}
        onClose={() => setConfirmSuspend(false)}
        onConfirm={handleToggleSuspend}
        loading={busy}
        tone={tenant.status === 'suspended' ? 'primary' : 'danger'}
        title={tenant.status === 'suspended' ? `Aktifkan Kembali ${tenant.name}?` : `Suspend ${tenant.name}?`}
        description="Perubahan status usaha wajib disertai alasan dan otomatis tercatat di Audit Log."
        confirmLabel={tenant.status === 'suspended' ? 'Aktifkan' : 'Suspend'}
        requireReason
        requireCheck={tenant.status !== 'suspended'}
      />

      <ConfirmModal
        open={confirmResetOwner}
        onClose={() => setConfirmResetOwner(false)}
        onConfirm={handleResetOwner}
        loading={busy}
        tone="warning"
        title="Kirim Email Reset Password Pemilik?"
        description={`Tautan reset password akan dikirim ke email pemilik ${tenant.name} yang terdaftar di Supabase Auth (${tenant.owner_email_masked}).`}
        confirmLabel="Kirim Email Reset"
        requireReason
        requireCheck
      />

      <ConfirmModal
        open={confirmForceLogout}
        onClose={() => setConfirmForceLogout(false)}
        onConfirm={handleForceLogout}
        loading={busy}
        tone="warning"
        title="Paksa Logout Semua Sesi Tenant?"
        description="Semua perangkat kasir & dashboard milik usaha ini harus masuk kembali."
        confirmLabel="Paksa Logout Semua"
        requireReason
      />

      <Modal open={planModal} onClose={() => setPlanModal(false)} title="Ubah Paket Langganan">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {(['Gratis', 'Pro'] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={nextPlan === p}
                onClick={() => setNextPlan(p)}
                className={`rounded-2xl border p-4 text-left transition-all ${
                  nextPlan === p ? 'border-[#0047FF] bg-[#EEF3FF]' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-bold text-slate-900">{p}</div>
                <div className="text-xs text-slate-500 mt-1">{p === 'Pro' ? `Rp ${planPrices.Pro ?? 0} / tahun` : `Rp ${planPrices.Gratis ?? 0} / tahun`}</div>
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPlanModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Batal</button>
            <button type="button" onClick={handleChangePlan} disabled={busy} className="rounded-xl bg-[#0047FF] text-white px-4 py-2 text-xs font-semibold disabled:opacity-60">{busy ? 'Menyimpan...' : 'Simpan Paket'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
