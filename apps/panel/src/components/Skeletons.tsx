export function RingkasanSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-blue-100/80 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-28 rounded-lg nuvora-skeleton" />
              <div className="h-10 w-10 rounded-xl nuvora-skeleton" />
            </div>
            <div className="h-8 w-36 rounded-lg nuvora-skeleton" />
            <div className="h-3.5 w-24 rounded-lg nuvora-skeleton" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-3xl border border-blue-100/80 bg-white p-6 space-y-4">
          <div className="h-5 w-44 rounded-lg nuvora-skeleton" />
          <div className="h-3 w-full rounded-full nuvora-skeleton" />
          <div className="grid grid-cols-3 gap-3 pt-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-2xl nuvora-skeleton" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-7 rounded-3xl border border-blue-100/80 bg-white p-6 space-y-4">
          <div className="h-5 w-52 rounded-lg nuvora-skeleton" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 w-full rounded-2xl nuvora-skeleton" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function KaryawanSkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-24 w-full rounded-3xl border border-blue-100/80 bg-white p-5 nuvora-skeleton" />
      <div className="rounded-3xl border border-blue-100/80 bg-white p-5 space-y-4">
        <div className="flex justify-between gap-4">
          <div className="h-10 w-64 rounded-xl nuvora-skeleton" />
          <div className="h-10 w-40 rounded-xl nuvora-skeleton" />
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 w-full rounded-2xl nuvora-skeleton" />
        ))}
      </div>
    </div>
  );
}

export function PengaturanSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-3xl border border-blue-100/80 bg-white p-6 space-y-4">
        <div className="h-6 w-48 rounded-lg nuvora-skeleton" />
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-12 w-full rounded-xl nuvora-skeleton" />
        ))}
      </div>
      <div className="lg:col-span-5 space-y-6">
        <div className="h-56 rounded-3xl border border-blue-100/80 bg-white p-6 nuvora-skeleton" />
        <div className="h-56 rounded-3xl border border-blue-100/80 bg-white p-6 nuvora-skeleton" />
      </div>
    </div>
  );
}
