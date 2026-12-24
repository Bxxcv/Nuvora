import { useState, useEffect, useCallback } from 'react';
import { Flag, Megaphone, Plus, Trash2, History } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDateTime } from '../lib/format';
import {
  PageHeader,
  StatusBadge,
  SkeletonTable,
  ErrorState,
  EmptyState,
  Modal,
  useToast,
} from '../components/UI';
import { useAuth } from '../contexts/AuthContext';
import type { FeatureFlag, Announcement, AuditLog, SystemHealthItem } from '../types';

export default function FlagsAnnouncementsPage() {
  const { toast } = useToast();
  const { actorPayload } = useAuth();

  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [allTenants, setAllTenants] = useState<{ id: string; name: string }[]>([]);
  const [audits, setAudits] = useState<AuditLog[]>([]);
  const [versionOptions, setVersionOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Override Modal
  const [overrideFlag, setOverrideFlag] = useState<FeatureFlag | null>(null);
  const [overrideTenant, setOverrideTenant] = useState('');
  const [overrideVal, setOverrideVal] = useState(true);
  const [overrideError, setOverrideError] = useState('');

  // Announcement Modal
  const [annModal, setAnnModal] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<'info' | 'maintenance' | 'peringatan' | 'rilis'>('info');
  const [scope, setScope] = useState<'semua' | 'pro' | 'gratis'>('semua');
  const [showBanner, setShowBanner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [annError, setAnnError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/system');
      setFlags(res.flags || []);
      setAnnouncements(res.announcements || []);
      setAllTenants(res.allTenants || []);
      setAudits(res.flagAudits || []);
      setVersionOptions([...new Set(((res.health || []) as SystemHealthItem[]).filter((h) => h.category === 'version').map((h) => h.metric_value).filter(Boolean))]);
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

  const handleToggleGlobal = async (flag: FeatureFlag) => {
    try {
      await apiRequest('/api/system', {
        method: 'PUT',
        body: JSON.stringify({
          type: 'flag',
          id: flag.id,
          enabled_global: !flag.enabled_global,
          reason: `Toggle global ${flag.flag_key} ke ${!flag.enabled_global ? 'ON' : 'OFF'}`,
          actor: actorPayload(),
        }),
      });
      toast(`Feature flag "${flag.name}" diubah ke ${!flag.enabled_global ? 'ON' : 'OFF'}.`, 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleMinVersion = async (flag: FeatureFlag, version: string) => {
    try {
      await apiRequest('/api/system', {
        method: 'PUT',
        body: JSON.stringify({
          type: 'flag',
          id: flag.id,
          min_app_version: version,
          reason: `Ubah minimum versi aplikasi untuk ${flag.flag_key}`,
          actor: actorPayload(),
        }),
      });
      toast(`Minimum versi ${flag.name} diperbarui ke ${version}.`, 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleAddOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideFlag) {
      setOverrideError('Pilih fitur yang akan diberi override. Tutup lalu klik "+ Override Tenant" pada fitur yang dituju.');
      return;
    }
    if (!overrideTenant || !allTenants.some((t) => t.name === overrideTenant)) {
      setOverrideError('Pilih tenant dari daftar terlebih dahulu. Perbaiki pilihan lalu simpan kembali.');
      return;
    }
    setOverrideError('');
    const nextOverrides = { ...(overrideFlag.tenant_overrides || {}), [overrideTenant]: overrideVal };
    try {
      await apiRequest('/api/system', {
        method: 'PUT',
        body: JSON.stringify({
          type: 'flag',
          id: overrideFlag.id,
          tenant_overrides: nextOverrides,
          reason: `Override ${overrideTenant} = ${overrideVal ? 'ON' : 'OFF'}`,
          actor: actorPayload(),
        }),
      });
      toast(`Override tenant ${overrideTenant} tersimpan.`, 'success');
      setOverrideFlag(null);
      setOverrideTenant('');
      setOverrideError('');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    if (cleanTitle.length < 2 || cleanTitle.length > 160) {
      setAnnError('Judul pengumuman wajib diisi 2–160 karakter. Perbaiki judul lalu publikasikan kembali.');
      return;
    }
    if (cleanMessage.length < 2 || cleanMessage.length > 2000) {
      setAnnError('Pesan pengumuman wajib diisi 2–2.000 karakter. Perbaiki pesan lalu publikasikan kembali.');
      return;
    }
    setAnnError('');
    setBusy(true);
    try {
      await apiRequest('/api/system', {
        method: 'POST',
        body: JSON.stringify({
          action: 'create_announcement',
          title: cleanTitle,
          message: cleanMessage,
          type,
          target_scope: scope,
          show_as_banner: showBanner,
          actor: actorPayload(),
        }),
      });
      toast('Pengumuman baru berhasil dipublikasikan.', 'success');
      setAnnModal(false);
      setTitle('');
      setMessage('');
      setShowBanner(false);
      setAnnError('');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAnn = async (ann: Announcement) => {
    try {
      await apiRequest('/api/system', {
        method: 'PUT',
        body: JSON.stringify({ type: 'announcement', id: ann.id, is_active: !ann.is_active }),
      });
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleDeleteAnn = async (id: number) => {
    try {
      await apiRequest('/api/system', {
        method: 'DELETE',
        body: JSON.stringify({ type: 'announcement', id }),
      });
      toast('Pengumuman dihapus.', 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feature Flag & Pengumuman"
        subtitle="Kontrol rilis fitur global/per tenant, minimum versi aplikasi, serta banner pengumuman platform."
        actions={
          <button
            type="button"
            onClick={() => { setAnnModal(true); setAnnError(''); }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-4 py-2 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" /> Buat Pengumuman
          </button>
        }
      />

      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <>
          {/* Feature Flags */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
              <Flag className="h-4 w-4 text-[#0047FF]" />
              <h2 className="text-sm font-bold text-slate-900">Daftar Feature Flag</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {flags.map((f) => {
                const overrides = Object.entries(f.tenant_overrides || {});
                return (
                  <div key={f.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900">{f.name}</span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600">{f.flag_key}</span>
                      </div>
                      <p className="text-xs text-slate-500">{f.description}</p>
                      <div className="flex items-center gap-2 flex-wrap pt-1">
                        {overrides.map(([tName, val]) => (
                          <span key={tName} className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${val ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                            {tName}: {val ? 'ON' : 'OFF'}
                          </span>
                        ))}
                        <button
                          type="button"
                          onClick={() => { setOverrideFlag(f); setOverrideTenant(allTenants[0]?.name || ''); setOverrideError(''); }}
                          className="text-[11px] font-semibold text-[#0047FF] hover:underline"
                        >
                          + Override Tenant
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 flex-wrap">
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-slate-400">Min. Versi:</span>
                        <select
                          aria-label={`Minimum versi aplikasi untuk ${f.name}`}
                          value={f.min_app_version || versionOptions[0] || ''}
                          onChange={(e) => handleMinVersion(f, e.target.value)}
                          className="rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs bg-white"
                        >
                          {versionOptions.map((v) => (
                            <option key={v} value={v}>{v}</option>
                          ))}
                          {f.min_app_version && !versionOptions.includes(f.min_app_version) && (
                            <option value={f.min_app_version}>{f.min_app_version}</option>
                          )}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleGlobal(f)}
                        aria-pressed={f.enabled_global}
                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${f.enabled_global ? 'bg-[#0047FF]' : 'bg-slate-300'}`}
                        aria-label={`Toggle ${f.name}`}
                      >
                        <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${f.enabled_global ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                      <span className={`text-xs font-bold w-8 ${f.enabled_global ? 'text-[#0047FF]' : 'text-slate-400'}`}>
                        {f.enabled_global ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Announcements */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#0047FF]" />
              <h2 className="text-sm font-bold text-slate-900">Pengumuman Tenant & Banner Maintenance</h2>
            </div>
            {announcements.length === 0 ? (
              <div className="p-6"><EmptyState title="Belum ada pengumuman" /></div>
            ) : (
              <div className="divide-y divide-slate-100">
                {announcements.map((a) => (
                  <div key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={a.type === 'maintenance' ? 'warning' : a.type === 'peringatan' ? 'critical' : 'info'} label={a.type} />
                        <span className="font-bold text-sm text-slate-900">{a.title}</span>
                        {a.show_as_banner && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-900 text-white">Banner</span>
                        )}
                        <span className="text-[11px] text-slate-400">Target: {a.target_scope}</span>
                      </div>
                      <p className="text-xs text-slate-600">{a.message}</p>
                      <p className="text-[11px] text-slate-400">{a.created_by} · {formatDateTime(a.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-pressed={a.is_active}
                        aria-label={`Pengumuman ${a.title}: ${a.is_active ? 'aktif' : 'nonaktif'}. Klik untuk ${a.is_active ? 'menonaktifkan' : 'mengaktifkan'}.`}
                        onClick={() => handleToggleAnn(a)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${a.is_active ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-100 border-slate-200 text-slate-500'}`}
                      >
                        {a.is_active ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button type="button" aria-label={`Hapus pengumuman ${a.title}`} onClick={() => handleDeleteAnn(a.id)} className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Flag Audit History */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
              <History className="h-4 w-4 text-[#0047FF]" />
              <h2 className="text-sm font-bold text-slate-900">Audit Perubahan Feature Flag & Pengumuman</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {audits.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">Belum ada perubahan flag tercatat.</div>
              ) : (
                audits.map((a) => (
                  <div key={a.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-slate-900">{a.actor_name}</span> · <span className="font-mono text-[#0047FF]">{a.action_type}</span> · {a.old_value} → {a.new_value}
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">{formatDateTime(a.created_at)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* Override Modal */}
      <Modal open={Boolean(overrideFlag)} onClose={() => setOverrideFlag(null)} title={`Override Tenant — ${overrideFlag?.name || ''}`}>
        <form onSubmit={handleAddOverride} noValidate className="space-y-4">
          {overrideError && (
            <div id="flag-override-error" role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {overrideError}
            </div>
          )}
          <div>
            <label htmlFor="flag-override-tenant" className="block text-xs font-semibold text-slate-700 mb-1">Pilih Tenant</label>
            <select
              id="flag-override-tenant"
              name="tenant_name"
              required
              value={overrideTenant}
              onChange={(e) => { setOverrideTenant(e.target.value); setOverrideError(''); }}
              aria-invalid={Boolean(overrideError)}
              aria-describedby={overrideError ? 'flag-override-error' : undefined}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              {allTenants.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-3" role="group" aria-label="Nilai override fitur">
            <button type="button" aria-pressed={overrideVal} onClick={() => { setOverrideVal(true); setOverrideError(''); }} className={`flex-1 rounded-xl border py-2 text-xs font-bold ${overrideVal ? 'border-[#0047FF] bg-[#EEF3FF] text-[#0047FF]' : 'border-slate-200'}`}>Aktifkan (ON)</button>
            <button type="button" aria-pressed={!overrideVal} onClick={() => { setOverrideVal(false); setOverrideError(''); }} className={`flex-1 rounded-xl border py-2 text-xs font-bold ${!overrideVal ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-slate-200'}`}>Nonaktifkan (OFF)</button>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOverrideFlag(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Batal</button>
            <button type="submit" className="rounded-xl bg-[#0047FF] text-white px-4 py-2 text-xs font-semibold">Simpan Override</button>
          </div>
        </form>
      </Modal>

      {/* Announcement Modal */}
      <Modal open={annModal} onClose={() => setAnnModal(false)} title="Buat Pengumuman Baru">
        <form onSubmit={handleCreateAnnouncement} noValidate className="space-y-3.5">
          {annError && (
            <div id="announcement-form-error" role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {annError}
            </div>
          )}
          <div>
            <label htmlFor="announcement-title" className="block text-xs font-semibold text-slate-700 mb-1">Judul *</label>
            <input
              id="announcement-title"
              name="title"
              type="text"
              required
              maxLength={160}
              autoComplete="off"
              enterKeyHint="next"
              aria-invalid={Boolean(annError)}
              aria-describedby={annError ? 'announcement-form-error' : undefined}
              value={title}
              onChange={(e) => { setTitle(e.target.value); setAnnError(''); }}
              placeholder="Contoh: Pemeliharaan Server Terjadwal"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="announcement-message" className="block text-xs font-semibold text-slate-700 mb-1">Pesan Pengumuman *</label>
            <textarea
              id="announcement-message"
              name="message"
              required
              rows={3}
              maxLength={2000}
              autoComplete="off"
              enterKeyHint="done"
              aria-invalid={Boolean(annError)}
              aria-describedby={annError ? 'announcement-form-error' : undefined}
              value={message}
              onChange={(e) => { setMessage(e.target.value); setAnnError(''); }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="announcement-type" className="sr-only">Jenis pengumuman</label>
              <select
                id="announcement-type"
                name="announcement_type"
                value={type}
                onChange={(e) => { setType(e.target.value as 'info' | 'maintenance' | 'peringatan' | 'rilis'); setAnnError(''); }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="info">Info</option>
                <option value="rilis">Rilis Baru</option>
                <option value="peringatan">Peringatan</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
            <div>
              <label htmlFor="announcement-scope" className="sr-only">Target tenant pengumuman</label>
              <select
                id="announcement-scope"
                name="target_scope"
                value={scope}
                onChange={(e) => { setScope(e.target.value as 'semua' | 'pro' | 'gratis'); setAnnError(''); }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="semua">Semua Tenant</option>
                <option value="pro">Paket Pro Saja</option>
                <option value="gratis">Paket Gratis Saja</option>
              </select>
            </div>
          </div>
          <label htmlFor="announcement-show-banner" className="flex items-center gap-2 text-xs text-slate-700">
            <input
              id="announcement-show-banner"
              name="show_as_banner"
              type="checkbox"
              checked={showBanner}
              onChange={(e) => { setShowBanner(e.target.checked); setAnnError(''); }}
              className="accent-[#0047FF]"
            />
            Tampilkan sebagai banner di bagian atas panel
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAnnModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Batal</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#0047FF] text-white px-4 py-2 text-xs font-semibold">Publikasikan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
