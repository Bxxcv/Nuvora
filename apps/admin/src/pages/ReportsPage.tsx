import { useState, useEffect, useCallback } from 'react';
import { Download } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { formatRupiah, formatNumber, formatDate, exportToCsv, PAYMENT_METHOD_LABELS } from '../lib/format';
import {
  PageHeader,
  StatusBadge,
  SkeletonTable,
  ErrorState,
  EmptyState,
  useToast,
} from '../components/UI';

type ReportType = 'tenant' | 'langganan' | 'pendapatan' | 'audit';

export default function ReportsPage() {
  const { toast } = useToast();
  const { admin } = useAuth();
  const perms = admin?.permissions || [];
  const allowedTypes = ([
    { k: 'tenant', label: 'Tenant', perm: 'usaha' },
    { k: 'langganan', label: 'Langganan', perm: 'langganan' },
    { k: 'pendapatan', label: 'Pendapatan Platform', perm: 'langganan' },
    { k: 'audit', label: 'Audit', perm: 'audit' },
  ] as const).filter((t) => admin?.role === 'Super Admin' || perms.includes(t.perm));
  const [type, setType] = useState<ReportType>(() => allowedTypes[0]?.k ?? 'tenant');
  const [tenantFilter, setTenantFilter] = useState('semua');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rows, setRows] = useState<any[]>([]);
  const [tenantNames, setTenantNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ resource: 'reports', type, tenant: tenantFilter, start, end });
      const res = await apiRequest(`/api/admin-ops?${qs.toString()}`);
      setRows(res.rows || []);
      if (type === 'tenant' && tenantFilter === 'semua' && (res.rows || []).length > 0) {
        setTenantNames(res.rows.map((r: { name: string }) => r.name));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [type, tenantFilter, start, end]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  const totals = (() => {
    if (type === 'tenant') {
      return [
        { label: 'Total Tenant', value: formatNumber(rows.length) },
        { label: 'Total Transaksi', value: formatNumber(rows.reduce((s, r) => s + Number(r.transaction_count || 0), 0)) },
        { label: 'Total Omzet Agregat', value: formatRupiah(rows.reduce((s, r) => s + Number(r.revenue || 0), 0)) },
      ];
    }
    if (type === 'langganan') {
      return [
        { label: 'Total Langganan', value: formatNumber(rows.length) },
        { label: 'Paket Pro', value: formatNumber(rows.filter((r) => r.plan === 'Pro').length) },
        { label: 'Total Nilai Tagihan', value: formatRupiah(rows.reduce((s, r) => s + Number(r.amount_due || 0), 0)) },
      ];
    }
    if (type === 'pendapatan') {
      return [
        { label: 'Total Transaksi Bayar', value: formatNumber(rows.length) },
        { label: 'Status Lunas', value: formatNumber(rows.filter((r) => r.status === 'lunas').length) },
        { label: 'Total Pendapatan Masuk', value: formatRupiah(rows.reduce((s, r) => s + Number(r.amount || 0), 0)) },
      ];
    }
    return [{ label: 'Total Entri Audit', value: formatNumber(rows.length) }];
  })();

  const handleExport = () => {
    if (!rows.length) return;
    if (type === 'tenant') {
      exportToCsv('laporan-tenant.csv', ['Usaha', 'Outlet', 'Status', 'Paket', 'Transaksi', 'Omzet'], rows.map((r) => [r.name, r.outlet_name, r.status, r.plan, r.transaction_count, r.revenue]));
    } else if (type === 'langganan') {
      exportToCsv('laporan-langganan.csv', ['Tenant', 'Paket', 'Status', 'Berakhir', 'Tagihan', 'Bayar'], rows.map((r) => [r.tenant_name, r.plan, r.status, formatDate(r.end_date), r.amount_due, r.billing_status]));
    } else if (type === 'pendapatan') {
      exportToCsv('laporan-pendapatan.csv', ['Tenant', 'Metode', 'Tanggal', 'Referensi', 'Nominal', 'Status'], rows.map((r) => [r.tenant_name, PAYMENT_METHOD_LABELS[r.method] || r.method, formatDate(r.paid_at), r.reference_no, r.amount, r.status]));
    } else {
      exportToCsv('laporan-audit.csv', ['Waktu', 'Pelaku', 'Aksi', 'Tenant', 'Lama', 'Baru', 'Alasan'], rows.map((r) => [formatDate(r.created_at), r.actor_name, r.action_type, r.tenant_name, r.old_value, r.new_value, r.reason]));
    }
    toast(`Laporan ${type} berhasil diekspor ke CSV.`, 'success');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Laporan & Ekspor Data"
        subtitle="Unduh laporan tenant, langganan, pendapatan platform, dan audit dengan ringkasan total."
        actions={
          <button type="button" onClick={handleExport} disabled={rows.length === 0} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-4 py-2 text-xs font-semibold disabled:opacity-50">
            <Download className="h-4 w-4" /> Export CSV
          </button>
        }
      />

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {allowedTypes.map((t) => (
          <button
            key={t.k}
            type="button"
            aria-pressed={type === t.k}
            onClick={() => setType(t.k)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border ${type === t.k ? 'bg-[#0047FF] text-white border-[#0047FF]' : 'bg-white border-slate-200 text-slate-600'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select aria-label="Filter tenant laporan" name="tenant_filter" value={tenantFilter} onChange={(e) => setTenantFilter(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white">
          <option value="semua">Semua Tenant</option>
          {tenantNames.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <input type="date" name="start_date" aria-label="Tanggal mulai laporan" value={start} onChange={(e) => setStart(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <input type="date" name="end_date" aria-label="Tanggal akhir laporan" value={end} onChange={(e) => setEnd(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
      </div>

      {/* Summary Totals Above Table */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {totals.map((t) => (
          <div key={t.label} className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <div className="text-xs font-semibold text-slate-500">{t.label}</div>
            <div className="text-xl font-extrabold font-mono text-slate-900 mt-1 tabular-nums">{t.value}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : rows.length === 0 ? (
        <EmptyState title="Tidak ada data laporan pada filter ini" />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  {type === 'tenant' && (
                    <>
                      <th className="px-5 py-3">Usaha</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Paket</th>
                      <th className="px-4 py-3 text-right">Transaksi</th>
                      <th className="px-4 py-3 text-right">Omzet</th>
                    </>
                  )}
                  {type === 'langganan' && (
                    <>
                      <th className="px-5 py-3">Tenant</th>
                      <th className="px-4 py-3">Paket</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Berakhir</th>
                      <th className="px-4 py-3 text-right">Tagihan</th>
                      <th className="px-4 py-3">Bayar</th>
                    </>
                  )}
                  {type === 'pendapatan' && (
                    <>
                      <th className="px-5 py-3">Tanggal</th>
                      <th className="px-4 py-3">Tenant</th>
                      <th className="px-4 py-3">Metode</th>
                      <th className="px-4 py-3">Referensi</th>
                      <th className="px-4 py-3 text-right">Nominal</th>
                      <th className="px-4 py-3">Status</th>
                    </>
                  )}
                  {type === 'audit' && (
                    <>
                      <th className="px-5 py-3">Waktu</th>
                      <th className="px-4 py-3">Pelaku</th>
                      <th className="px-4 py-3">Aksi</th>
                      <th className="px-4 py-3">Tenant</th>
                      <th className="px-4 py-3">Perubahan</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr key={r.id || i} className="hover:bg-slate-50/70">
                    {type === 'tenant' && (
                      <>
                        <td className="px-5 py-3 font-bold text-slate-900">{r.name}</td>
                        <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                        <td className="px-4 py-3"><StatusBadge status={r.plan} /></td>
                        <td className="px-4 py-3 text-right font-mono">{formatNumber(r.transaction_count)}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(r.revenue)}</td>
                      </>
                    )}
                    {type === 'langganan' && (
                      <>
                        <td className="px-5 py-3 font-bold text-slate-900">{r.tenant_name}</td>
                        <td className="px-4 py-3"><StatusBadge status={r.plan} /></td>
                        <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                        <td className="px-4 py-3">{formatDate(r.end_date)}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(r.amount_due)}</td>
                        <td className="px-4 py-3"><StatusBadge status={r.billing_status} /></td>
                      </>
                    )}
                    {type === 'pendapatan' && (
                      <>
                        <td className="px-5 py-3 whitespace-nowrap">{formatDate(r.paid_at)}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{r.tenant_name}</td>
                        <td className="px-4 py-3">{PAYMENT_METHOD_LABELS[r.method] || r.method}</td>
                        <td className="px-4 py-3 font-mono">{r.reference_no}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(r.amount)}</td>
                        <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                      </>
                    )}
                    {type === 'audit' && (
                      <>
                        <td className="px-5 py-3 whitespace-nowrap">{formatDate(r.created_at)}</td>
                        <td className="px-4 py-3 font-semibold">{r.actor_name}</td>
                        <td className="px-4 py-3"><StatusBadge status={r.severity} label={r.action_type} /></td>
                        <td className="px-4 py-3">{r.tenant_name}</td>
                        <td className="px-4 py-3 font-mono text-[11px]">{r.old_value} → {r.new_value}</td>
                      </>
                    )}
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
