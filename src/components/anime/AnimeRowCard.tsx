import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, CalendarDays, Clapperboard, Info, Play, Star } from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { buttonClasses } from '@/components/ui/Button';
import { useLibraryStore } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import {
  audioLabel,
  episodeCountLabel,
  formatLabel,
  formatScore,
  formatYear,
  seasonLabel,
  statusLabel,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

interface AnimeRowCardProps {
  anime: Anime;
  /** Optional footer area (e.g. progress bar on My List / History pages). */
  footer?: ReactNode;
  /** Highlight the title as currently being watched. */
  active?: boolean;
  eager?: boolean;
  className?: string;
}

const chip =
  'inline-flex h-[24px] items-center gap-1 rounded-md border border-white/[0.08] bg-ink-800 px-2 text-[11px] leading-none font-medium text-mist-300 whitespace-nowrap';

/** Flat horizontal list card used on My List and History. */
export function AnimeRowCard({ anime, footer, active = false, eager = false, className }: AnimeRowCardProps) {
  const inList = useLibraryStore((state) => state.watchlist.some((entry) => entry.animeId === anime.id));
  const toggleWatchlist = useLibraryStore((state) => state.toggleWatchlist);

  const detailHref = `/anime/${anime.id}/${anime.slug}`;
  const watchHref = `/watch/${anime.id}/${anime.slug}`;

  const handleBookmark = () => {
    const added = toggleWatchlist(anime.id);
    toast(added ? `Added “${anime.title}” to My List` : `Removed “${anime.title}” from My List`, added ? 'success' : 'info');
  };

  const year = formatYear(anime.startDate);
  const subline = [anime.romajiTitle && anime.romajiTitle !== anime.title ? anime.romajiTitle : null, anime.nativeTitle]
    .filter(Boolean)
    .join(' · ');

  return (
    <article
      className={cn(
        'group relative flex gap-3.5 rounded-lg border p-3 transition-colors sm:gap-4',
        active
          ? 'border-iris-400/35 bg-ink-900'
          : 'border-white/[0.08] bg-ink-900 hover:border-white/[0.16]',
        className,
      )}
    >
      <Link
        to={detailHref}
        aria-label={`View details for ${anime.title}`}
        className="relative aspect-[166/232] w-[100px] shrink-0 self-start overflow-hidden rounded-lg bg-ink-800 sm:w-[136px] lg:w-[150px]"
      >
        <LazyImage
          src={anime.cover}
          alt={`${anime.title} cover art`}
          fallbackColor={anime.coverColor}
          fallbackLabel={anime.title.slice(0, 2).toUpperCase()}
          eager={eager}
          sizes="150px"
          className="transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-iris-400 text-ink-950">
            <Play aria-hidden="true" className="ml-0.5 h-4 w-4 fill-current" />
          </span>
        </span>
        <span className="absolute bottom-1.5 left-1.5 inline-flex h-6 items-center gap-1 rounded-md border border-white/10 bg-black/75 px-1.5 text-[10.5px] leading-none font-semibold text-white tabular-nums backdrop-blur-sm">
          <Star aria-hidden="true" className="h-3 w-3 fill-ember-400 text-ember-400" />
          {formatScore(anime.score).replace('%', '')}
        </span>
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[16px] leading-snug font-bold text-mist-50 sm:text-[19px]">
              <Link to={detailHref} className="transition-colors hover:text-iris-200">
                {anime.title}
              </Link>
            </h3>
            {subline && <p className="mt-0.5 line-clamp-1 text-[12px] font-medium text-ember-400 italic">{subline}</p>}
          </div>
          <button
            type="button"
            onClick={handleBookmark}
            aria-pressed={inList}
            aria-label={inList ? `Remove ${anime.title} from My List` : `Add ${anime.title} to My List`}
            title={inList ? 'Remove from My List' : 'Add to My List'}
            className={cn(
              'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors active:scale-95',
              inList
                ? 'border-iris-400/60 bg-iris-400/25 text-iris-200'
                : 'border-white/10 bg-ink-800 text-mist-400 hover:border-white/20 hover:text-white',
            )}
          >
            {inList ? <BookmarkCheck aria-hidden="true" className="h-4 w-4" /> : <Bookmark aria-hidden="true" className="h-4 w-4" />}
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className={chip}>
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                anime.status === 'RELEASING' ? 'bg-mint-400' : anime.status === 'FINISHED' ? 'bg-iris-400' : 'bg-ember-400',
              )}
            />
            {formatLabel(anime.format)}
          </span>
          <span className={cn(chip, 'tabular-nums')}>{year}</span>
          <span className={chip}>{statusLabel(anime.status)}</span>
          {anime.season && <span className={cn(chip, 'hidden sm:inline-flex')}>{seasonLabel(anime.season)}</span>}
          <span className={chip}>{audioLabel(anime.audio)}</span>
        </div>

        <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-mist-400 sm:line-clamp-3">{anime.description}</p>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] font-medium text-mist-400">
          <span className="inline-flex items-center gap-1.5">
            <Clapperboard aria-hidden="true" className="h-3.5 w-3.5 text-mist-500" />
            {episodeCountLabel(anime)}
          </span>
          {anime.studios.length > 0 && (
            <span className="hidden truncate sm:inline-flex">Studio · {anime.studios.slice(0, 2).join(', ')}</span>
          )}
          {anime.genres.length > 0 && (
            <span className="hidden items-center gap-1.5 md:inline-flex">
              <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 text-mist-500" />
              {anime.genres.slice(0, 3).join(' · ')}
            </span>
          )}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3.5">
          <Link to={watchHref} className={buttonClasses({ variant: 'primary', size: 'sm', className: 'h-9' })}>
            <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
            Watch now
          </Link>
          <Link to={detailHref} className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'h-9' })}>
            <Info aria-hidden="true" className="h-3.5 w-3.5" />
            Details
          </Link>
        </div>

        {footer && <div className="mt-3.5 border-t border-white/[0.07] pt-3.5">{footer}</div>}
      </div>
    </article>
  );
}
