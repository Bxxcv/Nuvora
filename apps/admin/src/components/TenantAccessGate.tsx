import React, { useState } from 'react';
import { ShieldCheck, Lock } from 'lucide-react';
import { Modal } from './UI';
import { apiRequest } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

export default function TenantAccessGate({
  open,
  tenantId,
  tenantName,
  onClose,
  onGranted,
}: {
  open: boolean;
  tenantId: string | null;
  tenantName: string;
  onClose: () => void;
  onGranted: () => void;
}) {
  const { unlockTenantAccess } = useAuth();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    if (reason.trim().length < 5) {
      setError('Alasan akses wajib diisi minimal 5 karakter.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await apiRequest('/api/tenants', {
        method: 'POST',
        body: JSON.stringify({
          action: 'log_access',
          tenant_id: tenantId,
          tenant_name: tenantName,
          reason: reason.trim(),
        }),
      });
      unlockTenantAccess(tenantId, reason.trim());
      setReason('');
      onGranted();
    } catch (err) {
      setError((err as Error).message || 'Verifikasi gagal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Verifikasi Akses Data Tenant"
      subtitle={`Kebijakan keamanan Nuvora mewajibkan alasan untuk membuka detail sensitif ${tenantName}.`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl bg-[#EEF3FF] border border-[#C7D8FF] p-3 flex items-start gap-2.5 text-xs text-slate-700">
          <Lock className="h-4 w-4 text-[#0047FF] shrink-0 mt-0.5" />
          <span>
            Akses ini dicatat secara permanen ke <strong>Audit Log</strong>; data kontak sensitif tetap disamarkan.
          </span>
        </div>

        <div>
          <label htmlFor="tenant-access-reason" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Alasan Akses Data <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="tenant-access-reason"
            name="access_reason"
            rows={2}
            required
            maxLength={500}
            autoComplete="off"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: Investigasi tiket #412 kendala sinkronisasi kasir"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'tenant-access-error' : undefined}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0047FF]/30 focus:border-[#0047FF]"
          />
        </div>

        {error && (
          <div id="tenant-access-error" role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0047FF] hover:bg-[#0038CC] text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            {loading ? 'Memverifikasi...' : 'Verifikasi & Buka Detail'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
