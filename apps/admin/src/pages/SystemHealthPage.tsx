import { useState, useEffect, useCallback } from 'react';
import {
  Server,
  Database,
  RefreshCw,
  HardDrive,
  AlertTriangle,
  Smartphone,
  Wrench,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDateTime, timeAgo } from '../lib/format';
import {
  PageHeader,
  StatusBadge,
  SkeletonCards,
  SkeletonTable,
  ErrorState,
  ConfirmModal,
  useToast,
} from '../components/UI';
import { useAuth } from '../contexts/AuthContext';
import type { SystemHealthItem } from '../types';

interface SyncTenant {
  id: number;
  name: string;
  sync_failed_count: number;
  app_version: string;
  last_active_at: string;
  status: string;
}

export default function SystemHealthPage() {
  const { toast } = useToast();
  const { actorPayload, setMaintenanceState } = useAuth();

  const [health, setHealth] = useState<SystemHealthItem[]>([]);
  const [syncTenants, setSyncTenants] = useState<SyncTenant[]>([]);
  const [maint, setMaint] = useState({ maintenance_mode: false, maintenance_message: '' });
  const [maintMsgDraft, setMaintMsgDraft] = useState('');
  const [confirmMaint, setConfirmMaint] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/system');
      setHealth(res.health || []);
      setSyncTenants(res.syncTenants || []);
      if (res.maintenance) {
        setMaint(res.maintenance);
        setMaintMsgDraft(res.maintenance.maintenance_message || '');
        setMaintenanceState(Boolean(res.maintenance.maintenance_mode), res.maintenance.maintenance_message || '');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [setMaintenanceState]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  const services = health.filter((h) => h.category === 'service' || h.category === 'backup');
  const versions = health.filter((h) => h.category === 'version');
  const incidents = health.filter((h) => h.category === 'incident');

  const handleToggleMaintenance = async (reason: string) => {
    setBusy(true);
    try {
      const nextMode = !maint.maintenance_mode;
      const res = await apiRequest('/api/system', {
        method: 'PUT',
        body: JSON.stringify({
          type: 'maintenance',
          maintenance_mode: nextMode,
          maintenance_message: maintMsgDraft || reason,
          reason,
          actor: actorPayload(),
        }),
      });
      setMaint(res);
      setMaintenanceState(Boolean(res.maintenance_mode), res.maintenance_message || '');
      toast(`Maintenance mode ${res.maintenance_mode ? 'DIAKTIFKAN' : 'DINONAKTIFKAN'}.`, 'warning');
      setConfirmMaint(false);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveIncident = async (id: number) => {
    try {
      await apiRequest('/api/system', {
        method: 'PUT',
        body: JSON.stringify({ type: 'incident', id, status: 'terselesaikan', actor: actorPayload() }),
      });
      toast('Insiden ditandai terselesaikan.', 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const iconFor = (name: string) => {
    const low = name.toLowerCase();
    if (low.includes('database')) return Database;
    if (low.includes('storage')) return HardDrive;
    if (low.includes('sinkron')) return RefreshCw;
    return Server;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kesehatan Sistem"
        subtitle="Pantau ketersediaan API, database, sinkronisasi, backup, storage, error rate, versi aplikasi, dan insiden."
        actions={
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700"
          >
            <RefreshCw className="h-4 w-4" /> Segarkan Status
          </button>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <SkeletonCards count={4} />
          <SkeletonTable rows={4} />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <>
          {/* Service Status Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((s) => {
              const Icon = iconFor(s.name);
              return (
                <div key={s.id} className="bg-white rounded-2xl border border-slate-200/80 p-5">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${s.status === 'sehat' ? 'bg-emerald-50 text-emerald-600' : s.status === 'peringatan' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{s.name}</div>
                        <div className="text-[11px] text-slate-400">{timeAgo(s.recorded_at)}</div>
                      </div>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="font-mono text-xl font-extrabold text-slate-900">{s.metric_value}</div>
                  <p className="text-xs text-slate-500 mt-1">{s.detail}</p>
                </div>
              );
            })}
          </div>

          {/* Maintenance Mode Panel */}
          <div className={`rounded-2xl border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${maint.maintenance_mode ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-200/80'}`}>
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <Wrench className={`h-4 w-4 ${maint.maintenance_mode ? 'text-amber-700' : 'text-[#0047FF]'}`} />
                <h2 className="text-sm font-bold text-slate-900">Maintenance Mode Platform</h2>
                <StatusBadge status={maint.maintenance_mode ? 'warning' : 'aktif'} label={maint.maintenance_mode ? 'Aktif' : 'Normal'} />
              </div>
              <label htmlFor="maintenance-message-draft" className="sr-only">Pesan banner pemeliharaan</label>
              <input
                id="maintenance-message-draft"
                name="maintenance_message_draft"
                type="text"
                maxLength={500}
                autoComplete="off"
                enterKeyHint="done"
                value={maintMsgDraft}
                onChange={(e) => setMaintMsgDraft(e.target.value)}
                placeholder="Pesan banner pemeliharaan untuk seluruh panel..."
                className="w-full max-w-xl rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setConfirmMaint(true)}
              className={`rounded-xl px-4 py-2.5 text-xs font-bold text-white shrink-0 ${maint.maintenance_mode ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-600 hover:bg-amber-700'}`}
            >
              {maint.maintenance_mode ? 'Nonaktifkan Maintenance Mode' : 'Aktifkan Maintenance Mode'}
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Failed Sync per Tenant */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <h3 className="text-sm font-bold text-slate-900">Gagal Sinkron per Tenant</h3>
                </div>
                <span className="text-xs font-mono text-slate-500">{syncTenants.length} tenant</span>
              </div>
              {syncTenants.length === 0 ? (
                <div className="p-6 text-center text-xs text-emerald-600 font-semibold">Semua tenant sinkron dengan baik.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {syncTenants.map((t) => (
                    <div key={t.id} className="px-5 py-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-900">{t.name}</div>
                        <div className="text-[11px] text-slate-500">Versi POS: <span className="font-mono">{t.app_version}</span> · {timeAgo(t.last_active_at)}</div>
                      </div>
                      <span className="rounded-full bg-rose-50 border border-rose-200 text-rose-700 px-2.5 py-0.5 font-mono font-bold">
                        {t.sync_failed_count} gagal
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* App Versions */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#0047FF]" />
                <h3 className="text-sm font-bold text-slate-900">Versi Aplikasi Aktif</h3>
              </div>
              <div className="divide-y divide-slate-100">
                {versions.map((v) => (
                  <div key={v.id} className="px-5 py-3.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{v.name}</div>
                      <div className="text-[11px] text-slate-500">{v.detail}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-800">{v.metric_value}</span>
                      <StatusBadge status={v.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Incidents */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Daftar Insiden & Peringatan Otomatis</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {incidents.map((inc) => (
                <div key={inc.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge status={inc.status} />
                      <span className="font-bold text-slate-900">{inc.name}</span>
                      <span className="font-mono text-[11px] text-slate-400">{inc.metric_value}</span>
                    </div>
                    <p className="text-slate-600">{inc.detail}</p>
                    <p className="text-[11px] text-slate-400">{formatDateTime(inc.recorded_at)}</p>
                  </div>
                  {inc.status !== 'terselesaikan' && (
                    <button
                      type="button"
                      onClick={() => handleResolveIncident(inc.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 font-semibold shrink-0"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Tandai Selesai
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <ConfirmModal
        open={confirmMaint}
        onClose={() => setConfirmMaint(false)}
        onConfirm={handleToggleMaintenance}
        loading={busy}
        tone="warning"
        title={maint.maintenance_mode ? 'Nonaktifkan Maintenance Mode?' : 'Aktifkan Maintenance Mode?'}
        description="Banner peringatan akan ditampilkan kepada seluruh pengguna dan admin selama mode pemeliharaan aktif."
        confirmLabel={maint.maintenance_mode ? 'Nonaktifkan' : 'Aktifkan Sekarang'}
        requireReason
      />
    </div>
  );
}
