import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, X, XCircle } from 'lucide-react';
import { usePos } from '../contexts/PosContext';

const STYLE = {
  success: { icon: CheckCircle2, iconBg: 'bg-emerald-50 text-emerald-600', border: 'border-emerald-200' },
  error: { icon: XCircle, iconBg: 'bg-rose-50 text-rose-600', border: 'border-rose-200' },
  warning: { icon: AlertTriangle, iconBg: 'bg-amber-50 text-amber-600', border: 'border-amber-200' },
  info: { icon: Info, iconBg: 'bg-blue-50 text-blue-600', border: 'border-blue-200' },
};

export default function ToastStack() {
  const { toasts, dismissToast } = usePos();
  return (
    <div className="pointer-events-none fixed right-3 top-3 z-[100] flex w-[min(380px,calc(100vw-24px))] flex-col gap-2.5 sm:right-5 sm:top-5">
      <AnimatePresence>
        {toasts.map((t) => {
          const s = STYLE[t.type];
          const Icon = s.icon;
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 24, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border ${s.border} bg-white p-3.5 pr-9 shadow-xl shadow-slate-900/10 sm:p-4`}
            >
              <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${s.iconBg}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-slate-900">{t.title}</div>
                {t.type === 'error' && t.cause ? (
                  <>
                    <div className="mt-0.5 text-xs leading-relaxed text-slate-600">{t.cause}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {t.code && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">Kode: {t.code}</span>}
                      <button
                        type="button"
                        onClick={() => {
                          t.onNext?.();
                          dismissToast(t.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[10.5px] font-bold text-white transition hover:bg-blue-600"
                      >
                        <RefreshCw className="h-3 w-3" /> {t.nextLabel || 'Tutup'}
                      </button>
                    </div>
                  </>
                ) : (
                  t.message && <div className="mt-0.5 text-xs leading-relaxed text-slate-600">{t.message}</div>
                )}
              </div>
              <button type="button" aria-label="Tutup notifikasi" onClick={() => dismissToast(t.id)} className="absolute right-2.5 top-2.5 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
