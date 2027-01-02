/**
 * Theme-aware loading skeletons matching real page geometry to prevent layout shift.
 */

export const SkeletonBlock = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`rounded-lg bg-slate-200/80 dark:bg-slate-700/60 glass:bg-white/[0.08] motion-safe:animate-pulse ${className}`}
  />
);

export const DashboardSkeleton = () => (
  <div role="status" aria-label="Loading dashboard" className="space-y-6">
    {/* Header row */}
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-2">
        <SkeletonBlock className="h-8 w-44" />
        <SkeletonBlock className="h-4 w-36" />
      </div>
      <div className="flex items-center gap-3">
        <SkeletonBlock className="h-9 w-52" />
        <SkeletonBlock className="h-9 w-32" />
      </div>
    </div>

    {/* Quick Entry bar */}
    <div className="glass-surface p-4 flex items-center gap-3">
      <SkeletonBlock className="h-9 flex-1" />
      <SkeletonBlock className="h-9 w-28" />
    </div>

    {/* Primary Bento overview: 5:7 */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col gap-6">
        <div className="glass-surface p-6 space-y-4">
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="h-9 w-48" />
          <div className="grid grid-cols-3 gap-3 pt-2">
            <SkeletonBlock className="h-14" />
            <SkeletonBlock className="h-14" />
            <SkeletonBlock className="h-14" />
          </div>
        </div>
        <div className="glass-surface p-6 flex items-end justify-between">
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-36" />
            <SkeletonBlock className="h-9 w-40" />
          </div>
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-20" />
            <SkeletonBlock className="h-5 w-24" />
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 xl:col-span-7 glass-surface p-6 space-y-4">
        <div className="flex items-center justify-between">
          <SkeletonBlock className="h-5 w-44" />
          <SkeletonBlock className="h-5 w-24" />
        </div>
        <SkeletonBlock className="h-64 w-full" />
      </div>
    </div>

    {/* Safe-to-Spend & Charts row */}
    <div className="glass-surface p-6 space-y-4">
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-6 w-48" />
        <SkeletonBlock className="h-8 w-36" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <SkeletonBlock key={idx} className="h-16" />
        ))}
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 glass-surface p-6">
        <SkeletonBlock className="h-56 w-full" />
      </div>
      <div className="lg:col-span-7 glass-surface p-6">
        <SkeletonBlock className="h-56 w-full" />
      </div>
    </div>
  </div>
);

export const LedgerTableSkeleton = ({ rows = 8 }) => (
  <div role="status" aria-label="Loading transactions" className="space-y-6">
    {/* Header */}
    <div className="flex flex-wrap items-center justify-between gap-4">
      <SkeletonBlock className="h-8 w-52" />
      <SkeletonBlock className="h-9 w-36" />
    </div>

    {/* Quick entry */}
    <div className="glass-surface p-4 flex items-center gap-3">
      <SkeletonBlock className="h-9 flex-1" />
      <SkeletonBlock className="h-9 w-28" />
    </div>

    {/* Tabs + Filter box */}
    <SkeletonBlock className="h-10 w-64 rounded-xl" />
    <div className="glass-surface p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <SkeletonBlock className="h-9 sm:col-span-2" />
        <SkeletonBlock className="h-9" />
        <SkeletonBlock className="h-9" />
      </div>
    </div>

    {/* Summary strip */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="glass-surface col-span-2 p-4 flex justify-between">
        <SkeletonBlock className="h-4 w-28" />
        <SkeletonBlock className="h-6 w-32" />
      </div>
      <div className="glass-surface p-4 space-y-2">
        <SkeletonBlock className="h-3 w-16" />
        <SkeletonBlock className="h-6 w-12" />
      </div>
      <div className="glass-surface p-4 space-y-2">
        <SkeletonBlock className="h-3 w-16" />
        <SkeletonBlock className="h-6 w-24" />
      </div>
    </div>

    {/* Table rows */}
    <div className="glass-surface-dense overflow-hidden">
      <div className="glass-table-head px-4 py-3 flex justify-between gap-4">
        <SkeletonBlock className="h-4 w-16" />
        <SkeletonBlock className="h-4 w-24" />
        <SkeletonBlock className="h-4 w-28" />
        <SkeletonBlock className="h-4 w-20" />
      </div>
      <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 glass:divide-white/10">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="px-4 py-3.5 flex items-center justify-between gap-4">
            <SkeletonBlock className="h-4 w-20" />
            <SkeletonBlock className="h-5 w-16 rounded-md" />
            <SkeletonBlock className="h-4 w-28" />
            <SkeletonBlock className="h-4 flex-1 max-w-[180px]" />
            <SkeletonBlock className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const CardGridSkeleton = ({ cards = 6, titleWidth = 'w-44' }) => (
  <div role="status" aria-label="Loading content" className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-2">
        <SkeletonBlock className={`h-8 ${titleWidth}`} />
        <SkeletonBlock className="h-4 w-64" />
      </div>
      <SkeletonBlock className="h-9 w-32" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: cards }).map((_, idx) => (
        <div key={idx} className="glass-surface p-6 space-y-3">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-5 w-36" />
            <SkeletonBlock className="h-5 w-12 rounded-md" />
          </div>
          <SkeletonBlock className="h-7 w-28" />
          <SkeletonBlock className="h-2 w-full rounded-full" />
          <SkeletonBlock className="h-4 w-44" />
        </div>
      ))}
    </div>
  </div>
);

export const LoanDetailSkeleton = () => (
  <div role="status" aria-label="Loading loan details" className="space-y-6">
    <SkeletonBlock className="h-4 w-36" />
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <SkeletonBlock className="h-8 w-56" />
        <SkeletonBlock className="h-4 w-40" />
      </div>
      <div className="flex gap-2">
        <SkeletonBlock className="h-9 w-36" />
        <SkeletonBlock className="h-9 w-9" />
      </div>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div key={idx} className="glass-surface p-5 space-y-2">
          <SkeletonBlock className="h-3 w-28" />
          <SkeletonBlock className="h-7 w-32" />
          <SkeletonBlock className="h-3 w-24" />
        </div>
      ))}
    </div>
    <div className="glass-surface p-6 space-y-4">
      <SkeletonBlock className="h-3 w-full rounded-full" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <SkeletonBlock key={idx} className="h-10" />
        ))}
      </div>
    </div>
  </div>
);
