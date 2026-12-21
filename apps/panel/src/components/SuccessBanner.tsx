import { CheckCircle2, ArrowRight, X } from 'lucide-react';
import { motion } from 'framer-motion';

interface SuccessBannerProps {
  title?: string;
  message: string;
  nextLabel?: string;
  onNext: () => void;
  onDismiss?: () => void;
}

export default function SuccessBanner({
  title = 'Berhasil Disimpan',
  message,
  nextLabel = 'Selanjutnya',
  onNext,
  onDismiss,
}: SuccessBannerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 sm:p-5 text-emerald-950 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <h4 className="font-display text-sm sm:text-base font-bold text-emerald-950">
              {title}
            </h4>
            <p className="mt-0.5 text-sm text-emerald-800">{message}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#013EFB] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[#0032CC] transition-all cursor-pointer"
          >
            {nextLabel}
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Tutup notifikasi"
              className="rounded-xl p-2 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
