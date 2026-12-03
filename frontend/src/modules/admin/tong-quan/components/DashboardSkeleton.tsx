'use client';

export default function DashboardSkeleton() {
  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-64 bg-slate-200 rounded-lg" />
          <div className="h-4 w-96 max-w-full bg-slate-100 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-10 w-72 bg-slate-200 rounded-xl" />
          <div className="h-10 w-28 bg-slate-200 rounded-xl" />
        </div>
      </div>

      {/* Row 1: 4 KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white p-5 rounded-2xl border border-slate-200/80 space-y-4 h-36"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-28 bg-slate-200 rounded" />
              <div className="size-10 rounded-xl bg-slate-100" />
            </div>
            <div className="space-y-2">
              <div className="h-7 w-40 bg-slate-200 rounded-md" />
              <div className="h-3.5 w-32 bg-slate-100 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: 2/3 & 1/3 Charts Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200/80 h-[380px] flex flex-col justify-between">
          <div className="space-y-2">
            <div className="h-5 w-64 bg-slate-200 rounded" />
            <div className="h-3.5 w-48 bg-slate-100 rounded" />
          </div>
          <div className="h-[280px] bg-slate-100/80 rounded-xl" />
        </div>
        <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200/80 h-[380px] flex flex-col justify-between">
          <div className="space-y-2">
            <div className="h-5 w-52 bg-slate-200 rounded" />
            <div className="h-3.5 w-40 bg-slate-100 rounded" />
          </div>
          <div className="size-44 mx-auto rounded-full border-[22px] border-slate-100" />
          <div className="space-y-2">
            <div className="h-3 w-full bg-slate-100 rounded" />
            <div className="h-3 w-5/6 bg-slate-100 rounded" />
          </div>
        </div>
      </div>

      {/* Row 3: 1/2 & 1/2 Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 h-[420px] flex flex-col justify-between">
          <div className="space-y-2">
            <div className="h-5 w-56 bg-slate-200 rounded" />
            <div className="h-3.5 w-44 bg-slate-100 rounded" />
          </div>
          <div className="h-[320px] bg-slate-100/80 rounded-xl" />
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 h-[420px] flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-48 bg-slate-200 rounded" />
            <div className="h-8 w-44 bg-slate-100 rounded-xl" />
          </div>
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 bg-slate-100/80 rounded-xl" />
            ))}
          </div>
        </div>
      </div>

      {/* Row 4: Conversion Funnel Skeleton */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-4">
        <div className="h-5 w-72 bg-slate-200 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-slate-100/80 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

