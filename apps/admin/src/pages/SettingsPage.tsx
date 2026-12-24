import { useState, useEffect, useCallback } from 'react';
import { Save, ShieldCheck, Lock, CreditCard, Megaphone } from 'lucide-react';
import { apiRequest } from '../lib/api';
import NuvoraLogo from '../components/NuvoraLogo';
import {
  PageHeader,
  SkeletonTable,
  ErrorState,
  useToast,
} from '../components/UI';
import { useAuth } from '../contexts/AuthContext';
import type { PlatformSettings } from '../types';

export default function SettingsPage() {
  const { toast } = useToast();
  const { actorPayload } = useAuth();

  const [form, setForm] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<PlatformSettings>('/api/admin-ops?resource=settings');
      setForm(res);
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = { ...form };
      delete payload.default_ppn_rate;
      const updated = await apiRequest<PlatformSettings>('/api/admin-ops', {
        method: 'PUT',
        body: JSON.stringify({
          type: 'settings',
          ...payload,
          require_2fa_for_admins: form.require_2fa_for_admins,
          actor: actorPayload(),
        }),
      });
      setForm(updated);
      toast('Pengaturan platform berhasil disimpan & dicatat di Audit Log.', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleMethod = (key: string) => {
    if (!form) return;
    const next = (form.accepted_payment_methods || []).map((m) =>
      m.key === key ? { ...m, enabled: !m.enabled } : m
    );
    setForm({ ...form, accepted_payment_methods: next });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengaturan Platform"
        subtitle="Profil Nuvora, harga paket, metode pembayaran, template pengumuman, dan kebijakan keamanan admin."
      />

      {/* Explicit security rule: NO secrets or API keys in UI */}
      <div className="rounded-2xl bg-slate-900 text-white px-4 py-3 flex items-center gap-2.5 text-xs">
        <Lock className="h-4 w-4 text-emerald-400 shrink-0" />
        <span>
          Demi keamanan, <strong>tidak ada secret, token, atau API key</strong> yang ditampilkan di antarmuka Pengaturan Platform.
        </span>
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : form ? (
        <form onSubmit={handleSave} className="space-y-5">
          {/* Brand Profile */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Profil & Identitas Platform</h2>
            <div className="flex items-center gap-4 pb-2">
              <NuvoraLogo size="lg" subtitle="Brand Resmi" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Platform</label>
                <input
                  value={form.platform_name}
                  onChange={(e) => setForm({ ...form, platform_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline</label>
                <input
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Support</label>
                <input
                  type="email"
                  value={form.support_email}
                  onChange={(e) => setForm({ ...form, support_email: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Pricing */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Harga Paket</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Harga Paket Gratis (Rp / bln)</label>
                <input
                  type="number"
                  value={form.free_plan_price}
                  onChange={(e) => setForm({ ...form, free_plan_price: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Harga Paket Pro (Rp / bln)</label>
                <input
                  type="number"
                  value={form.pro_plan_price}
                  onChange={(e) => setForm({ ...form, pro_plan_price: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          {/* Accepted Payment Methods */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#0047FF]" />
              <h2 className="text-sm font-bold text-slate-900">Metode Pembayaran Diterima</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(form.accepted_payment_methods || []).map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => toggleMethod(m.key)}
                  className={`rounded-2xl border p-4 text-left transition-all ${m.enabled ? 'border-[#0047FF] bg-[#EEF3FF]' : 'border-slate-200 bg-slate-50 opacity-70'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{m.label}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${m.enabled ? 'bg-[#0047FF] text-white' : 'bg-slate-300 text-slate-700'}`}>
                      {m.enabled ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">{m.detail}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Announcement Template */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#0047FF]" />
              <h2 className="text-sm font-bold text-slate-900">Template Pengumuman Standar</h2>
            </div>
            <textarea
              rows={3}
              value={form.announcement_template}
              onChange={(e) => setForm({ ...form, announcement_template: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          {/* Admin Security Policy */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">Kebijakan Keamanan Admin</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Maks. Percobaan Login Gagal</label>
                <input
                  type="number"
                  min={3}
                  max={10}
                  value={form.max_login_attempts}
                  onChange={(e) => setForm({ ...form, max_login_attempts: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Durasi Kunci Sementara (Menit)</label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={form.lockout_minutes}
                  onChange={(e) => setForm({ ...form, lockout_minutes: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Batas Waktu Sesi (Menit)</label>
                <input
                  type="number"
                  min={15}
                  max={480}
                  value={form.session_timeout_minutes}
                  onChange={(e) => setForm({ ...form, session_timeout_minutes: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={form.require_reason_for_tenant_access}
                  onChange={(e) => setForm({ ...form, require_reason_for_tenant_access: e.target.checked })}
                  className="mt-0.5 accent-[#0047FF]"
                />
                <span>
                  <strong className="text-slate-900 block">Wajib Alasan untuk Data Tenant</strong>
                  <span className="text-slate-500">Setiap pembukaan detail usaha dicatat permanen ke Audit Log.</span>
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-5 py-2.5 text-xs font-bold shadow-sm disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
