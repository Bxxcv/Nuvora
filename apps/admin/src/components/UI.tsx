/* eslint-disable react-refresh/only-export-components */
import React, { useState, createContext, useContext } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  RefreshCw,
  X,
  Info,
  XCircle,
} from 'lucide-react';

// --- Toast Context ---
interface Toast {
  id: number;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

const ToastContext = createContext<{
  toast: (message: string, type?: Toast['type']) => void;
}>({ toast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = (message: string, type: Toast['type'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-3 left-3 right-3 sm:bottom-4 sm:left-auto sm:right-4 z-[90] flex flex-col gap-2 pointer-events-none sm:w-full sm:max-w-sm">
        {toasts.map((t) => {
          const styles = {
            success: 'bg-slate-900 text-white border-emerald-500/40',
            error: 'bg-rose-950 text-rose-50 border-rose-500/40',
            warning: 'bg-amber-950 text-amber-50 border-amber-500/40',
            info: 'bg-slate-900 text-white border-blue-500/40',
          }[t.type];
          const Icon = {
            success: CheckCircle2,
            error: XCircle,
            warning: AlertTriangle,
            info: Info,
          }[t.type];
          const iconColor = {
            success: 'text-emerald-400',
            error: 'text-rose-400',
            warning: 'text-amber-400',
            info: 'text-blue-400',
          }[t.type];
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm shadow-xl ${styles}`}
            >
              <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${iconColor}`} />
              <span className="flex-1 leading-snug">{t.message}</span>
              <button onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))} className="opacity-60 hover:opacity-100">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

// --- Status Badge ---
const BADGE_MAP: Record<string, string> = {
  aktif: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  sehat: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  lunas: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  dibayar: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  terselesaikan: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  disetujui: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  trial: 'bg-blue-50 text-[#0047FF] border-blue-200',
  pro: 'bg-[#EEF3FF] text-[#0047FF] border-[#C7D8FF]',
  info: 'bg-blue-50 text-blue-700 border-blue-200',
  final: 'bg-blue-50 text-blue-700 border-blue-200',
  terundang: 'bg-blue-50 text-blue-700 border-blue-200',
  grace_period: 'bg-amber-50 text-amber-700 border-amber-200',
  peringatan: 'bg-amber-50 text-amber-700 border-amber-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  jatuh_tempo: 'bg-amber-50 text-amber-700 border-amber-200',
  belum_lunas: 'bg-amber-50 text-amber-700 border-amber-200',
  ditagih: 'bg-amber-50 text-amber-700 border-amber-200',
  investigasi: 'bg-amber-50 text-amber-700 border-amber-200',
  menunggu_persetujuan: 'bg-amber-50 text-amber-700 border-amber-200',
  suspended: 'bg-rose-50 text-rose-700 border-rose-200',
  banned: 'bg-rose-100 text-rose-800 border-rose-300',
  expired: 'bg-rose-50 text-rose-700 border-rose-200',
  gangguan: 'bg-rose-50 text-rose-700 border-rose-200',
  gagal: 'bg-rose-50 text-rose-700 border-rose-200',
  critical: 'bg-rose-50 text-rose-700 border-rose-200',
  dipaksa_logout: 'bg-rose-50 text-rose-700 border-rose-200',
  gratis: 'bg-slate-100 text-slate-600 border-slate-200',
  nonaktif: 'bg-slate-100 text-slate-600 border-slate-200',
  draft: 'bg-slate-100 text-slate-600 border-slate-200',
  logout: 'bg-slate-100 text-slate-600 border-slate-200',
  kedaluwarsa: 'bg-slate-100 text-slate-600 border-slate-200',
};

const LABEL_MAP: Record<string, string> = {
  grace_period: 'Grace Period',
  jatuh_tempo: 'Jatuh Tempo',
  belum_lunas: 'Belum Lunas',
  dipaksa_logout: 'Dipaksa Logout',
  menunggu_persetujuan: 'Menunggu Persetujuan',
  terselesaikan: 'Terselesaikan',
  gratis: 'Gratis',
  pro: 'Pro',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const key = String(status || '').toLowerCase();
  const cls = BADGE_MAP[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const text = label || LABEL_MAP[key] || key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ');
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap tracking-tight ${cls}`}>
      {text}
    </span>
  );
}

// --- KPI Card ---
export function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  biIcon,
  tone = 'blue',
  badge,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  icon?: React.ElementType;
  biIcon?: string;
  tone?: 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';
  badge?: string;
}) {
  const accentBar = {
    blue: 'bg-[#0047FF]',
    emerald: 'bg-emerald-600',
    amber: 'bg-amber-500',
    rose: 'bg-rose-600',
    slate: 'bg-slate-400',
  }[tone];

  const iconCls = {
    blue: 'bg-[#EFF4FF] text-[#0047FF] border-[#D0DFFF]',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
  }[tone];

  return (
    <div className="group relative bg-white rounded-xl border border-slate-200/90 p-4 sm:p-[18px] overflow-hidden hover:border-slate-300 transition-colors">
      <div className={`absolute left-0 top-0 bottom-0 w-[3px] opacity-0 group-hover:opacity-100 transition-opacity ${accentBar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-slate-500">{label}</span>
            {badge && (
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                {badge}
              </span>
            )}
          </div>
          <div className="mt-2.5 text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums truncate">
            {value}
          </div>
          {sub && <div className="mt-1 text-[11px] text-slate-500 truncate">{sub}</div>}
        </div>
        <div className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${iconCls}`}>
          {biIcon ? (
            <i className={`bi ${biIcon} text-[15px] leading-none`} aria-hidden="true" />
          ) : Icon ? (
            <Icon className="h-4 w-4" />
          ) : null}
        </div>
      </div>
    </div>
  );
}

// --- Loading Skeletons (directional shimmer) ---
export function SkeletonCards({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-start justify-between">
            <div className="h-3 w-24 skeleton-shimmer rounded" />
            <div className="h-8 w-8 skeleton-shimmer rounded-lg" />
          </div>
          <div className="h-7 w-28 skeleton-shimmer rounded" />
          <div className="h-2.5 w-36 skeleton-shimmer rounded" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6 }: { rows?: number }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="h-10 bg-slate-50 border-b border-slate-200 px-5 flex items-center gap-6">
        <div className="h-2.5 w-24 skeleton-shimmer rounded" />
        <div className="h-2.5 w-16 skeleton-shimmer rounded" />
        <div className="h-2.5 w-20 skeleton-shimmer rounded" />
        <div className="h-2.5 w-14 skeleton-shimmer rounded ml-auto" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-5 py-4 flex items-center gap-5">
            <div className="h-3.5 w-44 skeleton-shimmer rounded" />
            <div className="h-5 w-16 skeleton-shimmer rounded-md" />
            <div className="h-3.5 w-24 skeleton-shimmer rounded" />
            <div className="h-3.5 w-16 skeleton-shimmer rounded ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Empty & Error States ---
export function EmptyState({
  title = 'Belum ada data',
  description = 'Data yang Anda cari belum tersedia atau tidak cocok dengan filter saat ini.',
  action,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center bg-white rounded-2xl border border-dashed border-slate-300">
      <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      <p className="text-xs text-slate-500 max-w-sm mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center bg-rose-50/70 rounded-2xl border border-rose-200">
      <div className="h-12 w-12 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600 mb-3">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-bold text-rose-900">Gagal memuat data</h3>
      <p className="text-xs text-rose-700 max-w-md mt-1">{message}</p>
      <button
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold transition-colors"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Coba Lagi
      </button>
    </div>
  );
}

// --- Modal ---
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]">
      <div className={`w-full ${maxWidth} bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col`}>
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

// --- Confirm Action Modal (supports mandatory reason & checkbox) ---
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  tone = 'danger',
  requireReason = false,
  reasonLabel = 'Alasan tindakan (wajib masuk Audit Log)',
  reasonPlaceholder = 'Tuliskan alasan spesifik untuk audit...',
  requireCheck = false,
  checkLabel = 'Saya memahami konsekuensi tindakan ini dan tercatat di Audit Log.',
  loading = false,
  extraContent,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  requireCheck?: boolean;
  checkLabel?: string;
  loading?: boolean;
  extraContent?: React.ReactNode;
}) {
  const [reason, setReason] = useState('');
  const [checked, setChecked] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;

  const btnCls = {
    danger: 'bg-rose-600 hover:bg-rose-700 text-white',
    warning: 'bg-amber-600 hover:bg-amber-700 text-white',
    primary: 'bg-[#0047FF] hover:bg-[#0038CC] text-white',
  }[tone];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requireReason && reason.trim().length < 5) {
      setErr('Alasan wajib diisi minimal 5 karakter.');
      return;
    }
    if (requireCheck && !checked) {
      setErr('Centang kotak konfirmasi terlebih dahulu.');
      return;
    }
    setErr('');
    await onConfirm(reason.trim());
    setReason('');
    setChecked(false);
  };

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
        {extraContent}
        {requireReason && (
          <div>
            <label htmlFor="admin-action-reason" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {reasonLabel} <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="admin-action-reason"
              name="reason"
              required
              minLength={5}
              maxLength={500}
              autoComplete="off"
              value={reason}
              onChange={(e) => { setReason(e.target.value); if (err) setErr(''); }}
              rows={3}
              placeholder={reasonPlaceholder}
              aria-invalid={Boolean(err)}
              aria-describedby={err ? 'admin-action-error' : undefined}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0047FF]/30 focus:border-[#0047FF]"
            />
            <p className="mt-1 text-[11px] text-slate-500">Tuliskan alasan yang jelas; tercatat di audit log.</p>
          </div>
        )}
        {requireCheck && (
          <label className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 cursor-pointer">
            <input
              name="confirm_check"
              type="checkbox"
              checked={checked}
              onChange={(e) => { setChecked(e.target.checked); if (err) setErr(''); }}
              className="mt-0.5 rounded border-slate-300 accent-[#0047FF]"
            />
            <span>{checkLabel}</span>
          </label>
        )}
        {err && <div id="admin-action-error" role="alert" className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{err}</div>}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${btnCls}`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// --- Pagination ---
export function Pagination({
  page,
  totalPages,
  total,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onChange: (p: number) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 text-xs text-slate-500">
      <span>
        Total <strong className="text-slate-800">{total}</strong> data · Halaman{' '}
        <strong className="text-slate-800">{page}</strong> dari {totalPages}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Sebelumnya
        </button>
        <button
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          Berikutnya
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// --- Page Header ---
export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
      <div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}
