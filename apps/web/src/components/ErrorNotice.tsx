import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { UserError } from '../lib/api';

type Props = {
  error: UserError;
  onNext?: () => void;
  compact?: boolean;
};

export default function ErrorNotice({ error, onNext, compact = false }: Props) {
  return (
    <div role="alert" className={`flex gap-3 rounded-[12px] border border-red-100 bg-red-50 ${compact ? 'p-3' : 'p-4'}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white text-red-500">
        <AlertTriangle size={17} />
      </span>
      <div className="min-w-0">
        <div className="text-[12.5px] font-bold text-[#101C34]">{error.what}</div>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-600">{error.cause}</p>
        <div className="mt-1.5 text-[10.5px] font-semibold text-slate-500">Kode: {error.code}</div>
        {onNext && (
          <button
            type="button"
            onClick={onNext}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-[9px] bg-white px-3 py-1.5 text-[11px] font-bold text-red-700 ring-1 ring-red-200 transition hover:bg-red-100"
          >
            <RefreshCw size={12} /> {error.nextLabel}
          </button>
        )}
      </div>
    </div>
  );
}
