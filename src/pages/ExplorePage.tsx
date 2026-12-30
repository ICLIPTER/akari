import { useMemo, useState } from 'react';
import { CalendarSearch } from 'lucide-react';
import { AnimeCarousel } from '@/components/anime/AnimeCarousel';
import { AnimeWideCard } from '@/components/anime/AnimeWideCard';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { SourceNote } from '@/components/ui/SourceNote';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useHomeData, useSeasonalAnime } from '@/hooks/useCatalog';
import { getCurrentSeason, getSnapshotSeasonal, getYearOptions } from '@/lib/api';
import { seasonLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { AnimeSeason } from '@/types/anime';

const SEASONS: AnimeSeason[] = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];

const YEAR_OPTIONS = getYearOptions().map((year) => ({ value: String(year), label: String(year) }));

const { season: LIVE_SEASON, year: LIVE_YEAR } = getCurrentSeason();

/** Seasonal trending page mirroring Miruro's Winter / Spring / Summer / Fall layout. */
export default function ExplorePage() {
  useDocumentTitle('Trending');
  const [season, setSeason] = useState<AnimeSeason>(LIVE_SEASON);
  const [year, setYear] = useState<string>(String(LIVE_YEAR));
  const selectedYear = Number(year);

  const { data, isPending, isError, refetch, isFetching } = useSeasonalAnime(season, selectedYear);
  const { data: home } = useHomeData();

  const popular = useMemo(() => home?.popular.slice(0, 14) ?? [], [home]);
  const topRated = useMemo(() => home?.topRated.slice(0, 14) ?? [], [home]);
  const airing = useMemo(() => home?.topAiring.slice(0, 14) ?? [], [home]);

  const items = data?.items ?? [];
  const period = `${seasonLabel(season)} ${year}`;

  // Seasonal AniList queries can be slow on a cold cache, so when the bundled snapshot already has
  // a meaningful slice of the selected season it is shown straight away as a labelled placeholder
  // and swapped for live data the moment it arrives.
  const snapshotPreview = useMemo(
    () => (isPending ? getSnapshotSeasonal(season, selectedYear) : []),
    [isPending, season, selectedYear],
  );
  const showPreview = isPending && snapshotPreview.length >= 6;
  const shown = data ? items : showPreview ? snapshotPreview : [];

  let countLine = `Loading ${period}…`;
  if (data) {
    if (data.source === 'snapshot') {
      countLine = `${items.length} ${items.length === 1 ? 'title' : 'titles'} in ${period} · offline snapshot`;
    } else if (!data.capped && data.total > items.length) {
      countLine = `Top ${items.length} of ${data.total} titles in ${period} · sorted by momentum`;
    } else {
      countLine = `Top ${items.length} ${period} ${items.length === 1 ? 'title' : 'titles'} · sorted by momentum`;
    }
  } else if (showPreview) {
    countLine = `${snapshotPreview.length} titles in ${period} · offline snapshot · loading live data…`;
  }

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-2.5 pt-3 pb-6">
      <section aria-labelledby="seasonal-trending-heading" className="flex flex-col items-center">
        <h1 id="seasonal-trending-heading" className="sr-only">
          Trending anime by season
        </h1>

        <div
          className="flex flex-wrap items-center justify-center gap-x-2 text-center text-[32px] leading-tight font-bold tracking-[-0.03em] sm:gap-x-3 sm:text-[42px] xl:text-[48px]"
          role="group"
          aria-label="Choose a season"
        >
          {SEASONS.map((option, index) => {
            const active = option === season;
            return (
              <span key={option} className="inline-flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setSeason(option)}
                  aria-pressed={active}
                  className={cn(
                    'rounded-md transition-colors',
                    active ? 'text-mist-50' : 'text-mist-500 hover:text-mist-200',
                  )}
                >
                  {seasonLabel(option)}
                </button>
                {index < SEASONS.length - 1 && (
                  <span aria-hidden="true" className="text-mist-500 select-none">
                    /
                  </span>
                )}
              </span>
            );
          })}
        </div>

        <Select
          label="Season year"
          hideLabel
          value={year}
          onChange={setYear}
          options={YEAR_OPTIONS}
          className="mt-5 w-[152px]"
        />

        <p aria-live="polite" className="mt-3 text-center text-[12.5px] font-medium text-mist-500">
          {countLine}
          {isFetching && !isPending ? ' · updating' : ''}
        </p>

        {showPreview ? (
          <SourceNote source="snapshot" className="mt-4 max-w-2xl">
            Loading live AniList data — showing the bundled offline snapshot for this season in the meantime.
          </SourceNote>
        ) : (
          <SourceNote source={data?.source} className="mt-4 max-w-2xl">
            Live AniList is unavailable right now, so this season is showing the bundled offline snapshot (which only
            indexes a few seasons).
          </SourceNote>
        )}
      </section>

      {isPending && !showPreview && (
        <section aria-label="Loading seasonal titles" aria-busy="true" className="grid gap-5 xl:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-[168px] rounded-lg" />
          ))}
        </section>
      )}

      {isError && !data && (
        <ErrorMessage
          title="The seasonal line-up could not be loaded"
          message="AniList did not answer and the offline snapshot could not be queried. Please try again."
          onRetry={() => void refetch()}
        />
      )}

      {shown.length > 0 && (
        <section
          aria-label={`Trending in ${period}`}
          aria-busy={isFetching || isPending}
          className={cn(
            'grid gap-5 transition-opacity duration-200 xl:grid-cols-2',
            (isFetching || showPreview) && 'opacity-70',
          )}
        >
          {shown.map((anime, index) => (
            <AnimeWideCard key={anime.id} anime={anime} rank={index + 1} />
          ))}
        </section>
      )}

      {data && items.length === 0 && (
        <EmptyState
          icon={CalendarSearch}
          title={`No ${period} titles were found`}
          description={
            data.source === 'snapshot'
              ? 'The offline snapshot only indexes a handful of seasons. Reconnect to AniList to browse every season, or jump into popular titles below.'
              : 'AniList has no titles indexed for this season yet. Try a neighbouring season or year, or jump into popular titles below.'
          }
        />
      )}

      <section aria-label="More discovery shelves" className="mt-2 flex flex-col gap-9 border-t border-white/[0.07] pt-8">
        {popular.length > 0 && (
          <AnimeCarousel title="Popular Right Now" items={popular} viewAllTo="/search?sort=popularity" viewAllLabel="View all" />
        )}
        {topRated.length > 0 && (
          <AnimeCarousel title="Top Rated" items={topRated} viewAllTo="/search?sort=score" viewAllLabel="View all" />
        )}
        {airing.length > 0 && (
          <AnimeCarousel title="Airing Now" items={airing} viewAllTo="/search?status=RELEASING&sort=trending" viewAllLabel="View all" />
        )}
      </section>
    </div>
  );
}
