import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Captions,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Film,
  LayoutGrid,
  List,
  Mic,
  Play,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { useLibraryStore } from '@/store/useLibraryStore';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime, AudioTrack, Episode } from '@/types/anime';

type EpisodeLayout = 'list' | 'grid';

const RANGE_SIZE = 25;

interface EpisodeListProps {
  anime: Anime;
  /** Currently playing episode — highlighted and used as the spoiler boundary. Undefined on detail pages. */
  currentEpisode?: number | null;
  audio: AudioTrack;
  /** Watch base path, e.g. `/watch/21/one-piece-21`. */
  basePath?: string;
  className?: string;
  /** Heading level for the internal title; defaults to h3. */
  headingLevel?: 'h2' | 'h3';
  /** Rail mode: compact Miruro-style control row and rows that scroll inside a bounded-height parent. */
  scrollable?: boolean;
}

/** Searchable, spoiler-aware episode browser modelled on Miruro's watch-rail episode rows. */
export function EpisodeList({
  anime,
  currentEpisode = null,
  audio,
  basePath,
  className,
  headingLevel: Heading = 'h3',
  scrollable = false,
}: EpisodeListProps) {
  const [query, setQuery] = useState('');
  const [layout, setLayout] = useState<EpisodeLayout>('list');
  const [rangeStart, setRangeStart] = useState(1);
  const listRef = useRef<HTMLDivElement>(null);

  const hideSpoilers = useLibraryStore((state) => state.preferences.hideSpoilers);
  const setPreference = useLibraryStore((state) => state.setPreference);
  const history = useLibraryStore((state) => state.history);
  const watchBase = basePath ?? `/watch/${anime.id}/${anime.slug}`;
  const episodeCount = anime.episodes.length;

  // Ranges of 25 ("1 - 25", "26 - 50", …) mirroring Miruro's range pill.
  const ranges = useMemo(() => {
    const out: { start: number; end: number; label: string }[] = [];
    for (let start = 1; start <= episodeCount; start += RANGE_SIZE) {
      const end = Math.min(start + RANGE_SIZE - 1, episodeCount);
      out.push({ start, end, label: `${start} - ${end}` });
    }
    return out;
  }, [episodeCount]);

  // Keep the range that contains the episode being watched.
  useEffect(() => {
    if (currentEpisode == null || episodeCount === 0) return;
    const clamped = Math.min(Math.max(1, currentEpisode), episodeCount);
    setRangeStart(Math.floor((clamped - 1) / RANGE_SIZE) * RANGE_SIZE + 1);
  }, [currentEpisode, episodeCount, anime.id]);

  const completedNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const entry of history) {
      if (entry.animeId === anime.id && entry.completed) set.add(entry.episodeNumber);
    }
    return set;
  }, [history, anime.id]);

  const startedNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const entry of history) {
      if (entry.animeId === anime.id && !entry.completed && entry.progress > 0) set.add(entry.episodeNumber);
    }
    return set;
  }, [history, anime.id]);

  const matched = useMemo(() => {
    const raw = query.trim().toLowerCase();
    if (!raw) return anime.episodes;
    const numeric = raw.replace(/^ep(?:isode)?\s*/, '');
    return anime.episodes.filter((episode) => {
      if (String(episode.number) === numeric) return true;
      if (`episode ${episode.number}`.includes(raw) || `ep ${episode.number}`.includes(raw)) return true;
      return episode.title.toLowerCase().includes(raw);
    });
  }, [anime.episodes, query]);

  const hasQuery = query.trim().length > 0;
  const rangeEnd = rangeStart + RANGE_SIZE - 1;
  const displayed = useMemo(
    () => (hasQuery ? matched : matched.filter((episode) => episode.number >= rangeStart && episode.number <= rangeEnd)),
    [matched, hasQuery, rangeStart, rangeEnd],
  );

  // Bring the active episode into view inside the scroll container when the list mounts or the episode changes.
  useEffect(() => {
    if (!scrollable || currentEpisode == null) return;
    const container = listRef.current;
    if (!container) return;
    const active = container.querySelector<HTMLElement>(`[data-episode-number="${currentEpisode}"]`);
    if (active) {
      const target =
        active.getBoundingClientRect().top -
        container.getBoundingClientRect().top +
        container.scrollTop -
        Math.max(0, (container.clientHeight - active.clientHeight) / 2);
      container.scrollTo({ top: Math.max(0, target), behavior: 'auto' });
    }
  }, [currentEpisode, layout, rangeStart, scrollable]);

  const spoilersActive = hideSpoilers && currentEpisode != null;
  const hasDub = anime.audio.includes('dub');
  const totalLabel =
    anime.totalEpisodes > anime.episodes.length
      ? `${anime.episodes.length} of ${anime.totalEpisodes} episodes listed`
      : `${anime.episodes.length} ${anime.episodes.length === 1 ? 'episode' : 'episodes'}`;
  const synopsis = useMemo(() => anime.description.replace(/\s+/g, ' ').trim(), [anime.description]);

  if (anime.episodes.length === 0) {
    return (
      <div className={cn('min-w-0', className)}>
        <EmptyState
          icon={Film}
          compact
          title="Episodes aren't listed yet"
          description={
            anime.status === 'RELEASING'
              ? 'This title is airing, but the metadata provider has not published episode details for it yet. Add it to My List and check back soon.'
              : 'No episodes are listed for this title on AniList yet.'
          }
        />
      </div>
    );
  }

  const episodeLink = (episode: Episode) => `${watchBase}?ep=${episode.number}&audio=${audio}`;

  return (
    <div className={cn('flex min-w-0 flex-col', scrollable && 'overflow-hidden', className)}>
      {/* Controls */}
      <div className={cn('flex flex-col gap-2.5', scrollable ? 'px-0.5 pb-2.5' : 'px-1 pb-4')}>
        {!scrollable && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <Heading className="text-lg font-bold text-mist-50 sm:text-xl">Episodes</Heading>
              <span className="rounded-md border border-white/10 bg-ink-800 px-2 py-1 text-[11px] font-semibold text-mist-300">
                {totalLabel}
              </span>
            </div>
            <div className="flex items-center gap-1.5" aria-label="Available audio tracks">
              <Badge tone="iris" size="sm" className="tracking-[0.12em] uppercase">
                Sub
              </Badge>
              {hasDub ? (
                <Badge tone="amber" size="sm" className="tracking-[0.12em] uppercase">
                  Dub
                </Badge>
              ) : (
                <Badge tone="neutral" size="sm" className="tracking-[0.12em] uppercase text-mist-500">
                  No dub
                </Badge>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {/* Episode range pill */}
          <div className="relative shrink-0">
            <select
              aria-label="Episode range"
              value={rangeStart}
              onChange={(event) => setRangeStart(Number(event.target.value))}
              disabled={ranges.length <= 1}
              className="h-9 cursor-pointer appearance-none rounded-lg border border-white/10 bg-ink-800 pr-7 pl-2.5 text-[12px] font-semibold text-mist-100 tabular-nums transition-colors hover:border-white/15 focus:border-iris-400/70 focus:outline-none disabled:cursor-default"
            >
              {ranges.map((range) => (
                <option key={range.start} value={range.start} className="bg-ink-800 text-mist-100">
                  {range.label}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-mist-400"
            />
          </div>

          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-mist-500"
            />
            <input
              type="text"
              inputMode="search"
              aria-label="Filter episodes by number or title"
              placeholder="Filter episodes..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-9 w-full rounded-lg border border-white/10 bg-ink-800 pr-7 pl-8 text-[12.5px] font-medium text-mist-100 transition-colors placeholder:text-mist-500 hover:border-white/15 focus:border-iris-400/70 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear episode filter"
                className="absolute top-1/2 right-2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-mist-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X aria-hidden="true" className="h-3 w-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setPreference('hideSpoilers', !hideSpoilers)}
            aria-pressed={hideSpoilers}
            aria-label={hideSpoilers ? 'Show titles of future episodes' : 'Blur titles of future episodes'}
            title={hideSpoilers ? 'Spoiler blur on — click to show future episode titles' : 'Blur titles of future episodes'}
            className={cn(
              'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors',
              hideSpoilers
                ? 'border-iris-400/50 bg-iris-400/20 text-iris-200'
                : 'border-white/10 bg-ink-800 text-mist-300 hover:border-white/15 hover:text-white',
            )}
          >
            {hideSpoilers ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setLayout((value) => (value === 'list' ? 'grid' : 'list'))}
            aria-pressed={layout === 'grid'}
            aria-label={layout === 'list' ? 'Switch to grid layout' : 'Switch to list layout'}
            title={layout === 'list' ? 'Switch to grid layout' : 'Switch to list layout'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-mist-300 transition-colors hover:border-white/15 hover:text-white"
          >
            {layout === 'list' ? (
              <LayoutGrid aria-hidden="true" className="h-4 w-4" />
            ) : (
              <List aria-hidden="true" className="h-4 w-4" />
            )}
          </button>
        </div>

        {!scrollable && (anime.episodesAreEstimated || anime.totalEpisodes > anime.episodes.length) && (
          <p className="rounded-lg border border-white/[0.07] bg-ink-800/50 px-3 py-2 text-[11px] leading-relaxed text-mist-400">
            {anime.totalEpisodes > anime.episodes.length
              ? `This long-running title lists its first ${anime.episodes.length} of ${anime.totalEpisodes} episodes. `
              : ''}
            {anime.episodesAreEstimated
              ? 'Titles marked as estimated were generated from the episode count when individual episode metadata was unavailable.'
              : ''}
          </p>
        )}
      </div>

      {/* Results */}
      <div ref={listRef} className={cn('min-h-0', scrollable && 'flex-1 overflow-y-auto pr-1')}>
        {displayed.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/10 bg-ink-800/40 px-4 py-8 text-center">
            <SearchX aria-hidden="true" className="h-5 w-5 text-mist-500" />
            <p className="mt-2 text-sm font-semibold text-mist-100">No episodes match “{query.trim()}”</p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-3 rounded-lg border border-white/10 bg-ink-800 px-3.5 py-1.5 text-xs font-semibold text-mist-100 transition-colors hover:border-iris-400/50 hover:text-white"
            >
              Clear filter
            </button>
          </div>
        ) : layout === 'list' ? (
          <ul className="flex flex-col gap-2">
            {displayed.map((episode) => {
              const isCurrent = currentEpisode === episode.number;
              const isCompleted = completedNumbers.has(episode.number);
              const isStarted = startedNumbers.has(episode.number);
              const spoiler = spoilersActive && episode.number > (currentEpisode ?? 0);

              return (
                <li key={episode.number}>
                  <Link
                    to={episodeLink(episode)}
                    data-episode-number={episode.number}
                    aria-current={isCurrent ? 'true' : undefined}
                    aria-label={`${episode.number === 1 && anime.format === 'MOVIE' ? 'Feature film' : `Episode ${episode.number}`}: ${episode.title}${isCurrent ? ' (now playing)' : ''}`}
                    className={cn(
                      'group flex items-stretch gap-3 rounded-lg p-2.5 transition-colors duration-150',
                      isCurrent ? 'bg-iris-400 text-ink-950' : 'bg-ink-800/60 hover:bg-ink-800',
                    )}
                  >
                    <span
                      className={cn(
                        'relative aspect-[92/58] w-[92px] shrink-0 self-start overflow-hidden rounded-md bg-ink-700',
                        isCurrent && 'ring-1 ring-black/10',
                      )}
                    >
                      <LazyImage
                        src={episode.thumbnail}
                        alt=""
                        fallbackColor={anime.coverColor}
                        fallbackLabel={`EP ${episode.number}`}
                        sizes="92px"
                        className={cn(
                          'transition-all duration-300 group-hover:scale-[1.04]',
                          spoiler && 'scale-110 blur-md group-hover:blur-0 group-focus-visible:blur-0',
                        )}
                      />
                      <span className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/25" />
                      <span className="absolute bottom-1 left-1 inline-flex h-[18px] items-center rounded bg-black/80 px-1.5 text-[9.5px] leading-none font-bold tracking-[0.04em] text-white">
                        {episode.number === 1 && anime.format === 'MOVIE' ? 'FILM' : `EP ${episode.number}`}
                      </span>
                      {!isCurrent && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                        >
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-iris-400 text-ink-950">
                            <Play aria-hidden="true" className="ml-0.5 h-3 w-3 fill-current" />
                          </span>
                        </span>
                      )}
                    </span>

                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'line-clamp-1 text-[13px] leading-snug font-bold',
                            isCurrent ? 'text-ink-950' : 'text-mist-50',
                          )}
                        >
                          {episode.title}
                        </span>
                        {isCompleted && (
                          <CheckCircle2
                            aria-label="Completed"
                            className={cn('h-3.5 w-3.5 shrink-0', isCurrent ? 'text-ink-950' : 'text-mint-400')}
                          />
                        )}
                        {isStarted && !isCompleted && (
                          <span
                            aria-label="In progress"
                            title="In progress"
                            className={cn(
                              'h-1.5 w-1.5 shrink-0 rounded-full',
                              isCurrent ? 'bg-ink-950' : 'bg-ember-400',
                            )}
                          />
                        )}
                      </span>

                      {synopsis && (
                        <span
                          className={cn(
                            'mt-1 line-clamp-2 text-[11px] leading-[1.45]',
                            isCurrent ? 'text-ink-950/75' : 'text-mist-500',
                          )}
                        >
                          {synopsis}
                        </span>
                      )}

                      <span className="mt-auto flex items-center justify-between gap-2 pt-1.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5',
                            isCurrent ? 'text-ink-950/80' : 'text-mist-400',
                          )}
                        >
                          {anime.audio.includes('sub') && <Captions aria-label="Subtitled" className="h-3.5 w-3.5" />}
                          {hasDub && <Mic aria-label="Dub available" className="h-3.5 w-3.5" />}
                          {isCurrent && (
                            <span className="ml-0.5 text-[9px] leading-none font-bold tracking-[0.12em] uppercase">
                              Playing
                            </span>
                          )}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 text-[10.5px] font-medium whitespace-nowrap tabular-nums',
                            isCurrent ? 'text-ink-950/80' : 'text-mist-500',
                          )}
                        >
                          {episode.airedAt ? formatDate(episode.airedAt) : 'Air date TBA'}
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="grid grid-cols-2 gap-2">
            {displayed.map((episode) => {
              const isCurrent = currentEpisode === episode.number;
              const isCompleted = completedNumbers.has(episode.number);
              const isStarted = startedNumbers.has(episode.number);
              const spoiler = spoilersActive && episode.number > (currentEpisode ?? 0);

              return (
                <li key={episode.number}>
                  <Link
                    to={episodeLink(episode)}
                    data-episode-number={episode.number}
                    aria-current={isCurrent ? 'true' : undefined}
                    aria-label={`${episode.number === 1 && anime.format === 'MOVIE' ? 'Feature film' : `Episode ${episode.number}`}: ${episode.title}${isCurrent ? ' (now playing)' : ''}`}
                    className={cn(
                      'group flex h-full flex-col overflow-hidden rounded-lg border transition-colors duration-150',
                      isCurrent
                        ? 'border-iris-400 bg-iris-400/15'
                        : 'border-white/[0.08] bg-ink-800/60 hover:border-iris-400/40 hover:bg-ink-800',
                    )}
                  >
                    <span className="relative aspect-video w-full overflow-hidden bg-ink-700">
                      <LazyImage
                        src={episode.thumbnail}
                        alt=""
                        fallbackColor={anime.coverColor}
                        fallbackLabel={`EP ${episode.number}`}
                        sizes="(max-width: 640px) 42vw, 180px"
                        className={cn(
                          'transition-all duration-300 group-hover:scale-105',
                          spoiler && 'scale-110 blur-md group-hover:blur-0 group-focus-visible:blur-0',
                        )}
                      />
                      <span className="absolute bottom-1.5 left-1.5 inline-flex h-[18px] items-center rounded bg-black/80 px-1.5 text-[9.5px] leading-none font-bold text-white">
                        {episode.number === 1 && anime.format === 'MOVIE' ? 'FILM' : `EP ${episode.number}`}
                      </span>
                      {isCurrent && (
                        <span className="absolute top-1.5 left-1.5 inline-flex h-[18px] items-center gap-1 rounded bg-iris-400 px-1.5 text-[9px] leading-none font-bold tracking-wide text-ink-950 uppercase">
                          <Play aria-hidden="true" className="h-2.5 w-2.5 fill-current" />
                          Playing
                        </span>
                      )}
                      {(isCompleted || isStarted) && (
                        <span
                          className={cn(
                            'absolute top-1.5 right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full',
                            isCompleted ? 'bg-mint-400 text-ink-950' : 'bg-ember-400 text-ink-950',
                          )}
                        >
                          {isCompleted ? (
                            <CheckCircle2 aria-label="Completed" className="h-3.5 w-3.5" />
                          ) : (
                            <Play aria-label="In progress" className="h-2.5 w-2.5 fill-current" />
                          )}
                        </span>
                      )}
                    </span>
                    <span className="flex flex-1 flex-col p-2">
                      <span
                        className={cn(
                          'line-clamp-2 text-[11.5px] leading-snug font-semibold transition-all duration-200',
                          isCurrent ? 'text-iris-100' : 'text-mist-100',
                          spoiler && 'blur-[5px] select-none group-hover:blur-0 group-focus-visible:blur-0',
                        )}
                      >
                        {episode.title}
                      </span>
                      <span className="mt-1 text-[10px] font-medium text-mist-500">
                        {episode.airedAt ? formatDate(episode.airedAt) : 'Air date TBA'}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
