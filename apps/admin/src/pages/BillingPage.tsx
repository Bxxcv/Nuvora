import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Download,
  CalendarPlus,
  BellRing,
  CheckCircle2,
  XCircle,
  CreditCard,
  Clock,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  formatRupiah,
  formatDate,
  daysRemaining,
  exportToCsv,
  PAYMENT_METHOD_LABELS,
} from '../lib/format';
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
import type { Subscription, Payment } from '../types';

export default function BillingPage() {
  const { toast } = useToast();
  const { actorPayload } = useAuth();

  const [tab, setTab] = useState<'langganan' | 'pembayaran'>('langganan');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Manual Payment Modal
  const [payModal, setPayModal] = useState(false);
  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [method, setMethod] = useState<'transfer' | 'qris_statis' | 'cash_offline'>('transfer');
  const [amount, setAmount] = useState('');
  const [planPrices, setPlanPrices] = useState<Record<string, number>>({});
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [periodLabel, setPeriodLabel] = useState('1 Tahun Pro');
  const [extendDays, setExtendDays] = useState('365');
  const [refNo, setRefNo] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/billing');
      setSubs(res.subscriptions || []);
      setPayments(res.payments || []);
      if (!selectedSubId && res.subscriptions?.length) {
        setSelectedSubId(String(res.subscriptions[0].id));
      }
      try {
        const pol = await apiRequest('/api/admin-ops?resource=settings');
        if (pol) setPlanPrices({ Gratis: pol.free_plan_price ?? 0, Pro: pol.pro_plan_price ?? 0 });
      } catch {
        // Harga paket hanya memengaruhi default nominal pembayaran manual.
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [selectedSubId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  const filteredSubs = statusFilter === 'semua' ? subs : subs.filter((s) => s.status === statusFilter);

  const openPayModal = (sub?: Subscription) => {
    const chosen = sub || subs.find((s) => String(s.id) === selectedSubId) || subs[0];
    if (chosen) {
      setSelectedSubId(String(chosen.id));
      setAmount(String(Number(chosen.amount_due) || planPrices.Pro || 0));
    }
    setPeriodLabel('1 Tahun Pro');
    setExtendDays('365');
    setPayModal(true);
  };

  const handleSelectSub = (id: string) => {
    setSelectedSubId(id);
    const chosen = subs.find((s) => String(s.id) === id);
    if (chosen) setAmount(String(Number(chosen.amount_due) || planPrices.Pro || 0));
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = subs.find((s) => String(s.id) === selectedSubId);
    if (!sub) return;
    setBusy(true);
    try {
      await apiRequest('/api/billing', {
        method: 'POST',
        body: JSON.stringify({
          action: 'record_payment',
          subscription_id: sub.id,
          tenant_id: sub.tenant_id,
          tenant_name: sub.tenant_name,
          plan: 'Pro',
          method,
          amount: Number(amount),
          paid_at: `${paidAt}T09:00:00Z`,
          period_label: periodLabel,
          extend_days: Number(extendDays),
          reference_no: refNo,
          notes,
          actor: actorPayload(),
        }),
      });
      toast(`Pembayaran manual ${sub.tenant_name} berhasil dicatat, masa aktif diperpanjang, dan Paket Pro aktif.`, 'success');
      setPayModal(false);
      setRefNo('');
      setNotes('');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExtend = async (sub: Subscription) => {
    try {
      await apiRequest('/api/billing', {
        method: 'POST',
        body: JSON.stringify({
          action: 'extend_subscription',
          subscription_id: sub.id,
          days: 30,
          reason: 'Perpanjangan manual +30 hari',
          actor: actorPayload(),
        }),
      });
      toast(`Masa aktif ${sub.tenant_name} diperpanjang 30 hari.`, 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleReminder = async (sub: Subscription) => {
    try {
      await apiRequest('/api/billing', {
        method: 'POST',
        body: JSON.stringify({ action: 'send_reminder', subscription_id: sub.id, actor: actorPayload() }),
      });
      toast(`Pengingat tagihan dijadwalkan untuk ${sub.tenant_name}.`, 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleToggleSubPaid = async (sub: Subscription) => {
    const next = sub.billing_status === 'lunas' ? 'belum_lunas' : 'lunas';
    try {
      await apiRequest('/api/billing', {
        method: 'PUT',
        body: JSON.stringify({ type: 'subscription', id: sub.id, billing_status: next, actor: actorPayload() }),
      });
      toast(`Tagihan ${sub.tenant_name} ditandai ${next === 'lunas' ? 'Lunas' : 'Belum Lunas'}.`, 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleTogglePayStatus = async (p: Payment) => {
    const next = p.status === 'lunas' ? 'belum_lunas' : 'lunas';
    try {
      await apiRequest('/api/billing', {
        method: 'PUT',
        body: JSON.stringify({ type: 'payment', id: p.id, status: next, actor: actorPayload() }),
      });
      toast(`Status pembayaran diperbarui.`, 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleExport = () => {
    if (tab === 'langganan') {
      exportToCsv(
        'nuvora-langganan.csv',
        ['Tenant', 'Paket', 'Status', 'Mulai', 'Berakhir', 'Sisa Hari', 'Tagihan (Rp)', 'Status Bayar'],
        filteredSubs.map((s) => [s.tenant_name, s.plan, s.status, formatDate(s.start_date), formatDate(s.end_date), daysRemaining(s.end_date), s.amount_due, s.billing_status])
      );
    } else {
      exportToCsv(
        'nuvora-pembayaran.csv',
        ['Tenant', 'Metode', 'Nominal (Rp)', 'Tanggal Bayar', 'Periode', 'Referensi', 'Status', 'Dicatat Oleh'],
        payments.map((p) => [p.tenant_name, PAYMENT_METHOD_LABELS[p.method] || p.method, p.amount, formatDate(p.paid_at), p.period_label, p.reference_no, p.status, p.recorded_by])
      );
    }
    toast('Laporan berhasil diekspor ke CSV.', 'success');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Langganan & Tagihan"
        subtitle="Kelola status langganan Gratis/Pro, verifikasi pembayaran manual, perpanjang masa aktif, dan pengingat tagihan."
        actions={
          <>
            <button onClick={handleExport} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
              <Download className="h-4 w-4" /> Export Laporan
            </button>
            <button onClick={() => openPayModal()} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-4 py-2 text-xs font-semibold">
              <Plus className="h-4 w-4" /> Catat Pembayaran Manual
            </button>
          </>
        }
      />

      {/* Payment Gateway Placeholder */}
      <div className="rounded-2xl bg-slate-900 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            <CreditCard className="h-4 w-4 text-blue-300" />
          </div>
          <div>
            <div className="text-xs font-bold flex items-center gap-2">
              Integrasi Payment Gateway Otomatis
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-semibold">Tahap Lanjut</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Saat ini seluruh pembayaran diverifikasi manual melalui Transfer Bank, QRIS Statis, atau Cash/Offline. Integrasi gateway otomatis (VA, e-wallet, QRIS dinamis) belum diaktifkan.
            </p>
          </div>
        </div>
      </div>

      {/* Tabs & Status Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setTab('langganan')}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'langganan' ? 'bg-[#0047FF] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
          >
            Daftar Langganan ({subs.length})
          </button>
          <button
            onClick={() => setTab('pembayaran')}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'pembayaran' ? 'bg-[#0047FF] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
          >
            Riwayat Pembayaran ({payments.length})
          </button>
        </div>

        {tab === 'langganan' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="trial">Trial</option>
            <option value="grace_period">Grace Period</option>
            <option value="expired">Expired</option>
            <option value="suspended">Suspended</option>
          </select>
        )}
      </div>

      {loading ? (
        <SkeletonTable rows={7} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : tab === 'langganan' ? (
        filteredSubs.length === 0 ? (
          <EmptyState title="Tidak ada langganan pada status ini" />
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[940px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Tenant</th>
                    <th className="px-4 py-3">Paket</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Masa Aktif</th>
                    <th className="px-4 py-3">Sisa Hari</th>
                    <th className="px-4 py-3 text-right">Tagihan</th>
                    <th className="px-4 py-3">Bayar</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubs.map((s) => {
                    const rem = daysRemaining(s.end_date);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-bold text-slate-900">{s.tenant_name}</td>
                        <td className="px-4 py-3"><StatusBadge status={s.plan} /></td>
                        <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">{formatDate(s.start_date)} — {formatDate(s.end_date)}</td>
                        <td className="px-4 py-3 font-mono font-bold">
                          <span className={`inline-flex items-center gap-1 ${rem <= 0 ? 'text-rose-600' : rem <= 7 ? 'text-amber-600' : 'text-emerald-600'}`}>
                            <Clock className="h-3 w-3" /> {rem <= 0 ? `Lewat ${Math.abs(rem)} hr` : `${rem} hr`}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">{formatRupiah(s.amount_due)}</td>
                        <td className="px-4 py-3"><StatusBadge status={s.billing_status} /></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openPayModal(s)}
                              className="rounded-lg bg-[#EEF3FF] text-[#0047FF] px-2.5 py-1.5 font-semibold"
                            >
                              Bayar
                            </button>
                            <button onClick={() => handleExtend(s)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100" title="Perpanjang +30 hari">
                              <CalendarPlus className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => handleToggleSubPaid(s)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100" title="Tandai Lunas/Belum Lunas">
                              {s.billing_status === 'lunas' ? <XCircle className="h-3.5 w-3.5 text-amber-600" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                            </button>
                            <button onClick={() => handleReminder(s)} className={`rounded-lg border p-1.5 ${s.auto_reminder_sent ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-600 hover:bg-slate-100'}`} title="Kirim Pengingat">
                              <BellRing className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[840px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Tenant</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3">Periode Aktif</th>
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 whitespace-nowrap text-slate-500">{formatDate(p.paid_at)}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{p.tenant_name}</td>
                    <td className="px-4 py-3">{PAYMENT_METHOD_LABELS[p.method] || p.method}</td>
                    <td className="px-4 py-3">{p.period_label}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{p.reference_no}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">{formatRupiah(p.amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleTogglePayStatus(p)}
                        className="text-xs font-semibold text-[#0047FF] hover:underline"
                      >
                        Tandai {p.status === 'lunas' ? 'Belum Lunas' : 'Lunas'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Payment Modal */}
      <Modal
        open={payModal}
        onClose={() => setPayModal(false)}
        title="Catat Pembayaran Manual"
        subtitle="Verifikasi transfer bank, QRIS statis, atau cash/offline; perpanjang masa aktif dan aktifkan Paket Pro."
      >
        <form onSubmit={handleRecordPayment} className="space-y-3.5">
          <div className="rounded-xl border border-blue-100 bg-[#EEF3FF] px-3 py-2 text-xs text-slate-700">
            Paket setelah pembayaran: <strong>Pro</strong> (Rp{planPrices.Pro ?? 399000}/tahun). Paket Pro langsung berlaku di POS dan panel setelah reload.
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Tenant / Langganan *</label>
            <select
              value={selectedSubId}
              onChange={(e) => handleSelectSub(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              {subs.map((s) => (
                <option key={s.id} value={s.id}>{s.tenant_name} ({s.plan} — {s.status})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Metode *</label>
              <select value={method} onChange={(e) => setMethod(e.target.value as 'transfer' | 'qris_statis' | 'cash_offline')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white">
                <option value="transfer">Transfer Bank</option>
                <option value="qris_statis">QRIS Statis</option>
                <option value="cash_offline">Cash / Offline</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal (Rp) *</label>
              <input type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Bayar *</label>
              <input type="date" required value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Perpanjang (Hari)</label>
              <input type="number" value={extendDays} onChange={(e) => setExtendDays(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Label Periode *</label>
              <input type="text" required value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">No. Referensi *</label>
              <input type="text" required value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="TRF-202612-001" className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Bukti mutasi diverifikasi..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Batal</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-4 py-2 text-xs font-semibold disabled:opacity-60">
              {busy ? 'Menyimpan...' : 'Simpan & Aktifkan Pro'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
