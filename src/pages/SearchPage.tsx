import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, FilterX, RotateCcw, SearchX, X } from 'lucide-react';
import { AnimeGrid } from '@/components/anime/AnimeGrid';
import { GenreFilter } from '@/components/anime/GenreFilter';
import { Select, type SelectOption } from '@/components/ui/Select';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { AnimeGridSkeleton } from '@/components/ui/LoadingSkeleton';
import { SourceNote } from '@/components/ui/SourceNote';
import { buttonClasses } from '@/components/ui/Button';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useSearchAnime } from '@/hooks/useCatalog';
import { getAllGenres, getYearOptions } from '@/lib/api';
import { AUDIO_OPTIONS, FORMAT_OPTIONS, SORT_OPTIONS, STATUS_OPTIONS } from '@/lib/constants';
import {
  browseStateToQuery,
  buildBrowseParams,
  countActiveFilters,
  parseBrowseParams,
  type BrowseState,
} from '@/lib/searchParams';
import type { AnimeFormat, AnimeStatus, AudioTrack, CatalogSort } from '@/types/anime';
import { cn } from '@/lib/utils';

interface FilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

const ALL_GENRES = getAllGenres();
const ALL_YEARS = getYearOptions();

const FORMAT_SELECT_OPTIONS: SelectOption[] = [
  { value: '', label: 'Select Format' },
  ...FORMAT_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
];
const STATUS_SELECT_OPTIONS: SelectOption[] = [
  { value: '', label: 'Select Status' },
  ...STATUS_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
];
const YEAR_SELECT_OPTIONS: SelectOption[] = [
  { value: '', label: 'Select Year' },
  ...ALL_YEARS.map((year) => ({ value: String(year), label: String(year) })),
];
const AUDIO_SELECT_OPTIONS: SelectOption[] = [
  { value: '', label: 'Sub & Dub' },
  ...AUDIO_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
];

const filterButton =
  'inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-ink-800 px-3 text-[13px] font-medium text-mist-100 transition-colors hover:border-white/15 hover:bg-ink-700 focus-visible:border-iris-400/70';

/** Custom multi-select genre popover styled like Miruro's "Select Genres" filter field. */
function GenreMenu({
  selected,
  onToggle,
  onClear,
}: {
  selected: string[];
  onToggle: (genre: string) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls="genre-filter-popover"
        className={cn(filterButton, 'justify-between px-3.5 font-normal', open && 'border-iris-400/60')}
      >
        <span className={cn('truncate', selected.length === 0 && 'text-mist-300')}>
          {selected.length > 0 ? `Genres (${selected.length})` : 'Select Genres'}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn('h-4 w-4 shrink-0 text-mist-400 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div
          id="genre-filter-popover"
          className="animate-scale-in absolute top-full left-0 z-40 mt-1.5 w-[min(380px,calc(100vw-32px))] origin-top-left rounded-lg border border-white/10 bg-ink-900 p-3 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.95)]"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-mist-500 uppercase">Genres · AND logic</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-1 text-[11px] font-semibold text-iris-300 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              Done
            </button>
          </div>
          <GenreFilter genres={ALL_GENRES} selected={selected} onToggle={onToggle} onClear={onClear} initialVisible={0} />
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [expanded, setExpanded] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  const state = useMemo(
    () => parseBrowseParams(searchParams, { genres: ALL_GENRES, years: ALL_YEARS }),
    [searchParams],
  );

  const { data, isPending, isError, isFetching, isPlaceholderData, refetch } = useSearchAnime(browseStateToQuery(state));

  useDocumentTitle(state.q ? `Search: ${state.q}` : 'Browse anime');

  const update = useCallback(
    (patch: Partial<BrowseState>, options: { replace?: boolean } = {}) => {
      const next: BrowseState = { ...state, ...patch };
      if (!('page' in patch)) next.page = 1;
      setSearchParams(buildBrowseParams(next), { replace: options.replace ?? false });
    },
    [state, setSearchParams],
  );

  // If the requested page is beyond the last page, canonicalise the URL once the fresh result arrives.
  useEffect(() => {
    if (data && !isPlaceholderData && data.page !== state.page) {
      setSearchParams(buildBrowseParams({ ...state, page: data.page }), { replace: true });
    }
  }, [data, isPlaceholderData, state, setSearchParams]);

  const activeFilterCount = countActiveFilters(state);
  const hasAnyFilter = activeFilterCount > 0 || state.q !== '';

  const toggleGenre = (genre: string) => {
    update({
      genres: state.genres.includes(genre) ? state.genres.filter((item) => item !== genre) : [...state.genres, genre],
    });
  };

  const clearFilters = () => {
    update({ q: '', genres: [], format: null, status: null, year: null, audio: null });
  };

  const clearEverything = () => {
    update({ q: '', genres: [], format: null, status: null, year: null, audio: null, sort: 'popularity' });
  };

  const handlePageChange = (page: number) => {
    update({ page });
    window.requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const chips: FilterChip[] = [];
  if (state.q) {
    chips.push({ key: 'q', label: `“${state.q}”`, onRemove: () => update({ q: '' }) });
  }
  for (const genre of state.genres) {
    chips.push({
      key: `genre-${genre}`,
      label: genre,
      onRemove: () => update({ genres: state.genres.filter((item) => item !== genre) }),
    });
  }
  if (state.format) {
    chips.push({
      key: 'format',
      label: FORMAT_OPTIONS.find((option) => option.value === state.format)?.label ?? state.format,
      onRemove: () => update({ format: null }),
    });
  }
  if (state.status) {
    chips.push({
      key: 'status',
      label: STATUS_OPTIONS.find((option) => option.value === state.status)?.label ?? state.status,
      onRemove: () => update({ status: null }),
    });
  }
  if (state.year != null) {
    chips.push({ key: 'year', label: String(state.year), onRemove: () => update({ year: null }) });
  }
  if (state.audio) {
    chips.push({
      key: 'audio',
      label: AUDIO_OPTIONS.find((option) => option.value === state.audio)?.label ?? state.audio,
      onRemove: () => update({ audio: null }),
    });
  }

  const total = data?.total ?? 0;
  const totalLabel = data?.capped ? `${total.toLocaleString('en-US')}+` : total;
  const perPage = data?.perPage ?? 24;
  const items = data?.items ?? [];

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-2.5 pt-3 pb-6">
      {/* Filter toolbar */}
      <section aria-label="Search filters" className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-[1.15fr_1fr_1fr_1fr_.9fr_1.1fr_auto_auto] xl:items-end xl:gap-x-5">
          <div className="col-span-2 sm:col-span-1">
            <span className="mb-1.5 block text-[14px] leading-none font-semibold text-mist-50">Genres</span>
            <GenreMenu selected={state.genres} onToggle={toggleGenre} onClear={() => update({ genres: [] })} />
          </div>

          <Select
            label="Tags"
            value={state.audio ?? ''}
            onChange={(value) => update({ audio: (value || null) as AudioTrack | null })}
            options={AUDIO_SELECT_OPTIONS}
          />
          <Select
            label="Format"
            value={state.format ?? ''}
            onChange={(value) => update({ format: (value || null) as AnimeFormat | null })}
            options={FORMAT_SELECT_OPTIONS}
          />
          <Select
            label="Status"
            value={state.status ?? ''}
            onChange={(value) => update({ status: (value || null) as AnimeStatus | null })}
            options={STATUS_SELECT_OPTIONS}
          />
          <Select
            label="Year"
            value={state.year != null ? String(state.year) : ''}
            onChange={(value) => update({ year: value ? Number(value) : null })}
            options={YEAR_SELECT_OPTIONS}
          />
          <Select
            label="Sort By"
            value={state.sort}
            onChange={(value) => update({ sort: value as CatalogSort })}
            options={SORT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
            className="min-w-0"
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-[14px] leading-none font-semibold text-mist-50">Reset</span>
            <button
              type="button"
              onClick={clearEverything}
              disabled={!hasAnyFilter && state.sort === 'popularity'}
              aria-label="Reset all filters and sorting"
              title="Reset filters"
              className={cn(filterButton, 'xl:w-[68px]')}
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[14px] leading-none font-semibold text-mist-50">Expand</span>
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              aria-controls="search-filter-drawer"
              aria-label={expanded ? 'Collapse filters' : 'Expand filters'}
              title={expanded ? 'Collapse filters' : 'Expand filters'}
              className={cn(filterButton, 'xl:w-[68px]', expanded && 'border-iris-400/50 text-iris-200')}
            >
              {expanded ? <ChevronUp aria-hidden="true" className="h-4 w-4" /> : <ChevronDown aria-hidden="true" className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Expandable filter panel with all genre chips */}
        {expanded && (
          <div
            id="search-filter-drawer"
            className="animate-fade-in rounded-lg border border-white/10 bg-ink-900 p-4 sm:p-5"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-bold tracking-[0.06em] text-mist-50 uppercase">All genres</h2>
              <p className="text-[12px] text-mist-500">
                Picking several genres shows titles that belong to all of them.
              </p>
            </div>
            <GenreFilter genres={ALL_GENRES} selected={state.genres} onToggle={toggleGenre} onClear={() => update({ genres: [] })} initialVisible={0} />
            {hasAnyFilter && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3.5">
                <button type="button" onClick={clearFilters} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                  <FilterX aria-hidden="true" className="h-3.5 w-3.5" />
                  Clear filters
                </button>
                <button type="button" onClick={clearEverything} className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
                  Reset search &amp; sort
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Active filter chips */}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={`Remove filter ${chip.label}`}
              className="group inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-ink-800 pr-2 pl-3 text-[12px] font-medium text-mist-100 transition-colors hover:border-iris-400/50 hover:bg-iris-400/10"
            >
              {chip.label}
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white/10 text-mist-300 transition-colors group-hover:bg-iris-400 group-hover:text-ink-950">
                <X aria-hidden="true" className="h-2.5 w-2.5" />
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex h-8 items-center px-2 text-[12px] font-semibold text-iris-300 transition-colors hover:text-white"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Results */}
      <div ref={resultsRef} className="min-w-0 scroll-mt-[76px]">
        <SourceNote source={data?.source} className="mb-4">
          Offline snapshot results — live AniList is unavailable right now, or its title search had no match for this
          wording. These results come from the bundled 59-title catalogue.
        </SourceNote>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p role="status" aria-live="polite" className="text-[13px] text-mist-400">
            {isPending ? (
              'Searching AniList…'
            ) : (
              <>
                <span className="font-semibold text-mist-50">{totalLabel}</span> {total === 1 ? 'title' : 'titles'}
                {state.q && (
                  <>
                    {' '}
                    for <span className="font-medium text-iris-200">“{state.q}”</span>
                  </>
                )}
                {hasAnyFilter && activeFilterCount > 0 && (
                  <span className="text-mist-500">
                    {' '}
                    · {activeFilterCount} {activeFilterCount === 1 ? 'filter' : 'filters'} active
                  </span>
                )}
              </>
            )}
          </p>
          {isFetching && !isPending && (
            <span className="inline-flex items-center gap-2 text-[12px] font-medium text-mist-500">
              <span aria-hidden="true" className="skeleton h-2 w-16 rounded-full" />
              Updating
            </span>
          )}
        </div>

        <div className={cn('transition-opacity duration-200', isFetching && !isPending && 'opacity-60')} aria-busy={isFetching}>
          {isPending && <AnimeGridSkeleton count={14} />}

          {isError && !data && (
            <ErrorMessage
              title="Search failed to load"
              message="We couldn't reach AniList and the offline snapshot could not be queried. Check your connection and try again, or reset your filters."
              onRetry={() => void refetch()}
            />
          )}

          {data && items.length === 0 && (
            <EmptyState
              icon={SearchX}
              title="No titles match those filters"
              description={
                state.q
                  ? `We could not find anything for “${state.q}” with the current filters. Check the spelling, try a broader genre, or clear a filter to widen the search.`
                  : 'Nothing on AniList fits every filter at once. Try removing one filter or widening the year range.'
              }
              action={
                <>
                  {hasAnyFilter && (
                    <button type="button" onClick={clearFilters} className={buttonClasses({ variant: 'primary', size: 'md' })}>
                      <FilterX aria-hidden="true" className="h-4 w-4" />
                      Clear filters
                    </button>
                  )}
                  <Link to="/explore" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
                    Explore trending
                  </Link>
                </>
              }
            />
          )}

          {data && items.length > 0 && (
            <>
              <AnimeGrid items={items} eagerCount={7} />

              {data.totalPages > 1 && (
                <div className="mt-9 flex flex-col items-center gap-3">
                  <Pagination
                    page={data.page}
                    totalPages={data.totalPages}
                    onChange={handlePageChange}
                    ariaLabel="Search results pages"
                  />
                  <p className="text-[11.5px] font-medium text-mist-500">
                    Page {data.page} of {data.totalPages} · {totalLabel} titles · {perPage} per page
                  </p>
                </div>
              )}

              {data.totalPages === 1 && total > 0 && (
                <p className="mt-7 text-center text-[11.5px] font-medium text-mist-500">
                  Showing all {totalLabel} {total === 1 ? 'title' : 'titles'} on one page
                  {hasAnyFilter && (
                    <>
                      {' · '}
                      <button type="button" onClick={clearEverything} className="font-semibold text-iris-300 hover:text-white">
                        Reset search
                      </button>
                    </>
                  )}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
