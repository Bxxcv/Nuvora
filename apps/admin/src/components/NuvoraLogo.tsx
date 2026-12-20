interface NuvoraLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
}

export default function NuvoraLogo({ size = 'md', showWordmark = true, subtitle }: NuvoraLogoProps) {
  const iconSizes = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-14 w-14',
  };

  const textSizes = {
    sm: 'text-[17px]',
    md: 'text-[20px]',
    lg: 'text-[28px]',
  };

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className={`${iconSizes[size]} shrink-0 rounded-xl bg-white border border-slate-200/80 shadow-xs overflow-hidden flex items-center justify-center`}>
        <img
          src="/favicon.svg"
          alt="Logo Nuvora"
          className="h-full w-full object-contain"
        />
      </div>
      {showWordmark && (
        <div className="leading-none">
          <div className={`${textSizes[size]} font-extrabold tracking-tight text-slate-900 flex items-center gap-1.5`}>
            <span>Nuvora</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#0047FF] inline-block" />
          </div>
          {subtitle && (
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0047FF] mt-1">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
