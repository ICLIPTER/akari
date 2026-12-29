import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Mic, Play, Star } from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { useLibraryStore } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { formatLabel, formatScore, formatYear } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

interface AnimeCardProps {
  anime: Anime;
  /** Load artwork eagerly (first row of the page / LCP element). */
  eager?: boolean;
  className?: string;
  /** Accepted for API compatibility with denser listings. */
  showAudio?: boolean;
}

/** Flat Miruro-style poster card: 177:245 cover, hover play button, bookmark toggle, status dot and meta chips. */
function AnimeCardComponent({ anime, eager = false, className }: AnimeCardProps) {
  const inList = useLibraryStore((state) => state.watchlist.some((entry) => entry.animeId === anime.id));
  const toggleWatchlist = useLibraryStore((state) => state.toggleWatchlist);

  const detailHref = `/anime/${anime.id}/${anime.slug}`;
  const watchHref = `/watch/${anime.id}/${anime.slug}`;

  const handleBookmark = () => {
    const added = toggleWatchlist(anime.id);
    toast(added ? `Added “${anime.title}” to My List` : `Removed “${anime.title}” from My List`, added ? 'success' : 'info');
  };

  const releasedYear = formatYear(anime.startDate);
  const episodeTotal = anime.totalEpisodes || anime.episodes.length;
  const dotClass =
    anime.status === 'RELEASING'
      ? 'bg-mint-400'
      : anime.status === 'NOT_YET_RELEASED'
        ? 'bg-ember-400'
        : anime.status === 'FINISHED'
          ? 'bg-[#4da3ff]'
          : 'bg-mist-500';

  return (
    <article className={cn('group relative flex min-w-0 flex-col', className)}>
      <div className="relative aspect-[177/245] w-full overflow-hidden rounded-lg bg-ink-800">
        <LazyImage
          src={anime.cover}
          alt={`${anime.title} cover art`}
          fallbackColor={anime.coverColor}
          fallbackLabel={anime.title.slice(0, 2).toUpperCase()}
          eager={eager}
          sizes="(max-width: 640px) 30vw, (max-width: 1024px) 20vw, 180px"
          className="transition-transform duration-500 group-hover:scale-[1.04]"
        />

        {/* Soft hover shade for legibility of the play button */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-black/10 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100"
        />

        {/* Whole-cover link to the detail page */}
        <Link
          to={detailHref}
          aria-label={`View details for ${anime.title}`}
          className="absolute inset-0 z-[1] rounded-lg"
        >
          <span className="sr-only">{anime.title}</span>
        </Link>

        {/* Watchlist toggle */}
        <button
          type="button"
          onClick={handleBookmark}
          aria-pressed={inList}
          aria-label={inList ? `Remove ${anime.title} from My List` : `Add ${anime.title} to My List`}
          title={inList ? 'Remove from My List' : 'Add to My List'}
          className={cn(
            'absolute top-2 right-2 z-[3] inline-flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-200 active:scale-90',
            inList
              ? 'border-iris-300/70 bg-iris-400 text-ink-950'
              : 'border-white/15 bg-black/60 text-white hover:border-iris-300/70 hover:bg-iris-400 hover:text-ink-950',
            !inList && 'sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100',
          )}
        >
          {inList ? <BookmarkCheck aria-hidden="true" className="h-4 w-4" /> : <Bookmark aria-hidden="true" className="h-4 w-4" />}
        </button>

        {/* Hover play target */}
        <Link
          to={watchHref}
          aria-label={`Watch ${anime.title} now`}
          title="Watch now"
          className="absolute top-1/2 left-1/2 z-[2] inline-flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-iris-400 text-ink-950 opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-focus-within:opacity-100 hover:scale-105 hover:bg-iris-300 focus-visible:opacity-100 active:scale-95"
        >
          <Play aria-hidden="true" className="ml-0.5 h-4.5 w-4.5 fill-current" />
        </Link>
      </div>

      <div className="mt-2 min-w-0">
        <h3 className="flex min-w-0 items-center gap-1.5 text-[13.5px] leading-snug font-bold text-mist-50">
          <span
            aria-hidden="true"
            title={anime.status === 'RELEASING' ? 'Airing now' : undefined}
            className={cn('h-2 w-2 shrink-0 rounded-full', dotClass, anime.status === 'RELEASING' && 'animate-pulse-soft')}
          />
          <Link
            to={detailHref}
            className="truncate outline-none transition-colors group-hover:text-iris-200"
            title={anime.title}
          >
            {anime.title}
          </Link>
        </h3>

        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <span className="inline-flex h-[20px] items-center rounded-md bg-white/[0.055] px-1.5 text-[10.5px] leading-none font-medium text-mist-300">
            {formatLabel(anime.format)}
          </span>
          <span className="inline-flex h-[20px] items-center rounded-md bg-white/[0.055] px-1.5 text-[10.5px] leading-none font-medium text-mist-300 tabular-nums">
            {releasedYear}
          </span>
          {episodeTotal > 0 && (
            <span
              className="inline-flex h-[20px] items-center gap-1 rounded-md bg-white/[0.055] px-1.5 text-[10.5px] leading-none font-medium text-mist-300 tabular-nums"
              title={anime.audio.includes('dub') ? 'Subtitled and dubbed' : 'Subtitled'}
            >
              <Mic aria-hidden="true" className="h-2.5 w-2.5 text-mist-400" />
              {episodeTotal}
            </span>
          )}
          <span className="inline-flex h-[20px] items-center gap-1 rounded-md bg-white/[0.055] px-1.5 text-[10.5px] leading-none font-medium text-mist-300 tabular-nums">
            <Star aria-hidden="true" className="h-2.5 w-2.5 fill-ember-400 text-ember-400" />
            {formatScore(anime.score).replace('%', '')}
          </span>
        </div>
      </div>
    </article>
  );
}

export const AnimeCard = memo(AnimeCardComponent);
