import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck, Search, Download, Lock } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDateTime, exportToCsv } from '../lib/format';
import {
  PageHeader,
  StatusBadge,
  SkeletonTable,
  ErrorState,
  EmptyState,
  useToast,
} from '../components/UI';
import type { AuditLog } from '../types';

export default function AuditLogPage() {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const [rows, setRows] = useState<AuditLog[]>([]);
  const [facets, setFacets] = useState<{ actors: string[]; actionTypes: string[]; tenants: string[] }>({
    actors: [],
    actionTypes: [],
    tenants: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [actor, setActor] = useState('semua');
  const [actionType, setActionType] = useState('semua');
  const [tenant, setTenant] = useState(searchParams.get('tenant') || 'semua');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ search, actor, action_type: actionType, tenant, start, end });
      const res = await apiRequest(`/api/audit?${qs.toString()}`);
      setRows(res.data || []);
      if (res.facets) setFacets(res.facets);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search, actor, actionType, tenant, start, end]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  const handleExport = () => {
    exportToCsv(
      'nuvora-audit-log-permanen.csv',
      ['Waktu', 'Pelaku', 'Role', 'Jenis Aksi', 'Target / Tenant', 'Nilai Lama', 'Nilai Baru', 'Alasan', 'Level'],
      rows.map((r) => [formatDateTime(r.created_at), r.actor_name, r.actor_role, r.action_type, r.tenant_name, r.old_value, r.new_value, r.reason, r.severity])
    );
    toast(`${rows.length} entri Audit Log diekspor ke CSV.`, 'success');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Log Permanen"
        subtitle="Catatan kronologis seluruh tindakan Super Admin dan Operator terhadap platform maupun tenant."
        actions={
          <button type="button" onClick={handleExport} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
            <Download className="h-4 w-4" /> Export CSV
          </button>
        }
      />

      {/* Permanent Immutable Banner */}
      <div className="rounded-2xl bg-[#0B1324] text-white px-5 py-4 flex items-start sm:items-center gap-3 shadow-sm">
        <div className="h-10 w-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
          <Lock className="h-5 w-5" />
        </div>
        <div className="text-xs leading-relaxed">
          <div className="font-bold text-sm flex items-center gap-2">
            Log Permanen & Tidak Dapat Dihapus (Append-Only)
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-slate-300 mt-0.5">
            Demi kepatuhan dan keamanan, seluruh entri Audit Log tidak memiliki fungsi edit maupun hapus — baik dari antarmuka maupun API backend.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
        <div className="xl:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            name="audit_search"
            maxLength={80}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            aria-label="Cari audit log"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari aksi, tenant, alasan..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select aria-label="Filter pelaku audit" name="actor_filter" value={actor} onChange={(e) => setActor(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white">
          <option value="semua">Semua Pelaku</option>
          {facets.actors.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select aria-label="Filter jenis aksi audit" name="action_type_filter" value={actionType} onChange={(e) => setActionType(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white">
          <option value="semua">Semua Jenis Aksi</option>
          {facets.actionTypes.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select aria-label="Filter tenant audit" name="tenant_filter" value={tenant} onChange={(e) => setTenant(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white">
          <option value="semua">Semua Tenant</option>
          {facets.tenants.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <div className="flex items-center gap-1.5">
          <input type="date" name="start_date" aria-label="Tanggal mulai audit" value={start} onChange={(e) => setStart(e.target.value)} className="w-1/2 rounded-xl border border-slate-200 px-2 py-2 text-[11px]" />
          <input type="date" name="end_date" aria-label="Tanggal akhir audit" value={end} onChange={(e) => setEnd(e.target.value)} className="w-1/2 rounded-xl border border-slate-200 px-2 py-2 text-[11px]" />
        </div>
      </div>

      {/* Table (NO Edit/Delete Buttons) */}
      {loading ? (
        <SkeletonTable rows={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : rows.length === 0 ? (
        <EmptyState title="Tidak ada catatan audit cocok" />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[1040px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Waktu</th>
                  <th className="px-4 py-3">Admin / Pelaku</th>
                  <th className="px-4 py-3">Jenis Aksi</th>
                  <th className="px-4 py-3">Tenant</th>
                  <th className="px-4 py-3">Nilai Lama</th>
                  <th className="px-4 py-3">Nilai Baru</th>
                  <th className="px-4 py-3">Alasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 whitespace-nowrap font-mono text-[11px] text-slate-500">{formatDateTime(r.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{r.actor_name}</div>
                      <div className="text-[11px] text-slate-400">{r.actor_role}</div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={r.severity} label={r.action_type} /></td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{r.tenant_name}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500 max-w-[180px] truncate">{r.old_value}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-900 font-semibold max-w-[180px] truncate">{r.new_value}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-[240px]">{r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
