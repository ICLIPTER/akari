import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookmarkX,
  Dices,
  Play,
  Search,
  SearchX,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimeRowCard } from '@/components/anime/AnimeRowCard';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { buttonClasses } from '@/components/ui/Button';
import { useLibraryStore, type HistoryEntry, type WatchlistEntry } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAnimeByIds } from '@/hooks/useCatalog';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { resolveMany } from '@/lib/api';
import { audioLabel, formatMinutesLeft, formatScore, progressPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

type SortKey = 'added' | 'title' | 'score' | 'newest' | 'popularity';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'added', label: 'Recently added' },
  { value: 'title', label: 'Title A – Z' },
  { value: 'score', label: 'Highest rated' },
  { value: 'newest', label: 'Newest release' },
  { value: 'popularity', label: 'Most popular' },
];

function sortAnimeList(items: Anime[], sort: SortKey): Anime[] {
  const sorted = [...items];
  switch (sort) {
    case 'title':
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case 'score':
      return sorted.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    case 'newest':
      return sorted.sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''));
    case 'popularity':
      return sorted.sort((a, b) => b.popularity - a.popularity);
    case 'added':
    default:
      return sorted;
  }
}

export default function MyListPage() {
  useDocumentTitle('My List');
  const navigate = useNavigate();
  const watchlist = useLibraryStore((state) => state.watchlist);
  const history = useLibraryStore((state) => state.history);
  const removeFromWatchlist = useLibraryStore((state) => state.removeFromWatchlist);
  const preferredAudio = useLibraryStore((state) => state.preferences.preferredAudio);

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('added');

  const watchlistIds = useMemo(() => watchlist.map((entry) => entry.animeId), [watchlist]);
  const { data: hydrated } = useAnimeByIds(watchlistIds);

  const entries = useMemo(() => {
    const order = new Map<number, number>();
    watchlist.forEach((entry, index) => order.set(entry.animeId, index));
    const items = hydrated?.items ?? resolveMany(watchlistIds);
    return items
      .map((anime) => ({ anime, addedAt: watchlist.find((entry) => entry.animeId === anime.id)?.addedAt ?? 0 }))
      .sort((a, b) => (order.get(a.anime.id) ?? 0) - (order.get(b.anime.id) ?? 0));
  }, [watchlist, watchlistIds, hydrated]);

  // Saved ids that aren't in the snapshot or live registry yet are fetched from AniList; avoid
  // flashing the empty state while that first hydration request is in flight.
  const hydrating = watchlist.length > 0 && !hydrated && entries.length === 0;
  const missingCount = hydrated && hydrated.resolvedAll ? hydrated.missing.length : 0;

  const latestByAnime = useMemo(() => {
    const map = new Map<number, HistoryEntry>();
    for (const entry of history) {
      const existing = map.get(entry.animeId);
      if (!existing || entry.updatedAt > existing.updatedAt) map.set(entry.animeId, entry);
    }
    return map;
  }, [history]);

  const filteredSorted = useMemo(() => {
    const raw = query.trim().toLowerCase();
    const filtered = raw
      ? entries.filter(({ anime }) =>
          [anime.title, anime.romajiTitle ?? '', anime.nativeTitle ?? '', ...anime.genres].some((text) =>
            text.toLowerCase().includes(raw),
          ),
        )
      : entries;
    return sortAnimeList(
      filtered.map((entry) => entry.anime),
      sort,
    );
  }, [entries, query, sort]);

  const dubCount = entries.filter(({ anime }) => anime.audio.includes('dub')).length;
  const startedCount = entries.filter(({ anime }) => latestByAnime.has(anime.id)).length;

  const handleRemove = (anime: Anime) => {
    removeFromWatchlist(anime.id);
    toast(`Removed “${anime.title}” from My List`, 'info');
  };

  const handleSurprise = () => {
    const pool = filteredSorted.length > 0 ? filteredSorted : entries.map((entry) => entry.anime);
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    navigate(`/anime/${pick.id}/${pick.slug}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-2.5 pt-3 pb-6">
      {/* Header */}
      <section className="flex flex-col gap-5 rounded-lg border border-white/10 bg-ink-900 px-5 py-6 sm:flex-row sm:items-end sm:justify-between sm:px-7">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-iris-300 uppercase">
            <Bookmark aria-hidden="true" className="h-3.5 w-3.5" />
            Saved on this device
          </p>
          <h1 className="mt-2 text-[28px] leading-tight font-bold tracking-tight text-mist-50 sm:text-[32px]">
            My <span className="text-gradient">List</span>
          </h1>
          <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-mist-400">
            Everything you have bookmarked, ready when you are. Your list lives in this browser’s local storage, so it stays
            private and works offline.
          </p>
          {entries.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="iris">{entries.length} {entries.length === 1 ? 'title' : 'titles'}</Badge>
              <Badge tone="amber">{dubCount} with dub</Badge>
              <Badge tone="mint">{startedCount} started</Badge>
              {missingCount > 0 && (
                <Badge tone="neutral">
                  {missingCount} {missingCount === 1 ? 'title' : 'titles'} unavailable
                </Badge>
              )}
            </div>
          )}
        </div>

        {entries.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSurprise}
              className={buttonClasses({ variant: 'primary', size: 'md', className: 'h-10' })}
            >
              <Dices aria-hidden="true" className="h-4 w-4" />
              Pick for me
            </button>
            <Link to="/search" className={buttonClasses({ variant: 'secondary', size: 'md', className: 'h-10' })}>
              <Sparkles aria-hidden="true" className="h-4 w-4" />
              Find more titles
            </Link>
          </div>
        )}
      </section>

      {hydrating ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading saved titles">
          {Array.from({ length: Math.min(watchlist.length, 3) }, (_, index) => (
            <Skeleton key={index} className="h-[168px] w-full rounded-lg" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Your list is waiting for its first title"
          description="Tap the bookmark on any poster or detail page to save it here. Your picks are stored locally in this browser — no account needed."
          action={
            <>
              <Link to="/search" className={buttonClasses({ variant: 'primary', size: 'md' })}>
                <Search aria-hidden="true" className="h-4 w-4" />
                Browse the catalogue
              </Link>
              <Link to="/trending" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
                Explore trending
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </>
          }
        />
      ) : (
        <>
          {/* Controls */}
          <div className="flex flex-col gap-3 rounded-lg border border-white/10 bg-ink-900 p-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-mist-500" />
              <input
                type="text"
                inputMode="search"
                aria-label="Filter My List"
                placeholder="Filter your list by title or genre…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-[42px] w-full rounded-lg border border-white/10 bg-ink-800 pr-9 pl-10 text-[13px] font-medium text-mist-100 transition-colors placeholder:text-mist-500 hover:border-white/15 focus:border-iris-400/70 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear list filter"
                  className="absolute top-1/2 right-3 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-mist-400 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X aria-hidden="true" className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-48">
                <Select
                  label="Sort by"
                  hideLabel
                  value={sort}
                  onChange={(value) => setSort(value as SortKey)}
                  options={SORT_OPTIONS}
                />
              </div>
              <span className="inline-flex h-[42px] items-center text-xs font-medium text-mist-400" aria-live="polite">
                {filteredSorted.length} of {entries.length} shown
              </span>
            </div>
          </div>

          {/* List */}
          {filteredSorted.length === 0 ? (
            <EmptyState
              compact
              icon={SearchX}
              title={`No titles in your list match “${query.trim()}”`}
              description="Try a shorter phrase, or clear the filter to see everything you’ve saved."
              action={
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                >
                  Clear filter
                </button>
              }
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {filteredSorted.map((anime, index) => {
                const latest = latestByAnime.get(anime.id);
                const audio = anime.audio.includes(preferredAudio) ? preferredAudio : (anime.audio[0] ?? 'sub');
                const pct = latest ? progressPercent(latest.progress, latest.duration) : 0;
                const resumeHref = latest
                  ? `/watch/${anime.id}/${anime.slug}?ep=${latest.episodeNumber}&audio=${latest.audio}`
                  : `/watch/${anime.id}/${anime.slug}?audio=${audio}`;
                const addedEntry: WatchlistEntry | undefined = watchlist.find((entry) => entry.animeId === anime.id);

                return (
                  <li key={anime.id}>
                    <AnimeRowCard
                      anime={anime}
                      eager={index < 2}
                      footer={
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            {latest ? (
                              <>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-mist-300">
                                  <span className="font-bold text-mist-100">
                                    {latest.completed ? 'Finished' : 'In progress'} · Episode {latest.episodeNumber}
                                  </span>
                                  <span aria-hidden="true" className="text-mist-500">•</span>
                                  <span className="tracking-[0.12em] uppercase">{latest.audio}</span>
                                  <span aria-hidden="true" className="text-mist-500">•</span>
                                  <span>
                                    {latest.completed
                                      ? 'Watched to the end'
                                      : latest.duration > 0
                                        ? `${pct}% · ${formatMinutesLeft(latest.progress, latest.duration)}`
                                        : 'Just started'}
                                  </span>
                                </div>
                                <div
                                  role="progressbar"
                                  aria-label={`Watch progress for ${anime.title}`}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-valuenow={pct}
                                  className="mt-2 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-white/10"
                                >
                                  <div
                                    className="h-full rounded-full bg-iris-400"
                                    style={{ width: `${Math.max(pct, latest.progress > 0 ? 3 : 0)}%` }}
                                  />
                                </div>
                              </>
                            ) : (
                              <p className="text-[11px] font-medium text-mist-400">
                                Not started yet · {audioLabel(anime.audio)} · {formatScore(anime.score)} score
                                {addedEntry ? ` · saved ${new Date(addedEntry.addedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <Link
                              to={resumeHref}
                              className={buttonClasses({
                                variant: latest && !latest.completed ? 'primary' : 'secondary',
                                size: 'sm',
                                className: cn('h-8'),
                              })}
                            >
                              <Play aria-hidden="true" className="h-3 w-3 fill-current" />
                              {latest ? (latest.completed ? `Replay EP ${latest.episodeNumber}` : `Resume EP ${latest.episodeNumber}`) : 'Start watching'}
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleRemove(anime)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-ink-800 px-3 text-xs font-medium text-mist-300 transition-colors hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-200"
                            >
                              <BookmarkX aria-hidden="true" className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          </div>
                        </div>
                      }
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
