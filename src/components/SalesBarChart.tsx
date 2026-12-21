import { motion } from 'framer-motion';
import { rupiahPadat } from '../lib/format';
import type { DailySale } from '../lib/types';

export default function SalesBarChart({ data, height = 210 }: { data: DailySale[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  return (
    <div className="w-full">
      <div className="relative" style={{ height }}>
        <div className="absolute inset-0 flex flex-col justify-between">
          {ticks.map((t) => (
            <div key={t} className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-right text-[9.5px] font-medium text-slate-400">{t === 0 ? '0' : rupiahPadat(max * t)}</span>
              <span className="h-px flex-1 border-t border-dashed border-[#E9EDF4]" />
            </div>
          ))}
        </div>
        <div className="absolute inset-0 left-[68px] flex items-end justify-between gap-2 pb-[2px]">
          {data.map((d, i) => {
            const pct = Math.max(6, (d.revenue / max) * 100);
            const isLast = i === data.length - 1;
            return (
              <div key={d.id} className="group relative flex h-full flex-1 items-end">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${pct}%` }}
                  transition={{ delay: 0.08 * i, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  className={`relative w-full rounded-t-[6px] transition-colors ${isLast ? 'bg-[var(--accent)]' : 'bg-[#CFE0FF] group-hover:bg-[#9CC0FF]'}`}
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
      <div className="mt-2 flex justify-between gap-2 pl-[68px]">
        {data.map((d) => <span key={d.id} className="flex-1 text-center text-[10px] font-medium text-slate-400">{d.day_label}</span>)}
      </div>
    </div>
  );
}
