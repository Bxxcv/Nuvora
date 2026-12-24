import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Download,
  Eye,
  PauseCircle,
  PlayCircle,
  ArrowUpDown,
  Filter,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  formatRupiahCompact,
  formatNumber,
  formatDate,
  timeAgo,
  exportToCsv,
} from '../lib/format';
import {
  PageHeader,
  StatusBadge,
  SkeletonTable,
  ErrorState,
  EmptyState,
  Pagination,
  ConfirmModal,
  useToast,
} from '../components/UI';
import TenantAccessGate from '../components/TenantAccessGate';
import { useAuth } from '../contexts/AuthContext';
import type { Tenant } from '../types';

export default function TenantsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { actorPayload, unlockedTenants } = useAuth();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('semua');
  const [plan, setPlan] = useState('semua');
  const [sort, setSort] = useState('joined_at');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');

  // Selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [gateTarget, setGateTarget] = useState<Tenant | null>(null);
  const [statusTarget, setStatusTarget] = useState<{ tenant: Tenant; nextStatus: 'aktif' | 'suspended' } | null>(null);
  const [bulkTarget, setBulkTarget] = useState<'aktif' | 'suspended' | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadTenants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        search,
        status,
        plan,
        sort,
        dir,
        page: String(page),
        limit: '10',
      });
      const res = await apiRequest(`/api/tenants?${qs.toString()}`);
      setTenants(res.data || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search, status, plan, sort, dir, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadTenants();
  }, [loadTenants]);

  const toggleSort = (col: string) => {
    if (sort === col) setDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSort(col);
      setDir('desc');
    }
    setPage(1);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allSelected = tenants.length > 0 && tenants.every((t) => selectedIds.includes(t.id));
  const toggleAll = () => {
    if (allSelected) setSelectedIds((prev) => prev.filter((id) => !tenants.some((t) => t.id === id)));
    else setSelectedIds((prev) => [...new Set([...prev, ...tenants.map((t) => t.id)])]);
  };

  const handleOpenDetail = (tenant: Tenant) => {
    if (unlockedTenants[tenant.id]) {
      navigate(`/usaha/${tenant.id}`);
    } else {
      setGateTarget(tenant);
    }
  };

  const handleStatusChange = async (reason: string) => {
    if (!statusTarget) return;
    setActionLoading(true);
    try {
      await apiRequest('/api/tenants', {
        method: 'PUT',
        body: JSON.stringify({
          id: statusTarget.tenant.id,
          status: statusTarget.nextStatus,
          reason,
          actor: actorPayload(),
        }),
      });
      toast(`Status ${statusTarget.tenant.name} diperbarui ke ${statusTarget.nextStatus}.`, 'success');
      setStatusTarget(null);
      loadTenants();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkAction = async (reason: string) => {
    if (!bulkTarget || selectedIds.length === 0) return;
    setActionLoading(true);
    try {
      await apiRequest('/api/tenants', {
        method: 'POST',
        body: JSON.stringify({
          action: 'bulk_status',
          ids: selectedIds,
          status: bulkTarget,
          reason,
          actor: actorPayload(),
        }),
      });
      toast(`${selectedIds.length} usaha berhasil diperbarui ke ${bulkTarget}.`, 'success');
      setSelectedIds([]);
      setBulkTarget(null);
      loadTenants();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const qs = new URLSearchParams({ all: 'true', search, status, plan });
      const res = await apiRequest(`/api/tenants?${qs.toString()}`);
      const rows = (res.data || []) as Tenant[];
      exportToCsv(
        'nuvora-daftar-usaha.csv',
        ['Kode', 'Nama Usaha', 'Outlet', 'Pemilik', 'Kota', 'Status', 'Paket', 'Pengguna', 'Transaksi', 'Omzet (Rp)', 'Status Langganan', 'Tanggal Daftar', 'Terakhir Aktif'],
        rows.map((r) => [
          r.code,
          r.name,
          r.outlet_name,
          r.owner_name,
          r.city,
          r.status,
          r.plan,
          r.user_count,
          r.transaction_count,
          r.revenue,
          r.subscription_status,
          formatDate(r.joined_at),
          formatDate(r.last_active_at),
        ])
      );
      toast(`${rows.length} baris usaha berhasil diekspor ke CSV.`, 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daftar Usaha (Tenant)"
        subtitle="Kelola seluruh usaha, outlet, paket langganan, serta status akses tenant."
        actions={
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              name="tenant_search"
              maxLength={80}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              aria-label="Cari usaha atau tenant"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari nama usaha, outlet, pemilik, kota, atau kode..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0047FF]/25 focus:border-[#0047FF]"
            />
          </div>
          <div className="md:col-span-2">
            <select
              aria-label="Filter status usaha"
              name="status_filter"
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#0047FF]"
            >
              <option value="semua">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="trial">Trial</option>
              <option value="expired">Expired</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              aria-label="Filter paket usaha"
              name="plan_filter"
              value={plan}
              onChange={(e) => { setPlan(e.target.value); setPage(1); }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#0047FF]"
            >
              <option value="semua">Semua Paket</option>
              <option value="Pro">Pro</option>
              <option value="Gratis">Gratis</option>
            </select>
          </div>
          <div className="md:col-span-1 flex items-center justify-end">
            <button
              type="button"
              onClick={() => { setSearch(''); setStatus('semua'); setPlan('semua'); setPage(1); }}
              className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-50 flex items-center justify-center gap-1"
              title="Reset Filter"
            >
              <Filter className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EEF3FF] border border-[#C7D8FF] px-3.5 py-2.5 text-xs">
            <span className="font-bold text-[#0047FF]">{selectedIds.length} usaha dipilih</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBulkTarget('aktif')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 font-semibold"
              >
                <PlayCircle className="h-3.5 w-3.5" /> Aktifkan Massal
              </button>
              <button
                type="button"
                onClick={() => setBulkTarget('suspended')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 font-semibold"
              >
                <PauseCircle className="h-3.5 w-3.5" /> Suspend Massal
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-slate-600 hover:text-slate-900 font-semibold px-2"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <SkeletonTable rows={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadTenants} />
      ) : tenants.length === 0 ? (
        <EmptyState
          title="Tidak ada usaha ditemukan"
          description="Ubah kata kunci pencarian atau filter status/paket untuk menampilkan daftar usaha."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[1120px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3 w-10">
                    <input type="checkbox" aria-label="Pilih semua usaha di halaman ini" checked={allSelected} onChange={toggleAll} className="rounded accent-[#0047FF]" />
                  </th>
                  <th className="px-3 py-3 cursor-pointer hover:text-slate-800" onClick={() => toggleSort('name')}>
                    <span className="inline-flex items-center gap-1">Usaha & Outlet <ArrowUpDown className="h-3 w-3" /></span>
                  </th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 cursor-pointer hover:text-slate-800" onClick={() => toggleSort('plan')}>
                    <span className="inline-flex items-center gap-1">Paket <ArrowUpDown className="h-3 w-3" /></span>
                  </th>
                  <th className="px-3 py-3 cursor-pointer hover:text-slate-800 text-right" onClick={() => toggleSort('user_count')}>
                    Pengguna
                  </th>
                  <th className="px-3 py-3 cursor-pointer hover:text-slate-800 text-right" onClick={() => toggleSort('transaction_count')}>
                    Transaksi
                  </th>
                  <th className="px-3 py-3 cursor-pointer hover:text-slate-800 text-right" onClick={() => toggleSort('revenue')}>
                    Omzet
                  </th>
                  <th className="px-3 py-3">Langganan</th>
                  <th className="px-3 py-3 cursor-pointer hover:text-slate-800" onClick={() => toggleSort('joined_at')}>
                    Daftar
                  </th>
                  <th className="px-3 py-3 cursor-pointer hover:text-slate-800" onClick={() => toggleSort('last_active_at')}>
                    Terakhir Aktif
                  </th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenants.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <input
                        type="checkbox"
                        aria-label={`Pilih usaha ${t.name}`}
                        checked={selectedIds.includes(t.id)}
                        onChange={() => toggleSelect(t.id)}
                        className="rounded accent-[#0047FF]"
                      />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="font-bold text-slate-900">{t.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {t.outlet_name} · <span className="font-mono">{t.code}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5"><StatusBadge status={t.status} /></td>
                    <td className="px-3 py-3.5"><StatusBadge status={t.plan} /></td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums">{formatNumber(t.user_count)}</td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums">{formatNumber(t.transaction_count)}</td>
                    <td className="px-3 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiahCompact(t.revenue)}
                    </td>
                    <td className="px-3 py-3.5"><StatusBadge status={t.subscription_status} /></td>
                    <td className="px-3 py-3.5 whitespace-nowrap text-slate-500">{formatDate(t.joined_at)}</td>
                    <td className="px-3 py-3.5 whitespace-nowrap text-slate-500">{timeAgo(t.last_active_at)}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(t)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#EEF3FF] hover:bg-blue-100 text-[#0047FF] px-2.5 py-1.5 font-semibold"
                          title="Lihat Detail (wajib alasan)"
                        >
                          <Eye className="h-3.5 w-3.5" /> Detail
                        </button>
                        {t.status === 'suspended' ? (
                          <button
                            type="button"
                            aria-label={`Aktifkan ${t.name}`}
                            onClick={() => setStatusTarget({ tenant: t, nextStatus: 'aktif' })}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 p-1.5 text-emerald-700"
                            title="Aktifkan"
                          >
                            <PlayCircle className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Suspend ${t.name}`}
                            onClick={() => setStatusTarget({ tenant: t, nextStatus: 'suspended' })}
                            className="rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 p-1.5 text-rose-700"
                            title="Suspend"
                          >
                            <PauseCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
        </div>
      )}

      {/* Tenant Access Gate (Reason) */}
      <TenantAccessGate
        open={Boolean(gateTarget)}
        tenantId={gateTarget?.id || null}
        tenantName={gateTarget?.name || ''}
        onClose={() => setGateTarget(null)}
        onGranted={() => {
          const targetId = gateTarget?.id;
          setGateTarget(null);
          if (targetId) navigate(`/usaha/${targetId}`);
        }}
      />

      {/* Single Suspend / Activate Confirm */}
      <ConfirmModal
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleStatusChange}
        loading={actionLoading}
        tone={statusTarget?.nextStatus === 'suspended' ? 'danger' : 'primary'}
        title={statusTarget?.nextStatus === 'suspended' ? `Suspend ${statusTarget.tenant.name}?` : `Aktifkan ${statusTarget?.tenant.name}?`}
        description={
          statusTarget?.nextStatus === 'suspended'
            ? 'Menangguhkan usaha akan menghentikan sementara akses kasir dan operasional pemilik maupun karyawan.'
            : 'Mengaktifkan kembali usaha akan memulihkan akses operasional dan status langganan.'
        }
        confirmLabel={statusTarget?.nextStatus === 'suspended' ? 'Ya, Suspend Usaha' : 'Ya, Aktifkan Usaha'}
        requireReason
        requireCheck={statusTarget?.nextStatus === 'suspended'}
      />

      {/* Bulk Suspend / Activate Confirm */}
      <ConfirmModal
        open={Boolean(bulkTarget)}
        onClose={() => setBulkTarget(null)}
        onConfirm={handleBulkAction}
        loading={actionLoading}
        tone={bulkTarget === 'suspended' ? 'danger' : 'primary'}
        title={bulkTarget === 'suspended' ? `Suspend ${selectedIds.length} Usaha Sekaligus?` : `Aktifkan ${selectedIds.length} Usaha Sekaligus?`}
        description="Perubahan massal akan diterapkan ke seluruh usaha terpilih dan dicatat ke Audit Log."
        confirmLabel={bulkTarget === 'suspended' ? 'Suspend Massal' : 'Aktifkan Massal'}
        requireReason
        requireCheck
      />
    </div>
  );
}
