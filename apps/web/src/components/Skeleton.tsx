export function Skeleton({ className = '', delay = 0 }: { className?: string; delay?: number }) {
  return <div className={`skeleton ${className}`} style={{ animationDelay: `${delay}ms` }} />;
}

export function LoadingState() {
  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-40" delay={0} />
          <Skeleton className="h-7 w-64" delay={60} />
        </div>
        <Skeleton className="h-10 w-36 rounded-xl" delay={120} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card p-5">
            <Skeleton className="h-9 w-9 rounded-xl" delay={i * 90} />
            <Skeleton className="mt-4 h-3 w-24" delay={i * 90 + 60} />
            <Skeleton className="mt-3 h-7 w-32" delay={i * 90 + 120} />
            <Skeleton className="mt-3 h-2.5 w-20" delay={i * 90 + 180} />
          </div>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="card p-5">
          <Skeleton className="h-4 w-40" delay={260} />
          <div className="mt-6 flex h-[200px] items-end gap-4">
            {[55, 78, 42, 92, 66, 84, 100].map((h, i) => (
              <div key={i} className="skeleton flex-1 rounded-t-lg" style={{ height: `${h}%`, animationDelay: `${300 + i * 70}ms` }} />
            ))}
          </div>
        </div>
        <div className="card p-5">
          <Skeleton className="h-4 w-32" delay={320} />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="mt-4 flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-xl" delay={360 + i * 80} />
              <div className="flex-1"><Skeleton className="h-3 w-full" delay={400 + i * 80} /><Skeleton className="mt-2 h-2.5 w-2/3" delay={440 + i * 80} /></div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" delay={600 + i * 90} />)}
      </div>
    </div>
  );
}
