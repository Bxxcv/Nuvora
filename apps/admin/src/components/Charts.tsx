import { useState } from 'react';
import { formatDate } from '../lib/format';
import { AnimatedCounter } from './Motion';

interface SeriesPoint {
  label: string;
  rawDate?: string;
  value: number;
  value2?: number;
}

interface AreaChartProps {
  data: SeriesPoint[];
  color?: string;
  valueFormatter?: (v: number) => string;
  height?: number;
  labelName?: string;
}

export function SmoothAreaChart({
  data,
  color = '#0047FF',
  valueFormatter = (v) => v.toLocaleString('id-ID'),
  height = 220,
  labelName = 'Nilai',
}: AreaChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div style={{ height }} className="flex items-center justify-center text-sm text-slate-400">
        Belum ada data pada rentang tanggal ini
      </div>
    );
  }

  const width = 600;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const minVal = 0;
  const range = maxVal - minVal || 1;

  const pts = data.map((d, i) => {
    const x = padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
    const y = padT + plotH - ((d.value - minVal) / range) * plotH;
    return { x, y, ...d };
  });

  const makeSmoothPath = (points: typeof pts) => {
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const cx = (prev.x + curr.x) / 2;
      path += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    return path;
  };

  const linePath = makeSmoothPath(pts);
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z`;
  const gradId = `grad-${color.replace('#', '')}-${labelName.replace(/\s/g, '')}`;

  const yTicks = [0, 0.5, 1];
  const activePt = hoverIdx !== null ? pts[hoverIdx] : null;
  const step = Math.max(1, Math.ceil(data.length / 6));

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((t) => {
          const y = padT + plotH - t * plotH;
          const val = minVal + t * range;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                {val >= 1_000_000 ? `${(val / 1_000_000).toFixed(0)}Jt` : val >= 1000 ? `${(val / 1000).toFixed(0)}rb` : Math.round(val)}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {pts.map((p, i) => (
          (i % step === 0 || i === pts.length - 1) && (
            <text
              key={i}
              x={p.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-medium"
            >
              {p.label}
            </text>
          )
        ))}

        {activePt && (
          <g>
            <line x1={activePt.x} y1={padT} x2={activePt.x} y2={padT + plotH} stroke={color} strokeOpacity="0.35" strokeDasharray="3 3" />
            <circle cx={activePt.x} cy={activePt.y} r="6" fill={color} fillOpacity="0.2" />
            <circle cx={activePt.x} cy={activePt.y} r="3.5" fill="#fff" stroke={color} strokeWidth="2.5" />
          </g>
        )}

        {pts.map((p, i) => {
          const hitW = plotW / Math.max(1, pts.length);
          return (
            <rect
              key={`hit-${i}`}
              x={p.x - hitW / 2}
              y={padT}
              width={hitW}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
              className="cursor-crosshair"
            />
          );
        })}
      </svg>

      {activePt && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-xl bg-slate-900 text-white px-3 py-2 text-xs shadow-lg"
          style={{
            left: `${Math.min(82, Math.max(8, (activePt.x / width) * 100))}%`,
            transform: 'translateX(-50%)',
          }}
        >
          <div className="text-[10px] text-slate-300 font-medium">
            {activePt.rawDate ? formatDate(activePt.rawDate) : activePt.label}
          </div>
          <div className="font-mono font-bold text-sm mt-0.5 tabular-nums">
            {valueFormatter(activePt.value)}
          </div>
          <div className="text-[10px] text-blue-300">{labelName}</div>
        </div>
      )}
    </div>
  );
}

interface BarChartProps {
  data: SeriesPoint[];
  color?: string;
  valueFormatter?: (v: number) => string;
  height?: number;
}

export function InteractiveBarChart({
  data,
  color = '#0047FF',
  valueFormatter = (v) => v.toLocaleString('id-ID'),
  height = 220,
}: BarChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!data || data.length === 0) {
    return (
      <div style={{ height }} className="flex items-center justify-center text-sm text-slate-400">
        Belum ada data
      </div>
    );
  }
  const width = 600;
  const padL = 44;
  const padR = 14;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const slotW = plotW / data.length;
  const barW = Math.max(4, Math.min(26, slotW * 0.62));
  const step = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div className="relative w-full select-none">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" onMouseLeave={() => setHoverIdx(null)}>
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = Math.max(2, (d.value / maxVal) * plotH);
          const x = padL + i * slotW + (slotW - barW) / 2;
          const y = padT + plotH - h;
          const isHover = hoverIdx === i;
          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} className="cursor-pointer">
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={4}
                fill={color}
                fillOpacity={hoverIdx === null || isHover ? 0.92 : 0.35}
                className="transition-opacity duration-150"
              />
              {(i % step === 0 || i === data.length - 1) && (
                <text x={x + barW / 2} y={height - 8} textAnchor="middle" className="fill-slate-400 text-[10px]">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hoverIdx !== null && data[hoverIdx] && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-xl bg-slate-900 text-white px-3 py-1.5 text-xs shadow-lg"
          style={{
            left: `${Math.min(82, Math.max(8, ((padL + hoverIdx * slotW + slotW / 2) / width) * 100))}%`,
            transform: 'translateX(-50%)',
          }}
        >
          <div className="text-[10px] text-slate-300">
            {data[hoverIdx].rawDate ? formatDate(data[hoverIdx].rawDate) : data[hoverIdx].label}
          </div>
          <div className="font-mono font-bold tabular-nums">{valueFormatter(data[hoverIdx].value)}</div>
        </div>
      )}
    </div>
  );
}

interface DualLineProps {
  data: SeriesPoint[];
  label1: string;
  label2: string;
  color1?: string;
  color2?: string;
  height?: number;
}

export function DualLineChart({
  data,
  label1,
  label2,
  color1 = '#059669',
  color2 = '#94A3B8',
  height = 220,
}: DualLineProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!data || data.length === 0) {
    return <div style={{ height }} className="flex items-center justify-center text-sm text-slate-400">Belum ada data</div>;
  }

  const width = 600;
  const padL = 40;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(...data.map((d) => Math.max(d.value, d.value2 || 0)), 1);

  const toPt = (i: number, v: number) => ({
    x: padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW),
    y: padT + plotH - (v / maxVal) * plotH,
  });

  const p1 = data.map((d, i) => toPt(i, d.value));
  const p2 = data.map((d, i) => toPt(i, d.value2 || 0));
  const line = (arr: { x: number; y: number }[]) => arr.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const step = Math.max(1, Math.ceil(data.length / 6));

  return (
    <div className="relative w-full select-none">
      <div className="flex items-center gap-4 mb-2 text-xs">
        <span className="flex items-center gap-1.5 text-slate-700 font-medium">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color1 }} />
          {label1}
        </span>
        <span className="flex items-center gap-1.5 text-slate-600 font-medium">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color2 }} />
          {label2}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" onMouseLeave={() => setHoverIdx(null)}>
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}
        <path d={line(p2)} fill="none" stroke={color2} strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
        <path d={line(p1)} fill="none" stroke={color1} strokeWidth="2.5" strokeLinejoin="round" />
        {p1.map((pt, i) => (
          (i % step === 0 || i === p1.length - 1) && (
            <text key={i} x={pt.x} y={height - 8} textAnchor="middle" className="fill-slate-400 text-[10px]">
              {data[i].label}
            </text>
          )
        ))}
        {hoverIdx !== null && (
          <g>
            <line x1={p1[hoverIdx].x} y1={padT} x2={p1[hoverIdx].x} y2={padT + plotH} stroke="#CBD5E1" strokeDasharray="3 3" />
            <circle cx={p1[hoverIdx].x} cy={p1[hoverIdx].y} r="4" fill={color1} stroke="#fff" strokeWidth="2" />
            <circle cx={p2[hoverIdx].x} cy={p2[hoverIdx].y} r="4" fill={color2} stroke="#fff" strokeWidth="2" />
          </g>
        )}
        {p1.map((pt, i) => {
          const hitW = plotW / Math.max(1, p1.length);
          return (
            <rect key={i} x={pt.x - hitW / 2} y={padT} width={hitW} height={plotH} fill="transparent" onMouseEnter={() => setHoverIdx(i)} className="cursor-crosshair" />
          );
        })}
      </svg>
      {hoverIdx !== null && data[hoverIdx] && (
        <div
          className="pointer-events-none absolute top-8 z-10 rounded-xl bg-slate-900 text-white px-3 py-2 text-xs shadow-lg"
          style={{
            left: `${Math.min(82, Math.max(8, (p1[hoverIdx].x / width) * 100))}%`,
            transform: 'translateX(-50%)',
          }}
        >
          <div className="text-[10px] text-slate-300 mb-1">
            {data[hoverIdx].rawDate ? formatDate(data[hoverIdx].rawDate) : data[hoverIdx].label}
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-emerald-300">{label1}:</span>
            <span className="font-mono font-bold tabular-nums">{data[hoverIdx].value}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-300">{label2}:</span>
            <span className="font-mono font-bold tabular-nums">{data[hoverIdx].value2 || 0}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function StatusDonutChart({ items }: { items: { label: string; value: number; color: string }[] }) {
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  const r = 52;
  const circ = 2 * Math.PI * r;
  const segments = items.map((item, index) => {
    const before = items.slice(0, index).reduce((s, x) => s + (x.value / total) * circ, 0);
    const seg = (item.value / total) * circ;
    return { item, seg, dashOffset: -before };
  });

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle cx="70" cy="70" r={r} fill="none" stroke="#F1F5F9" strokeWidth="18" />
          {segments.map(({ item, seg, dashOffset }) => {
            return (
              <circle
                key={item.label}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={item.color}
                strokeWidth="18"
                strokeDasharray={`${seg} ${circ - seg}`}
                strokeDashoffset={dashOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <AnimatedCounter value={total} className="text-2xl font-extrabold text-slate-900" />
          <span className="text-[11px] font-medium text-slate-500">Total Usaha</span>
        </div>
      </div>
      <div className="flex-1 w-full space-y-2.5">
        {items.map((item) => (
          <div key={item.label} className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="text-slate-700 font-medium">{item.label}</span>
            </div>
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span className="font-bold text-slate-900">{item.value}</span>
              <span className="text-xs text-slate-400 w-10 text-right">{Math.round((item.value / total) * 100)}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
