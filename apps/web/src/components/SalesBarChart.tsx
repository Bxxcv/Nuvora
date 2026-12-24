import { motion } from 'framer-motion';
import { rupiahPadat } from '../lib/format';
import type { DailySale } from '../lib/types';

export default function SalesBarChart({ data, height = 210 }: { data: DailySale[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const barTone = (revenue: number) => {
    if (revenue <= 0) return '#FEF3C7';
    const ratio = revenue / max;
    if (ratio <= 0.2) return '#FEF3C7';
    if (ratio <= 0.4) return '#FDE68A';
    if (ratio <= 0.6) return '#FCD34D';
    if (ratio <= 0.8) return '#93C5FD';
    return 'var(--accent)';
  };
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  return (
    <div className="w-full">
      <div className="relative" style={{ height }}>
        <div className="absolute inset-0 flex flex-col justify-between">
          {ticks.map((t) => (
            <div key={t} className="flex items-center gap-2">
              <span className="w-11 shrink-0 text-right text-[9px] font-medium text-slate-400 sm:w-14 sm:text-[9.5px]">{t === 0 ? '0' : rupiahPadat(max * t)}</span>
              <span className="h-px flex-1 border-t border-dashed border-[#E9EDF4]" />
            </div>
          ))}
        </div>
        <div
          className="absolute inset-0 left-[52px] grid items-end gap-0.5 pb-[2px] sm:left-[68px] sm:gap-2"
          style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
        >
          {data.map((d, i) => {
            const pct = Math.max(6, (d.revenue / max) * 100);
            const isLast = i === data.length - 1;
            return (
              <div key={d.id} className="group relative flex h-full min-w-0 items-end">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${pct}%` }}
                  transition={{ delay: 0.08 * i, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  style={{ backgroundColor: barTone(d.revenue) }}
                  className={`relative w-full rounded-t-[6px] transition-[filter] group-hover:brightness-95 ${isLast ? 'ring-2 ring-[#0C1B36]/15 ring-offset-1' : ''}`}
                >
                  <div className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#0C1B36] px-2 py-1 text-[10px] font-semibold text-white shadow-lg group-hover:block">
                    {rupiahPadat(d.revenue)}
                  </div>
                </motion.div>
              </div>
            );
          })}
        </div>
      </div>
      <div
        className="mt-2 grid gap-0.5 pl-[52px] sm:gap-2 sm:pl-[68px]"
        style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
      >
        {data.map((d, i) => {
          const showOnMobile = (data.length - 1 - i) % 2 === 0;
          return (
            <span
              key={d.id}
              className={`min-w-0 text-center text-[9px] font-medium text-slate-400 sm:text-[10px] ${showOnMobile ? '' : 'invisible sm:visible'}`}
            >
              {d.day_label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
