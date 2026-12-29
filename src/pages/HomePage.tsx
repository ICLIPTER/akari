import { useHomeData } from '@/hooks/useCatalog';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { HeroCarousel } from '@/components/home/HeroCarousel';
import { GenreRail } from '@/components/home/GenreRail';
import { ContinueWatching } from '@/components/home/ContinueWatching';
import { CatalogTabs } from '@/components/home/CatalogTabs';
import { AnimeCarousel } from '@/components/anime/AnimeCarousel';
import { HeroSkeleton, AnimeGridSkeleton, Skeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { SourceNote } from '@/components/ui/SourceNote';

/** 1440px shell with 10px gutters and tight Miruro-style vertical rhythm. */
export default function HomePage() {
  useDocumentTitle();
  const { data, isPending, isError, refetch, isFetching } = useHomeData();

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-2.5 pt-3 pb-4 sm:gap-6">
      {isPending && (
        <>
          <HeroSkeleton />
          <div className="flex flex-wrap gap-2 py-1">
            {Array.from({ length: 10 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-28 rounded-lg" />
            ))}
          </div>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_384px]">
            <div>
              <Skeleton className="mb-5 h-24 w-full rounded-lg" />
              <Skeleton className="mb-5 h-[42px] w-72 rounded-lg" />
              <AnimeGridSkeleton count={10} variant="home" />
            </div>
            <Skeleton className="hidden h-[480px] w-full rounded-lg xl:block" />
          </div>
        </>
      )}

      {isError && !data && (
        <ErrorMessage
          title="The catalogue could not be loaded"
          message="Something interrupted loading the featured titles. Your list and history are untouched — give it another try."
          onRetry={() => void refetch()}
          className="mt-8"
        />
      )}

      {data && (
        <>
          <SourceNote source={data.source} className="animate-fade-in" />

          <HeroCarousel items={data.featured} className="animate-fade-up" />

          <GenreRail />

          <ContinueWatching />

          <CatalogTabs data={data} />

          {data.trending.length > 0 && (
            <AnimeCarousel
              title="Trending This Week"
              items={data.trending}
              viewAllTo="/trending"
              viewAllLabel="View all"
            />
          )}

          {data.movies.length > 0 && (
            <AnimeCarousel
              title="Top Movies"
              items={data.movies}
              viewAllTo="/search?format=MOVIE&sort=score"
              viewAllLabel="View all"
            />
          )}

          {/* Refreshing is non-blocking; this region is only for screen readers during background updates. */}
          <div aria-live="polite" className="sr-only">
            {isFetching ? 'Refreshing the home page' : ''}
          </div>
        </>
      )}

      {isError && data && (
        <ErrorMessage
          compact
          title="Could not refresh the home page"
          message="Showing the last loaded titles while AniList is unreachable."
          onRetry={() => void refetch()}
        />
      )}
    </div>
  );
}
