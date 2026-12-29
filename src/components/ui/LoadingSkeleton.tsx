import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton rounded-lg', className)} />;
}

export function AnimeCardSkeleton() {
  return (
    <div className="w-full" aria-hidden="true">
      <Skeleton className="aspect-[177/245] w-full rounded-lg" />
      <Skeleton className="mt-2.5 h-3.5 w-11/12" />
      <Skeleton className="mt-2 h-4 w-8/12" />
    </div>
  );
}

const CATALOG_SKELETON_GRID =
  'grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 xl:gap-x-8 xl:gap-y-9';
const HOME_SKELETON_GRID = 'grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-5 xl:gap-x-8 xl:gap-y-9';

export function AnimeGridSkeleton({
  count = 12,
  className,
  variant = 'catalog',
}: {
  count?: number;
  className?: string;
  variant?: 'catalog' | 'home';
}) {
  return (
    <div
      role="status"
      aria-label="Loading anime"
      className={cn(variant === 'home' ? HOME_SKELETON_GRID : CATALOG_SKELETON_GRID, className)}
    >
      {Array.from({ length: count }, (_, i) => (
        <AnimeCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function AnimeRowSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading anime list" className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex gap-4 rounded-lg border border-white/10 bg-ink-900 p-3">
          <Skeleton className="aspect-[2/3] w-24 shrink-0 rounded-md sm:w-28" />
          <div className="flex flex-1 flex-col justify-center gap-2.5">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="hidden h-3 w-11/12 sm:block" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CarouselSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading collection" className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:gap-x-8">
      {Array.from({ length: count }, (_, i) => (
        <AnimeCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading featured titles"
      className="relative h-[420px] overflow-hidden rounded-lg bg-ink-900 sm:h-[480px]"
    >
      <div className="skeleton absolute inset-0 rounded-none opacity-60" />
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-5 sm:p-6">
        <div className="flex gap-1.5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-7 w-20 rounded-full" />
          ))}
        </div>
        <Skeleton className="h-10 w-2/3 max-w-md" />
        <Skeleton className="h-3.5 w-full max-w-xl" />
        <Skeleton className="h-3.5 w-4/5 max-w-lg" />
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div role="status" aria-label="Loading anime details" className="w-full">
      <Skeleton className="h-[160px] w-full rounded-lg sm:h-[220px]" />
      <div className="mt-0 grid gap-6 px-2 sm:px-6 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
        <div className="flex flex-col gap-3">
          <Skeleton className="-mt-20 aspect-[220/320] w-40 rounded-lg lg:w-[220px]" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
        <div className="flex flex-col gap-4 pt-5 lg:pt-20">
          <Skeleton className="h-8 w-3/5" />
          <div className="flex gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-7 w-16 rounded-full" />
            ))}
          </div>
          <Skeleton className="h-[44px] w-full rounded-lg" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="mt-2 aspect-video w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function EpisodeListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading episodes" className="flex flex-col gap-2 p-1">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex gap-3 rounded-lg bg-ink-800/60 p-2">
          <Skeleton className="aspect-video w-[92px] shrink-0 rounded-md" />
          <div className="flex flex-1 flex-col gap-2 py-1">
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FilterGridSkeleton() {
  return (
    <div role="status" aria-label="Loading filters" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-[1.15fr_1fr_1fr_1fr_.9fr_1.1fr_auto_auto]">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i}>
          <Skeleton className="mb-2 h-3.5 w-16" />
          <Skeleton className="h-[42px] rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export function ScheduleSkeleton() {
  return (
    <div role="status" aria-label="Loading schedule" className="flex flex-col gap-5">
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-[132px] rounded-lg" />
        ))}
      </div>
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-32 rounded-lg" />
        <Skeleton className="h-9 w-44 rounded-lg" />
      </div>
      <Skeleton className="h-[70px] w-full rounded-lg" />
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[88px] rounded-lg" />
        ))}
      </div>
    </div>
  );
}

/** Full-area loader used as the Suspense fallback for lazily-loaded routes. */
export function PageLoader({ label = 'Lighting the lanterns…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
      <LoaderCircle aria-hidden="true" className="h-8 w-8 animate-spin text-iris-400" />
      <p className="text-sm font-medium text-mist-400">{label}</p>
    </div>
  );
}
