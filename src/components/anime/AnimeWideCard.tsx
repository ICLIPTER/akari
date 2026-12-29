import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Clapperboard, Play, Star, Users } from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { useLibraryStore } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { formatCompact, formatLabel, formatScore, formatYear } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

interface AnimeWideCardProps {
  anime: Anime;
  /** Optional 1-based rank badge. */
  rank?: number;
  className?: string;
}

/** Wide trending card: landscape cover, title + amber italic native line, synopsis, AL/MAL links and meta row. */
export function AnimeWideCard({ anime, rank, className }: AnimeWideCardProps) {
  const inList = useLibraryStore((state) => state.watchlist.some((entry) => entry.animeId === anime.id));
  const toggleWatchlist = useLibraryStore((state) => state.toggleWatchlist);
  const detailHref = `/anime/${anime.id}/${anime.slug}`;
  const native = anime.nativeTitle || anime.romajiTitle || '';
  const episodeTotal = anime.totalEpisodes || anime.episodes.length;
  const malQuery = encodeURIComponent(anime.title);

  const handleBookmark = () => {
    const added = toggleWatchlist(anime.id);
    toast(added ? `Added “${anime.title}” to My List` : `Removed “${anime.title}” from My List`, added ? 'success' : 'info');
  };

  return (
    <article
      className={cn(
        'group relative flex min-w-0 gap-3.5 overflow-hidden rounded-lg border border-white/10 bg-ink-900 p-2.5 sm:gap-4',
        className,
      )}
    >
      {/* Faint key art across the right side, as on the reference wide cards */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-[80%] opacity-[0.14] transition-opacity duration-300 group-hover:opacity-25"
      >
        <LazyImage
          src={anime.banner || anime.cover}
          alt=""
          fallbackColor={anime.coverColor}
          sizes="480px"
          className="object-cover"
        />
        <span className="absolute inset-0 bg-gradient-to-r from-ink-900 via-ink-900/70 to-ink-900/25" />
      </span>

      <Link
        to={detailHref}
        aria-label={`View details for ${anime.title}`}
        className="relative aspect-[166/232] w-[104px] shrink-0 self-start overflow-hidden rounded-md bg-ink-800 sm:aspect-[166/250] sm:w-[150px] lg:aspect-[166/266] lg:w-[166px]"
      >
        <LazyImage
          src={anime.cover}
          alt={`${anime.title} cover art`}
          fallbackColor={anime.coverColor}
          fallbackLabel={anime.title.slice(0, 2).toUpperCase()}
          sizes="(max-width: 640px) 104px, 166px"
          className="transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-iris-400 text-ink-950">
            <Play aria-hidden="true" className="ml-0.5 h-4.5 w-4.5 fill-current" />
          </span>
        </span>
        {typeof rank === 'number' && (
          <span className="absolute top-1.5 left-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-white/10 bg-black/70 px-1.5 text-[11px] font-bold text-white backdrop-blur-md">
            {String(rank).padStart(2, '0')}
          </span>
        )}
      </Link>

      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-[16px] leading-[1.25] font-bold text-mist-50 sm:text-[19px] lg:text-[20px]">
              <Link to={detailHref} className="block truncate transition-colors hover:text-iris-200" title={anime.title}>
                {anime.title}
              </Link>
            </h2>
            {native && (
              <p className="mt-1 line-clamp-1 text-[12px] leading-snug font-medium text-ember-400 italic sm:text-[13px]">
                {native}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleBookmark}
            aria-pressed={inList}
            aria-label={inList ? `Remove ${anime.title} from My List` : `Add ${anime.title} to My List`}
            title={inList ? 'Remove from My List' : 'Add to My List'}
            className={cn(
              'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors active:scale-95',
              inList
                ? 'border-iris-400/60 bg-iris-400/25 text-iris-200'
                : 'border-white/10 bg-ink-800 text-mist-400 hover:border-white/20 hover:text-white',
            )}
          >
            {inList ? <BookmarkCheck aria-hidden="true" className="h-3.5 w-3.5" /> : <Bookmark aria-hidden="true" className="h-3.5 w-3.5" />}
          </button>
        </div>

        <p className="mt-2 line-clamp-3 text-[12.5px] leading-[1.55] text-mist-400 sm:line-clamp-4 sm:text-[13px] lg:text-[13.5px]">
          {anime.description || anime.genres.join(' · ')}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-3">
          <div className="flex items-center gap-1.5">
            <a
              href={`https://anilist.co/anime/${anime.id}`}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={`${anime.title} on AniList`}
              title="Open on AniList"
              className="inline-flex h-[34px] w-[76px] items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-[13px] font-extrabold tracking-wide text-mist-50 transition-colors hover:border-iris-400/60 hover:bg-iris-400 hover:text-ink-950 sm:w-[86px]"
            >
              AL
            </a>
            <a
              href={`https://myanimelist.net/search/all?q=${malQuery}`}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={`Search ${anime.title} on MyAnimeList`}
              title="Search on MyAnimeList"
              className="inline-flex h-[34px] w-[76px] items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-[13px] font-extrabold tracking-wide text-mist-50 transition-colors hover:border-iris-400/60 hover:bg-iris-400 hover:text-ink-950 sm:w-[86px]"
            >
              MAL
            </a>
          </div>

          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-mist-400">
            <span className="inline-flex items-center gap-1.5 text-mist-300">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#4da3ff]" />
              {formatLabel(anime.format)}
            </span>
            <span className="tabular-nums">{formatYear(anime.startDate)}</span>
            {episodeTotal > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clapperboard aria-hidden="true" className="h-3.5 w-3.5 text-mist-500" />
                {episodeTotal}
              </span>
            )}
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Star aria-hidden="true" className="h-3.5 w-3.5 fill-ember-400 text-ember-400" />
              {formatScore(anime.score).replace('%', '')}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Users aria-hidden="true" className="h-3.5 w-3.5 text-mist-500" />
              {formatCompact(anime.popularity)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
