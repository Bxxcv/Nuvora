import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, X, XCircle, RefreshCw } from 'lucide-react';
import { usePos } from '../contexts/PosContext';

const STYLE = {
  success: { icon: CheckCircle2, bg: 'bg-emerald-50', color: 'text-emerald-600', bar: 'bg-emerald-500' },
  error: { icon: XCircle, bg: 'bg-red-50', color: 'text-red-600', bar: 'bg-red-500' },
  warning: { icon: AlertTriangle, bg: 'bg-amber-50', color: 'text-amber-600', bar: 'bg-amber-500' },
  info: { icon: Info, bg: 'bg-blue-50', color: 'text-blue-600', bar: 'bg-blue-500' },
};

export default function ToastStack() {
  const { toasts, dismissToast } = usePos();
  return (
    <div className="pointer-events-none fixed right-3 top-3 z-[100] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2.5 sm:right-5 sm:top-5">
      <AnimatePresence>
        {toasts.map((t) => {
          const s = STYLE[t.type];
          const Icon = s.icon;
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 60, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 60, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="pointer-events-auto relative flex gap-3 overflow-hidden rounded-[14px] border border-[#E9EDF4] bg-white p-3.5 pr-9 shadow-[0_16px_45px_rgba(16,28,52,0.16)]"
            >
              <span className={`absolute left-0 top-0 h-full w-[3px] ${s.bar}`} />
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${s.bg} ${s.color}`}>
                <Icon size={17} />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="text-[12.5px] font-bold text-[#101C34]">{t.title}</div>
                {t.type === 'error' && t.cause ? (
                  <>
                    <div className="mt-0.5 text-[11.5px] leading-relaxed text-slate-600">{t.cause}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {t.code && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">Kode: {t.code}</span>}
                      <button
                        type="button"
                        onClick={() => {
                          t.onNext?.();
                          dismissToast(t.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-[10.5px] font-bold text-red-700 ring-1 ring-red-100 transition hover:bg-red-100"
                      >
                        <RefreshCw size={11} /> {t.nextLabel || 'Tutup'}
                      </button>
                    </div>
                  </>
                ) : (
                  t.message && <div className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">{t.message}</div>
                )}
              </div>
              <button onClick={() => dismissToast(t.id)} className="absolute right-2.5 top-2.5 text-slate-300 transition hover:text-slate-600">
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
