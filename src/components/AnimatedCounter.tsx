import { useEffect, useRef, useState } from 'react';

type Props = {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  className?: string;
};

export default function AnimatedCounter({ value, format = (n) => Math.round(n).toLocaleString('id-ID'), duration = 1200, className }: Props) {
  const [display, setDisplay] = useState(0);
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (value - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <span className={className}>{formatRef.current(display)}</span>;
}
