import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  Clock,
  Flame,
  Star,
} from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { useNow } from '@/hooks/useNow';
import { useLibraryStore } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { nextOccurrence } from '@/lib/schedule';
import {
  formatCountdown,
  formatLabel,
  formatRuntimeLabel,
  formatScore,
  formatYear,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

const AUTOPLAY_MS = 7000;

interface HeroCarouselProps {
  items: Anime[];
  className?: string;
}

const glassButton =
  'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-white/10 bg-black/45 px-2.5 text-[13px] font-semibold text-white backdrop-blur-md transition-colors hover:border-white/25 hover:bg-black/65';

/** Miruro-style featured hero: full-bleed key art, angled dark shade, fact chips and glass controls. */
export function HeroCarousel({ items, className }: HeroCarouselProps) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [userPaused] = useState(false);
  const regionRef = useRef<HTMLElement>(null);
  const now = useNow(1000);

  const count = items.length;
  const active = items[index];
  const activeId = active?.id ?? -1;
  const inList = useLibraryStore((state) => state.watchlist.some((entry) => entry.animeId === activeId));
  const toggleWatchlist = useLibraryStore((state) => state.toggleWatchlist);

  const goTo = useCallback(
    (next: number) => {
      if (count === 0) return;
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  const goNext = useCallback(() => goTo(index + 1), [goTo, index]);
  const goPrev = useCallback(() => goTo(index - 1), [goTo, index]);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  // Autoplay: pauses on hover/focus, when the tab is hidden, or when the user pauses it.
  useEffect(() => {
    if (count <= 1 || !playing || hovered || focused || userPaused) return;
    const reduceMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [count, playing, hovered, focused, userPaused]);

  useEffect(() => {
    const handleVisibility = () => setPlaying(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    }
  };

  if (count === 0 || !active) return null;

  const detailHref = `/anime/${active.id}/${active.slug}`;
  const watchHref = `/watch/${active.id}/${active.slug}`;
  const occurrence = active.nextAiring ? nextOccurrence(active.nextAiring, now, active.duration || 24) : null;
  const nextAiringUpcoming = occurrence && occurrence.startsAt > now;
  const episodeTotal = active.totalEpisodes || active.episodes.length;

  const handleBookmark = () => {
    const added = toggleWatchlist(active.id);
    toast(added ? `Added “${active.title}” to My List` : `Removed “${active.title}” from My List`, added ? 'success' : 'info');
  };

  return (
    <section
      ref={regionRef}
      aria-roledescription="carousel"
      aria-label="Featured anime"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setFocused(false);
      }}
      onKeyDown={handleKeyDown}
      className={cn(
        'group relative w-full overflow-hidden rounded-lg bg-ink-900 select-none',
        'h-[420px] sm:h-[480px]',
        className,
      )}
    >
      {/* Cross-fading backdrops */}
      <div className="absolute inset-0" aria-hidden="true">
        {items.map((anime, i) => (
          <div
            key={anime.id}
            className={cn(
              'absolute inset-0 transition-opacity duration-700 ease-out',
              i === index ? 'opacity-100' : 'opacity-0',
            )}
          >
            <LazyImage
              src={anime.banner || anime.cover}
              alt=""
              fallbackColor={anime.coverColor}
              eager={i < 2}
              sizes="(max-width: 1440px) 100vw, 1421px"
              className={cn(
                'h-full w-full object-cover',
                !anime.banner && 'scale-110 object-[center_28%] blur-[1px]',
              )}
            />
          </div>
        ))}
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(45deg, #080808 5%, transparent 60%)' }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/25 to-transparent" />
      </div>

      {/* Top strip: airing pill + carousel controls */}
      <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-3 sm:inset-x-4 sm:top-4">
        {occurrence && nextAiringUpcoming ? (
          <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-black/45 px-3 text-[12px] font-semibold tracking-wide text-white uppercase backdrop-blur-md">
            <Clock aria-hidden="true" className="h-3.5 w-3.5 text-iris-300" />
            EP {occurrence.episode} {formatCountdown(occurrence.startsAt, now)}
          </span>
        ) : (
          <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-black/45 px-3 text-[12px] font-semibold tracking-wide text-white uppercase backdrop-blur-md">
            <Flame aria-hidden="true" className="h-3.5 w-3.5 text-ember-300" />
            #{index + 1} Trending
          </span>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button type="button" onClick={goPrev} aria-label="Previous featured title" className={glassButton}>
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          </button>
          <span className="inline-flex h-9 min-w-[52px] items-center justify-center rounded-lg border border-white/10 bg-black/45 px-2.5 text-[13px] font-semibold text-white backdrop-blur-md tabular-nums">
            {index + 1} / {count}
          </span>
          <button type="button" onClick={goNext} aria-label="Next featured title" className={glassButton}>
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom content */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between lg:gap-6 lg:p-6">
        <div key={active.id} className="min-w-0 max-w-3xl animate-fade-up">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/10 bg-[rgba(14,14,14,0.3)] px-2.5 text-[12px] font-medium text-mist-100 backdrop-blur-md">
              {formatLabel(active.format)}
            </span>
            {episodeTotal > 0 && (
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/10 bg-[rgba(14,14,14,0.3)] px-2.5 text-[12px] font-medium text-mist-100 backdrop-blur-md">
                <CirclePlay aria-hidden="true" className="h-3.5 w-3.5 text-mist-300" />
                {episodeTotal}
              </span>
            )}
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/10 bg-[rgba(14,14,14,0.3)] px-2.5 text-[12px] font-medium text-mist-100 backdrop-blur-md">
              <Star aria-hidden="true" className="h-3.5 w-3.5 fill-ember-400 text-ember-400" />
              {formatScore(active.score).replace('%', '')}
            </span>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/10 bg-[rgba(14,14,14,0.3)] px-2.5 text-[12px] font-medium text-mist-100 backdrop-blur-md">
              <Clock aria-hidden="true" className="h-3.5 w-3.5 text-mist-300" />
              {formatRuntimeLabel(active).replace('min', 'mins')}
            </span>
            <span className="hidden h-7 items-center rounded-full border border-white/10 bg-[rgba(14,14,14,0.3)] px-2.5 text-[12px] font-medium text-mist-300 backdrop-blur-md sm:inline-flex">
              {formatYear(active.startDate)}
            </span>
          </div>

          <h1 className="font-display text-gradient mt-2.5 line-clamp-2 text-[28px] leading-[1.12] font-bold tracking-[-0.02em] sm:text-[36px] lg:text-[40px]">
            {active.title}
          </h1>

          <p className="mt-2 line-clamp-2 max-w-2xl text-[13px] leading-[1.55] text-mist-400 sm:line-clamp-3 sm:text-[14.4px]">
            {active.description || active.genres.join(' · ')}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end lg:pb-0.5">
          <button
            type="button"
            onClick={handleBookmark}
            aria-pressed={inList}
            aria-label={inList ? `Remove ${active.title} from My List` : `Add ${active.title} to My List`}
            title={inList ? 'Remove from My List' : 'Add to My List'}
            className={cn(
              'inline-flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md transition-colors',
              inList
                ? 'border-iris-400/70 bg-iris-400/25 text-iris-200'
                : 'border-white/15 bg-black/50 text-white hover:border-white/30 hover:bg-black/70',
            )}
          >
            {inList ? <BookmarkCheck aria-hidden="true" className="h-4 w-4" /> : <Bookmark aria-hidden="true" className="h-4 w-4" />}
          </button>
          <Link
            to={detailHref}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-black/50 px-4 text-[13px] font-bold tracking-wide text-white uppercase backdrop-blur-md transition-colors hover:border-white/30 hover:bg-black/70"
          >
            <CirclePlay aria-hidden="true" className="h-4 w-4" />
            Details
          </Link>
          <Link
            to={watchHref}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-black/70 px-4 text-[13px] font-bold tracking-wide text-white uppercase backdrop-blur-md transition-colors hover:border-iris-400/60 hover:bg-iris-400 hover:text-ink-950"
          >
            <CirclePlay aria-hidden="true" className="h-4 w-4 fill-current" />
            Watch now
          </Link>
        </div>
      </div>

      {/* Screen-reader announcement of the current slide */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        Featured {index + 1} of {count}: {active.title}. {active.description}
      </div>
    </section>
  );
}
