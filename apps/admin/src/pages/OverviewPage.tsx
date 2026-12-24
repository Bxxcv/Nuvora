import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import {
  formatRupiahCompact,
  formatNumber,
  formatDate,
  timeAgo,
} from '../lib/format';
import {
  KpiCard,
  PageHeader,
  SkeletonCards,
  SkeletonTable,
  ErrorState,
  StatusBadge,
  EmptyState,
} from '../components/UI';
import {
  AnimatedCounter,
  FadeUp,
  StaggerContainer,
  StaggerItem,
} from '../components/Motion';
import {
  SmoothAreaChart,
  InteractiveBarChart,
  DualLineChart,
  StatusDonutChart,
} from '../components/Charts';
import type { DailyMetric, Tenant, AuditLog, SystemHealthItem } from '../types';

interface OverviewData {
  kpis: {
    totalTenants: number;
    active7d: number;
    active30d: number;
    newTenants: number;
    totalUsers: number;
    txPerDay: number;
    aggregateRevenue: number;
    platformRevenue: number;
    dueInvoices: number;
  };
  metrics: DailyMetric[];
  statusDistribution: { label: string; value: number; color: string }[];
  recentTenants: Tenant[];
  recentAudits: AuditLog[];
  alerts: { id: string; type: string; severity: string; title: string; detail: string; route: string }[];
  systemSummary: {
    services: SystemHealthItem[];
    openIncidentsCount: number;
    failedBackupsCount: number;
    unreadNotifsCount: number;
  };
}

export default function OverviewPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<'7d' | '30d' | '90d' | 'custom'>('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ range });
      if (range === 'custom' && startDate && endDate) {
        qs.set('start', startDate);
        qs.set('end', endDate);
      }
      const res = await apiRequest<OverviewData>(`/api/overview?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [range, startDate, endDate]);

  useEffect(() => {
    if (range === 'custom' && (!startDate || !endDate)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [range, startDate, endDate, loadData]);

  const seriesLabel = (d: string) => {
    const dt = new Date(d);
    return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ringkasan Platform"
        subtitle="Pertumbuhan usaha, volume transaksi harian, omzet agregat, dan status operasional Nuvora."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              {(
                [
                  { k: '7d', label: '7 Hari' },
                  { k: '30d', label: '30 Hari' },
                  { k: '90d', label: '90 Hari' },
                  { k: 'custom', label: 'Kustom' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.k}
                  type="button"
                  aria-pressed={range === opt.k}
                  onClick={() => setRange(opt.k)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    range === opt.k
                      ? 'bg-[#0B1324] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {range === 'custom' && (
              <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                <i className="bi bi-calendar3 text-slate-400 text-xs" />
                <input
                  type="date"
                  name="range_start"
                  aria-label="Tanggal mulai ringkasan"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="text-xs focus:outline-none"
                />
                <span className="text-slate-300">-</span>
                <input
                  type="date"
                  name="range_end"
                  aria-label="Tanggal akhir ringkasan"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="text-xs focus:outline-none"
                />
              </div>
            )}
          </div>
        }
      />

      {loading ? (
        <div className="space-y-6">
          <SkeletonCards count={8} />
          <SkeletonTable rows={5} />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : !data ? (
        <EmptyState />
      ) : (
        <>
          {/* KPI Row 1 — staggered animated counters */}
          <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            <StaggerItem>
              <KpiCard
                label="Total Usaha"
                value={<AnimatedCounter value={data.kpis.totalTenants} formatter={formatNumber} />}
                sub="Semua tenant terdaftar"
                biIcon="bi-shop"
                tone="blue"
              />
            </StaggerItem>
            <StaggerItem>
              <KpiCard
                label="Aktif 7 Hari"
                value={<AnimatedCounter value={data.kpis.active7d} formatter={formatNumber} />}
                sub="Transaksi 7 hari terakhir"
                biIcon="bi-activity"
                tone="emerald"
              />
            </StaggerItem>
            <StaggerItem>
              <KpiCard
                label="Aktif 30 Hari"
                value={<AnimatedCounter value={data.kpis.active30d} formatter={formatNumber} />}
                sub="Tenant aktif & trial 30 hr"
                biIcon="bi-shield-check"
                tone="emerald"
              />
            </StaggerItem>
            <StaggerItem>
              <KpiCard
                label="Usaha Baru"
                value={<AnimatedCounter value={data.kpis.newTenants} formatter={formatNumber} />}
                sub="Bergabung 30 hr terakhir"
                biIcon="bi-person-plus"
                tone="blue"
              />
            </StaggerItem>
            <StaggerItem>
              <KpiCard
                label="Total Pengguna"
                value={<AnimatedCounter value={data.kpis.totalUsers} formatter={formatNumber} />}
                sub="Pemilik & karyawan"
                biIcon="bi-people"
                tone="slate"
              />
            </StaggerItem>
          </StaggerContainer>

          {/* KPI Row 2 — staggered animated currency & volume */}
          <StaggerContainer delayChildren={0.14} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StaggerItem>
              <KpiCard
                label="Transaksi / Hari"
                value={<AnimatedCounter value={data.kpis.txPerDay} formatter={formatNumber} />}
                sub={`Rata-rata periode ${range.toUpperCase()}`}
                biIcon="bi-arrow-left-right"
                tone="blue"
              />
            </StaggerItem>
            <StaggerItem>
              <KpiCard
                label="Omzet Agregat"
                value={<AnimatedCounter value={data.kpis.aggregateRevenue} duration={950} formatter={formatRupiahCompact} />}
                sub={`Akumulasi periode ${range}`}
                biIcon="bi-wallet2"
                tone="emerald"
              />
            </StaggerItem>
            <StaggerItem>
              <KpiCard
                label="Pendapatan Platform"
                value={<AnimatedCounter value={data.kpis.platformRevenue} duration={950} formatter={formatRupiahCompact} />}
                sub="Nonaktif hingga komisi disetujui"
                biIcon="bi-pie-chart"
                tone="slate"
                badge="Lanjut"
              />
            </StaggerItem>
            <StaggerItem>
              <KpiCard
                label="Tagihan Jatuh Tempo"
                value={<AnimatedCounter value={data.kpis.dueInvoices} formatter={formatNumber} />}
                sub="Perlu tindak lanjut"
                biIcon="bi-exclamation-circle"
                tone={data.kpis.dueInvoices > 0 ? 'rose' : 'emerald'}
              />
            </StaggerItem>
          </StaggerContainer>

          {/* Alerts Strip */}
          {data.alerts.length > 0 && (
            <FadeUp delay={0.18}>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    <i className="bi bi-exclamation-triangle-fill" />
                    Peringatan Prioritas ({data.alerts.length})
                  </div>
                </div>
                <StaggerContainer stagger={0.04} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {data.alerts.slice(0, 6).map((alert) => (
                    <StaggerItem key={alert.id}>
                      <button
                        onClick={() => navigate(alert.route)}
                        className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors flex items-start justify-between gap-2 ${
                          alert.severity === 'critical'
                            ? 'bg-rose-50/70 border-rose-200 hover:bg-rose-50'
                            : 'bg-amber-50/70 border-amber-200 hover:bg-amber-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className={`text-xs font-bold truncate ${alert.severity === 'critical' ? 'text-rose-900' : 'text-amber-900'}`}>
                            {alert.title}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5 truncate">{alert.detail}</div>
                        </div>
                        <i className="bi bi-arrow-up-right text-slate-400 text-xs shrink-0 mt-0.5" />
                      </button>
                    </StaggerItem>
                  ))}
                </StaggerContainer>
              </div>
            </FadeUp>
          )}

          {/* Primary Charts Grid */}
          <StaggerContainer delayChildren={0.22} stagger={0.06} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <StaggerItem>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Pertumbuhan Tenant</h2>
                    <p className="text-xs text-slate-500">Akumulasi total usaha terdaftar</p>
                  </div>
                  <i className="bi bi-graph-up text-slate-400" />
                </div>
                <SmoothAreaChart
                  data={data.metrics.map((m) => ({
                    label: seriesLabel(m.metric_date),
                    rawDate: m.metric_date,
                    value: m.total_tenants,
                  }))}
                  color="#0047FF"
                  labelName="Total Tenant"
                />
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Transaksi Harian</h2>
                    <p className="text-xs text-slate-500">Volume transaksi lintas semua outlet</p>
                  </div>
                  <i className="bi bi-bar-chart text-slate-400" />
                </div>
                <InteractiveBarChart
                  data={data.metrics.map((m) => ({
                    label: seriesLabel(m.metric_date),
                    rawDate: m.metric_date,
                    value: m.daily_transactions,
                  }))}
                  color="#0047FF"
                />
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Omzet Agregat</h2>
                    <p className="text-xs text-slate-500">Total nilai transaksi harian (Rp)</p>
                  </div>
                  <i className="bi bi-cash-stack text-slate-400" />
                </div>
                <SmoothAreaChart
                  data={data.metrics.map((m) => ({
                    label: seriesLabel(m.metric_date),
                    rawDate: m.metric_date,
                    value: m.aggregate_revenue,
                  }))}
                  color="#059669"
                  labelName="Omzet Harian"
                  valueFormatter={(v) => formatRupiahCompact(v)}
                />
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Tenant Aktif vs Tidak Aktif</h2>
                    <p className="text-xs text-slate-500">Perbandingan aktivitas harian tenant</p>
                  </div>
                  <i className="bi bi-layers text-slate-400" />
                </div>
                <DualLineChart
                  data={data.metrics.map((m) => ({
                    label: seriesLabel(m.metric_date),
                    rawDate: m.metric_date,
                    value: m.active_tenants,
                    value2: m.inactive_tenants,
                  }))}
                  label1="Aktif"
                  label2="Tidak Aktif"
                />
              </div>
            </StaggerItem>
          </StaggerContainer>

          {/* Bottom Split: Recent Tenants, Admin Activity, System Health & Status Donut */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <FadeUp delay={0.28} className="xl:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Usaha Terbaru</h2>
                  <p className="text-xs text-slate-500">Tenant yang terakhir bergabung ke Nuvora</p>
                </div>
                <button
                  onClick={() => navigate('/usaha')}
                  className="text-xs font-semibold text-[#0047FF] hover:underline"
                >
                  Lihat semua <i className="bi bi-arrow-right ml-0.5" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[560px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Usaha & Outlet</th>
                      <th className="px-4 py-3 font-semibold">Paket</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Omzet</th>
                      <th className="px-4 py-3 font-semibold text-right">Daftar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentTenants.map((t, i) => (
                      <tr key={t.id} className={`hover:bg-slate-50 transition-colors animate-fade-up stagger-${Math.min(6, i + 1)}`}>
                        <td className="px-5 py-3">
                          <div className="font-bold text-slate-900">{t.name}</div>
                          <div className="text-[11px] text-slate-500">{t.outlet_name} · {t.city}</div>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={t.plan} /></td>
                        <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-800 tabular-nums">{formatRupiahCompact(t.revenue)}</td>
                        <td className="px-4 py-3 text-right text-slate-500 whitespace-nowrap">{formatDate(t.joined_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </FadeUp>

            <FadeUp delay={0.32} className="space-y-5">
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <h2 className="text-sm font-bold text-slate-900 mb-4">Distribusi Status Usaha</h2>
                <StatusDonutChart items={data.statusDistribution} />
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <i className="bi bi-hdd-network text-[#0047FF]" />
                    <h2 className="text-sm font-bold text-slate-900">Ringkasan Kesehatan</h2>
                  </div>
                  <button onClick={() => navigate('/kesehatan-sistem')} className="text-xs font-semibold text-[#0047FF] hover:underline">
                    Detail
                  </button>
                </div>
                <div className="space-y-2">
                  {data.systemSummary.services.slice(0, 5).map((s) => (
                    <div key={s.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-700 truncate">{s.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[11px] text-slate-500">{s.metric_value}</span>
                        <StatusBadge status={s.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </FadeUp>
          </div>

          {/* Recent Admin Activity */}
          <FadeUp delay={0.36} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Aktivitas Admin Terbaru</h2>
                <p className="text-xs text-slate-500">Cuplikan langsung dari Audit Log permanen</p>
              </div>
              <button onClick={() => navigate('/audit-log')} className="text-xs font-semibold text-[#0047FF] hover:underline">
                Buka Audit Log <i className="bi bi-arrow-right ml-0.5" />
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {data.recentAudits.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">Belum ada aktivitas tercatat.</div>
              ) : (
                data.recentAudits.map((a) => (
                  <div key={a.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50/70">
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                      <StatusBadge status={a.severity} label={a.action_type} />
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900">{a.actor_name}</span>{' '}
                        <span className="text-slate-500">pada</span>{' '}
                        <span className="font-semibold text-slate-800">{a.tenant_name}</span>
                        <span className="text-slate-400"> · {a.old_value} → {a.new_value}</span>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap font-mono">{timeAgo(a.created_at)}</span>
                  </div>
                ))
              )}
            </div>
          </FadeUp>
        </>
      )}
    </div>
  );
}
