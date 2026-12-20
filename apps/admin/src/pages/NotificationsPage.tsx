import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Mail, MessageSquare, Smartphone } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDateTime } from '../lib/format';
import {
  PageHeader,
  StatusBadge,
  SkeletonTable,
  ErrorState,
  EmptyState,
  useToast,
} from '../components/UI';
import { useAuth } from '../contexts/AuthContext';
import type { AppNotification } from '../types';

const CAT_LABELS: Record<string, string> = {
  tenant_baru: 'Tenant Baru',
  tagihan: 'Tagihan Jatuh Tempo',
  pembayaran: 'Pembayaran Masuk',
  error_sistem: 'Error Sistem',
  backup: 'Backup Gagal',
  login_mencurigakan: 'Login Mencurigakan',
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { setUnreadNotifications } = useAuth();

  const [items, setItems] = useState<AppNotification[]>([]);
  const [prefs, setPrefs] = useState<Record<string, { in_app: boolean; email_nanti: boolean; whatsapp_nanti: boolean }>>({});
  const [category, setCategory] = useState('semua');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin-ops?resource=notifications');
      setItems(res.notifications || []);
      setPrefs(res.preferences || {});
      setUnreadNotifications(res.unreadCount || 0);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [setUnreadNotifications]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  const filtered = category === 'semua' ? items : items.filter((i) => i.category === category);

  const toggleRead = async (item: AppNotification) => {
    try {
      await apiRequest('/api/admin-ops', {
        method: 'PUT',
        body: JSON.stringify({ type: 'notification', id: item.id, is_read: !item.is_read }),
      });
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleMarkAll = async () => {
    try {
      await apiRequest('/api/admin-ops', {
        method: 'POST',
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
      toast('Semua notifikasi ditandai sudah dibaca.', 'success');
      loadData();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleTogglePref = async (cat: string) => {
    const current = prefs[cat] || { in_app: true, email_nanti: false, whatsapp_nanti: false };
    const nextPrefs = { ...prefs, [cat]: { ...current, in_app: !current.in_app } };
    setPrefs(nextPrefs);
    try {
      await apiRequest('/api/admin-ops', {
        method: 'PUT',
        body: JSON.stringify({ type: 'notification_prefs', preferences: nextPrefs }),
      });
      toast('Preferensi notifikasi disimpan.', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pusat Notifikasi"
        subtitle="Tenant baru, tagihan jatuh tempo, pembayaran masuk, error sistem, backup gagal, dan login mencurigakan."
        actions={
          <button onClick={handleMarkAll} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-4 py-2 text-xs font-semibold">
            <CheckCheck className="h-4 w-4" /> Tandai Semua Dibaca
          </button>
        }
      />

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {['semua', ...Object.keys(CAT_LABELS)].map((k) => (
          <button
            key={k}
            onClick={() => setCategory(k)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border ${category === k ? 'bg-[#0047FF] text-white border-[#0047FF]' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            {k === 'semua' ? 'Semua' : CAT_LABELS[k]}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-6"><EmptyState title="Tidak ada notifikasi pada kategori ini" /></div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filtered.map((n) => (
                  <div key={n.id} className={`p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${!n.is_read ? 'bg-[#EEF3FF]/45' : ''}`}>
                    <div className="flex items-start gap-3 min-w-0">
                      <span className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${n.severity === 'critical' ? 'bg-rose-500' : n.severity === 'warning' ? 'bg-amber-500' : 'bg-[#0047FF]'}`} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900">{n.title}</span>
                          <StatusBadge status={n.severity} label={CAT_LABELS[n.category] || n.category} />
                          {!n.is_read && <span className="text-[10px] font-bold text-[#0047FF]">Baru</span>}
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                        <div className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.created_at)}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {n.related_route && (
                        <button onClick={() => navigate(n.related_route)} className="text-xs font-semibold text-[#0047FF] hover:underline">
                          Buka
                        </button>
                      )}
                      <button
                        onClick={() => toggleRead(n)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        {n.is_read ? 'Tandai Belum Dibaca' : 'Tandai Dibaca'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 h-fit space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0047FF]" />
              <h3 className="text-sm font-bold text-slate-900">Preferensi Notifikasi</h3>
            </div>
            <div className="space-y-3">
              {Object.entries(CAT_LABELS).map(([k, label]) => {
                const enabled = prefs[k]?.in_app ?? true;
                return (
                  <div key={k} className="rounded-xl bg-slate-50 border border-slate-100 p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-800">{label}</div>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold"><Smartphone className="h-3 w-3" /> In-App</span>
                        <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> Email (Tahap Lanjut)</span>
                        <span className="inline-flex items-center gap-1"><MessageSquare className="h-3 w-3" /> WA (Tahap Lanjut)</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleTogglePref(k)}
                      className={`h-6 w-10 rounded-full relative transition-colors ${enabled ? 'bg-[#0047FF]' : 'bg-slate-300'}`}
                    >
                      <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${enabled ? 'left-5' : 'left-1'}`} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
