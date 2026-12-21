import { AlertTriangle, RefreshCw, ShieldAlert, ArrowUpRight, X } from 'lucide-react';
import { motion } from 'framer-motion';
import type { AppError } from '../types/merchant';

interface ErrorBannerProps {
  error: AppError;
  onRetry?: () => void;
  onUpgrade?: () => void;
  onDismiss?: () => void;
}

export default function ErrorBanner({ error, onRetry, onUpgrade, onDismiss }: ErrorBannerProps) {
  const isAccessDenied = error.code === 'LOGIN-03' || error.code === 'AUTH-403';
  const isQuotaFull = error.code === 'QUOTA-01';

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      role="alert"
      className={`rounded-2xl border p-4 sm:p-5 shadow-sm ${
        isAccessDenied
          ? 'bg-rose-50/90 border-rose-200 text-rose-950'
          : isQuotaFull
          ? 'bg-amber-50/95 border-amber-200 text-amber-950'
          : 'bg-red-50/90 border-red-200 text-red-950'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            isQuotaFull
              ? 'bg-amber-100 text-amber-700'
              : 'bg-rose-100 text-rose-600'
          }`}
        >
          {isAccessDenied ? (
            <ShieldAlert className="h-5 w-5" strokeWidth={1.75} />
          ) : (
            <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-display text-sm sm:text-base font-bold tracking-tight">
              {error.title}
            </h4>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase ${
                isQuotaFull
                  ? 'bg-amber-200/80 text-amber-900'
                  : 'bg-rose-200/80 text-rose-900'
              }`}
            >
              {error.code}
            </span>
          </div>

          <p className="mt-1 text-sm leading-relaxed opacity-90">{error.message}</p>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/75 px-3 py-2 text-xs sm:text-sm border border-black/5">
            <p className="text-[#0B1536]/85">
              <span className="font-semibold">Saran tindakan:</span> {error.action}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {isQuotaFull && onUpgrade && (
                <button
                  type="button"
                  onClick={onUpgrade}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#013EFB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0032CC] transition-colors cursor-pointer"
                >
                  Upgrade ke Pro
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1536] hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Coba Lagi
                </button>
              )}
            </div>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup pesan error"
            className="rounded-lg p-1 text-slate-500 hover:bg-black/5 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}
      </div>
    </motion.div>
  );
}
