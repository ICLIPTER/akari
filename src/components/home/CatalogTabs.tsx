import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Tabs, type TabOption } from '@/components/ui/Tabs';
import { AnimeGrid } from '@/components/anime/AnimeGrid';
import { LogoMark } from '@/components/ui/Logo';
import { TopAiring } from './TopAiring';
import type { HomeData } from '@/lib/api';
import type { Anime, AudioTrack } from '@/types/anime';

type CatalogTab = 'newest' | 'popular' | 'topRated';
type AudioFilter = 'all' | AudioTrack;

const TAB_OPTIONS: TabOption<CatalogTab>[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Popular' },
  { value: 'topRated', label: 'Top Rated' },
];

const AUDIO_OPTIONS: TabOption<AudioFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'sub', label: 'Sub' },
  { value: 'dub', label: 'Dub' },
];

const SORT_KEY: Record<CatalogTab, string> = {
  newest: 'newest',
  popular: 'popularity',
  topRated: 'score',
};

/** Miruro's home grid fits five 177px posters per row inside the 1013px main column. */
const HOME_PAGE_SIZE = 10;

interface CatalogTabsProps {
  data: HomeData;
}

/** Home discovery area: flat promo card, ranked tabs with audio filter + pager, poster grid and Top Airing sidebar. */
export function CatalogTabs({ data }: CatalogTabsProps) {
  const [tab, setTab] = useState<CatalogTab>('newest');
  const [audio, setAudio] = useState<AudioFilter>('all');
  const [page, setPage] = useState(1);

  const baseList: Record<CatalogTab, Anime[]> = useMemo(
    () => ({
      newest: data.newest,
      popular: data.popular,
      topRated: data.topRated,
    }),
    [data.newest, data.popular, data.topRated],
  );

  const filtered = useMemo(() => {
    const list = baseList[tab];
    return audio === 'all' ? list : list.filter((anime) => anime.audio.includes(audio));
  }, [audio, baseList, tab]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / HOME_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * HOME_PAGE_SIZE, safePage * HOME_PAGE_SIZE);
  const viewAllQuery = `sort=${SORT_KEY[tab]}${audio !== 'all' ? `&audio=${audio}` : ''}`;

  useEffect(() => {
    setPage(1);
  }, [tab, audio]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  return (
    <section aria-labelledby="catalog-heading" className="min-w-0">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_384px] xl:items-start">
        <div className="min-w-0">
          {/* Flat promo banner in the "Love the Site?" slot */}
          <div className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-ink-900 p-4 sm:p-5">
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-[62px] w-[62px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-ink-800">
                <LogoMark className="h-12 w-12" />
              </span>
              <div className="min-w-0">
                <h2 id="catalog-heading" className="text-[17px] leading-tight font-bold text-mist-50 sm:text-[18px]">
                  Your library, local-first
                </h2>
                <p className="mt-1 text-[12.5px] leading-snug text-mist-300 sm:text-[13.5px]">
                  Save titles, track episodes and pick up where you left off — all on this device, no account needed.
                </p>
              </div>
            </div>
            <Link
              to="/my-list"
              aria-label="Open My List"
              title="Open My List"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ember-400/30 bg-ember-400/10 text-ember-300 transition-colors hover:border-ember-400/60 hover:bg-ember-400 hover:text-ink-950"
            >
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>

          {/* Tab strip + audio segment + compact pager */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              ariaLabel="Choose a catalogue ranking"
              options={TAB_OPTIONS}
              value={tab}
              onChange={setTab}
              size="md"
              className="border-white/10 bg-ink-900"
              idPrefix="home-catalog"
            />

            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                ariaLabel="Filter by audio"
                options={AUDIO_OPTIONS}
                value={audio}
                onChange={setAudio}
                size="md"
                className="border-white/10 bg-ink-900"
                idPrefix="home-audio"
              />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  aria-label="Previous page"
                  title="Previous Page"
                  className="inline-flex h-[42px] w-9 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-mist-300 transition-colors hover:border-white/15 hover:text-white disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                </button>
                <span
                  aria-live="polite"
                  aria-label={`Page ${safePage} of ${totalPages}`}
                  className="inline-flex h-[42px] min-w-11 items-center justify-center rounded-lg border border-white/10 bg-ink-800 px-2 text-[13px] font-medium text-mist-100 tabular-nums"
                >
                  {safePage}
                  <span className="mx-1 text-mist-500">/</span>
                  {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Next page"
                  title="Next Page"
                  className="inline-flex h-[42px] w-9 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-mist-300 transition-colors hover:border-white/15 hover:text-white disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div id={`home-catalog-panel-${tab}`} role="tabpanel" aria-labelledby={`home-catalog-tab-${tab}`}>
            <AnimeGrid
              items={paged}
              variant="home"
              eagerCount={5}
              empty={
                <div className="rounded-lg border border-dashed border-white/10 bg-ink-900/60 px-6 py-12 text-center">
                  <p className="text-base font-bold text-mist-100">No {audio === 'dub' ? 'dubbed ' : ''}titles in this shelf yet</p>
                  <p className="mt-1.5 text-sm text-mist-400">Try another ranking or switch the audio filter back to All.</p>
                </div>
              }
            />
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12.5px] font-medium text-mist-400">
                Showing <span className="font-semibold text-mist-100">{paged.length}</span> of{' '}
                <span className="font-semibold text-mist-100">{filtered.length}</span> titles
              </p>
              <Link
                to={`/search?${viewAllQuery}`}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-iris-300 transition-colors hover:text-white"
              >
                Browse everything
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        <TopAiring items={data.topAiring} className="xl:sticky xl:top-[76px] xl:self-start" />
      </div>
    </section>
  );
}
