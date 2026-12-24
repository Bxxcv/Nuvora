import { useState, useEffect, useCallback } from 'react';
import { Lock, Download, Save, SlidersHorizontal, Info } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatRupiah, exportToCsv } from '../lib/format';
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
import type { CommissionConfig, CommissionReport } from '../types';

export default function CommissionsPage() {
  const { toast } = useToast();
  const { actorPayload } = useAuth();

  const [config, setConfig] = useState<CommissionConfig | null>(null);
  const [reports, setReports] = useState<CommissionReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [schemeName, setSchemeName] = useState('');
  const [ratePercent, setRatePercent] = useState('0');
  const [editReport, setEditReport] = useState<CommissionReport | null>(null);
  const [repStatus, setRepStatus] = useState<CommissionReport['status']>('draft');
  const [refundAdj, setRefundAdj] = useState('0');
  const [repNotes, setRepNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/commissions');
      setConfig(res.config);
      setReports(res.reports || []);
      if (res.config) {
        setSchemeName(res.config.scheme_name);
        setRatePercent(String(res.config.rate_percent));
      }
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

  const handleSaveScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setBusy(true);
    try {
      await apiRequest('/api/commissions', {
        method: 'PUT',
        body: JSON.stringify({
          type: 'config',
          id: config.id,
          scheme_name: schemeName,
          rate_percent: Number(ratePercent),
          is_active: config.is_active,
          reason: 'Pembaruan rancangan skema komisi (tahap lanjut)',
          actor: actorPayload(),
        }),
      });
      toast('Rancangan skema komisi disimpan (tetap nonaktif hingga disetujui).', 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editReport) return;
    setBusy(true);
    try {
      await apiRequest('/api/commissions', {
        method: 'PUT',
        body: JSON.stringify({
          type: 'report',
          id: editReport.id,
          status: repStatus,
          refund_adjustment: Number(refundAdj),
          notes: repNotes,
          actor: actorPayload(),
        }),
      });
      toast('Laporan komisi & penyesuaian refund diperbarui.', 'success');
      setEditReport(null);
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      'nuvora-komisi-platform.csv',
      ['Tenant', 'Periode', 'Subtotal Setelah Diskon', 'Komisi (%)', 'Nilai Komisi', 'Penyesuaian Refund', 'Neto Komisi', 'Status', 'Catatan'],
      reports.map((r) => [r.tenant_name, r.period, r.base_subtotal, r.commission_rate, r.commission_amount, r.refund_adjustment, r.net_commission, r.status, r.notes])
    );
    toast('Laporan komisi diekspor ke CSV.', 'success');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Komisi Platform"
        subtitle="Rancangan skema komisi, dasar perhitungan, dan laporan per tenant (fitur tahap lanjut)."
        badge={config ? <StatusBadge status={config.approval_status} label={`Tahap Lanjut · ${config.approval_status === 'disetujui' ? 'Aktif' : 'Nonaktif'}`} /> : <StatusBadge status="menunggu_persetujuan" label="Tahap Lanjut · Nonaktif" />}
        actions={
          <button onClick={handleExport} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
            <Download className="h-4 w-4" /> Export CSV
          </button>
        }
      />

      <div className="rounded-2xl bg-amber-50 border border-amber-300/80 p-4 flex items-start gap-3">
        <Lock className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-950 leading-relaxed">
          <div className="font-bold text-sm">Fitur Belum Diaktifkan</div>
          <p className="mt-1">
            Modul Komisi Platform berada pada status <strong>Menunggu Persetujuan</strong> dan <strong>belum memotong/menagih tenant</strong> sampai angka komisi resmi disetujui manajemen. Dasar perhitungan selalu menggunakan <strong>subtotal setelah diskon</strong>.
          </p>
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <>
          {config && (
            <form onSubmit={handleSaveScheme} className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[#0047FF]" />
                  <h2 className="text-sm font-bold text-slate-900">Pengaturan Skema Komisi (Draft)</h2>
                </div>
                <StatusBadge status={config.approval_status} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Skema</label>
                  <input value={schemeName} onChange={(e) => setSchemeName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Persentase Komisi (%)</label>
                  <input type="number" step="0.1" min="0" max="100" value={ratePercent} onChange={(e) => setRatePercent(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Aktivasi</label>
                  <div className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5" /> {config && config.is_active ? 'Aktif' : 'Terkunci (Menunggu Persetujuan)'}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-start gap-2 text-xs text-slate-600">
                <Info className="h-4 w-4 text-[#0047FF] shrink-0 mt-0.5" />
                <span>
                  <strong>Basis Komisi:</strong> {config.basis_description}
                </span>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold">
                  <Save className="h-3.5 w-3.5" /> Simpan Rancangan Skema
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">Simulasi Laporan Komisi per Tenant & Periode</h2>
              <p className="text-xs text-slate-500">Dilengkapi status draft / final / ditagih / dibayar serta riwayat penyesuaian refund.</p>
            </div>
            {reports.length === 0 ? (
              <EmptyState title="Belum ada laporan komisi" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[920px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Tenant</th>
                      <th className="px-4 py-3">Periode</th>
                      <th className="px-4 py-3 text-right">Subtotal Dasar (Setelah Diskon)</th>
                      <th className="px-4 py-3 text-right">Rate</th>
                      <th className="px-4 py-3 text-right">Komisi Kotor</th>
                      <th className="px-4 py-3 text-right">Refund Adj.</th>
                      <th className="px-4 py-3 text-right">Neto</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reports.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <div className="font-bold text-slate-900">{r.tenant_name}</div>
                          {r.notes && <div className="text-[11px] text-slate-400 truncate max-w-[200px]">{r.notes}</div>}
                        </td>
                        <td className="px-4 py-3 font-mono">{r.period}</td>
                        <td className="px-4 py-3 text-right font-mono">{formatRupiah(r.base_subtotal)}</td>
                        <td className="px-4 py-3 text-right font-mono">{r.commission_rate}%</td>
                        <td className="px-4 py-3 text-right font-mono">{formatRupiah(r.commission_amount)}</td>
                        <td className="px-4 py-3 text-right font-mono text-rose-600">-{formatRupiah(r.refund_adjustment)}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">{formatRupiah(r.net_commission)}</td>
                        <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              setEditReport(r);
                              setRepStatus(r.status);
                              setRefundAdj(String(r.refund_adjustment || 0));
                              setRepNotes(r.notes || '');
                            }}
                            className="text-xs font-semibold text-[#0047FF] hover:underline"
                          >
                            Sesuaikan
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <Modal
        open={Boolean(editReport)}
        onClose={() => setEditReport(null)}
        title={`Penyesuaian Komisi — ${editReport?.tenant_name || ''}`}
        subtitle={`Periode ${editReport?.period || ''}`}
      >
        <form onSubmit={handleSaveReport} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Status Laporan</label>
            <select value={repStatus} onChange={(e) => setRepStatus(e.target.value as CommissionReport['status'])} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="draft">Draft</option>
              <option value="final">Final</option>
              <option value="ditagih">Ditagih</option>
              <option value="dibayar">Dibayar</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Penyesuaian Refund (Rp)</label>
            <input type="number" min="0" value={refundAdj} onChange={(e) => setRefundAdj(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Penyesuaian</label>
            <textarea rows={2} value={repNotes} onChange={(e) => setRepNotes(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditReport(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Batal</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#0047FF] text-white px-4 py-2 text-xs font-semibold">Simpan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
