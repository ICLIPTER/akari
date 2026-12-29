import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Play, X } from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { useAnimeByIds } from '@/hooks/useCatalog';
import { getAnimeById } from '@/lib/api';
import { selectContinueWatching, useLibraryStore } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { progressPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';
import type { HistoryEntry } from '@/store/useLibraryStore';

interface ContinueItem {
  anime: Anime;
  entry: HistoryEntry;
}

/** Resume rail for the home page, styled like Miruro's watch-history cards. Hidden without history. */
export function ContinueWatching() {
  const history = useLibraryStore((state) => state.history);
  const removeAnimeHistory = useLibraryStore((state) => state.removeAnimeHistory);

  const recent = useMemo(() => selectContinueWatching(history).slice(0, 8), [history]);
  const ids = useMemo(() => recent.map((entry) => entry.animeId), [recent]);
  const { data: hydrated } = useAnimeByIds(ids);

  const byId = new Map((hydrated?.items ?? []).map((anime) => [anime.id, anime]));
  const items: ContinueItem[] = [];
  for (const entry of recent) {
    const anime = byId.get(entry.animeId) ?? getAnimeById(entry.animeId);
    if (anime) items.push({ anime, entry });
  }

  if (items.length === 0) return null;

  return (
    <section aria-labelledby="continue-watching-heading" className="min-w-0">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          <ChevronRight aria-hidden="true" className="h-4 w-4 text-mist-300" />
          <h2 id="continue-watching-heading" className="text-[13px] font-bold tracking-[0.06em] text-mist-50 uppercase">
            Watch History
          </h2>
        </div>
        <Link
          to="/history"
          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-mist-400 transition-colors hover:text-white"
        >
          View More
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="no-scrollbar -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {items.map(({ anime, entry }) => {
          const pct = entry.completed ? 100 : progressPercent(entry.progress, entry.duration);
          const resumeHref = `/watch/${anime.id}/${anime.slug}?ep=${entry.episodeNumber}&audio=${entry.audio}`;
          const total = anime.totalEpisodes || anime.episodes.length || 1;
          const label = anime.format === 'MOVIE' ? 'MOVIE' : `EP ${entry.episodeNumber}/${total}`;
          return (
            <article
              key={anime.id}
              className="group relative aspect-video w-[230px] shrink-0 snap-start overflow-hidden rounded-lg border border-white/10 bg-ink-800 sm:w-[264px]"
            >
              <LazyImage
                src={anime.banner || anime.cover}
                alt={`${anime.title} artwork`}
                fallbackColor={anime.coverColor}
                fallbackLabel={anime.title.slice(0, 2).toUpperCase()}
                sizes="264px"
                className="transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" />

              <Link to={resumeHref} aria-label={`Resume ${anime.title}, ${label}`} className="absolute inset-0 z-[1]">
                <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-iris-400 text-ink-950">
                    <Play aria-hidden="true" className="ml-0.5 h-5 w-5 fill-current" />
                  </span>
                </span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  removeAnimeHistory(anime.id);
                  toast(`Removed “${anime.title}” from Continue watching`, 'info');
                }}
                aria-label={`Remove ${anime.title} from Continue watching`}
                title="Remove from row"
                className="absolute top-2 right-2 z-[2] inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-black/65 text-white transition-colors hover:border-rose-400/50 hover:bg-rose-500/85"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
              </button>

              <span className="absolute bottom-2 left-2 z-[2] rounded-md border border-white/10 bg-black/65 px-1.5 py-0.5 text-[10.5px] font-semibold tracking-wide text-white">
                {label}
              </span>
              <span className="absolute right-2 bottom-2 z-[2] rounded-md border border-white/10 bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-mist-200 uppercase">
                {entry.audio}
              </span>

              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 z-[2] h-1 bg-black/60">
                <span
                  className={cn('block h-full bg-iris-400', entry.completed && 'bg-mint-400')}
                  style={{ width: `${Math.max(pct, 3)}%` }}
                />
              </span>

              <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] p-2.5">
                <p className="line-clamp-1 text-[13px] font-bold text-white drop-shadow">{anime.title}</p>
              </div>
            </article>
          );
        })}

        <Link
          to="/history"
          className="flex aspect-video w-[150px] shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/12 bg-ink-900 text-[12.5px] font-medium text-mist-400 transition-colors hover:border-white/25 hover:bg-ink-800 hover:text-white sm:w-[176px]"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-ink-800">
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </span>
          View More
        </Link>
      </div>
    </section>
  );
}
