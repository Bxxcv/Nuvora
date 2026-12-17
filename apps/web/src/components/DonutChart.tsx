import { motion } from 'framer-motion';

export type Slice = { label: string; value: number; color: string };

export default function DonutChart({ slices, total }: { slices: Slice[]; total: number }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const lengths = slices.map((s) => (total > 0 ? (s.value / total) * circumference : 0));
  const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((sum, len) => sum + len, 0));
  return (
    <div className="flex items-center gap-6">
      <div className="relative h-[140px] w-[140px] shrink-0">
        <svg width="140" height="140" viewBox="0 0 140 140">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#F0F3F8" strokeWidth="16" />
          {slices.map((s, i) => {
            const length = lengths[i];
            return (
              <motion.circle
                key={s.label}
                cx="70" cy="70" r={radius} fill="none" stroke={s.color} strokeWidth="16" strokeLinecap="round"
                initial={{ strokeDasharray: `0 ${circumference}` }}
                animate={{ strokeDasharray: `${Math.max(0, length - 3)} ${circumference}` }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
                strokeDashoffset={-offsets[i]}
                transform="rotate(-90 70 70)"
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[9.5px] font-medium text-slate-400">Total</span>
          <span className="text-[14px] font-extrabold text-[#101C34]">{total} trx</span>
        </div>
      </div>
      <div className="flex-1 space-y-3">
        {slices.map((s) => (
          <div key={s.label} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
              <span className="text-[11.5px] font-medium text-slate-600">{s.label}</span>
            </div>
            <span className="text-[11.5px] font-bold text-[#101C34]">{total ? Math.round((s.value / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
