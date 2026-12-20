import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useId } from 'react';
import type { ReactNode } from 'react';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
};

export default function Modal({ open, onClose, title, subtitle, children, footer, width = 520 }: Props) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0C1B36]/45 p-2.5 backdrop-blur-[3px] sm:p-4"
          onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            className="flex max-h-[calc(100dvh-20px)] w-full flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_30px_80px_rgba(12,27,54,0.28)] sm:max-h-[88vh]"
            style={{ maxWidth: width }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
          >
            <div className="flex shrink-0 items-start justify-between border-b border-[#EEF1F6] px-4 py-4 sm:px-6">
              <div>
                <h3 id={titleId} className="text-[15.5px] font-bold tracking-[-0.01em] text-[#101C34]">{title}</h3>
                {subtitle && <p className="mt-0.5 text-[11.5px] text-slate-400">{subtitle}</p>}
              </div>
              <button type="button" onClick={onClose} aria-label="Tutup dialog" className="flex h-8 w-8 items-center justify-center rounded-[9px] text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
                <X size={17} />
              </button>
            </div>
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">{children}</div>
            {footer && <div className="shrink-0 border-t border-[#EEF1F6] bg-[#FBFCFE] px-4 py-3 sm:px-6 sm:py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
