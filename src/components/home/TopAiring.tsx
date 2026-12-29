import { Link } from 'react-router-dom';
import { CalendarClock, ChevronDown, ChevronRight, Star } from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { useNow } from '@/hooks/useNow';
import { nextOccurrence } from '@/lib/schedule';
import { formatCountdown, formatLabel, formatScore } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

interface TopAiringProps {
  items: Anime[];
  className?: string;
}

/** Flat sidebar ranking of currently airing shows, each row with timed next-episode metadata. */
export function TopAiring({ items, className }: TopAiringProps) {
  const now = useNow(30_000);

  if (items.length === 0) return null;

  return (
    <aside
      aria-labelledby="top-airing-heading"
      className={cn('min-w-0 overflow-hidden rounded-lg border border-white/10 bg-ink-900', className)}
    >
      <div className="flex items-center gap-1.5 px-4 pt-3.5 pb-2">
        <ChevronRight aria-hidden="true" className="h-4 w-4 text-mist-300" />
        <h2 id="top-airing-heading" className="text-[13px] font-bold tracking-[0.06em] text-mist-50 uppercase">
          Top Airing
        </h2>
      </div>

      <ol className="px-3 pb-2">
        {items.map((anime, index) => {
          const occurrence = anime.nextAiring ? nextOccurrence(anime.nextAiring, now, anime.duration || 24) : null;
          const detailHref = `/anime/${anime.id}/${anime.slug}`;
          return (
            <li key={anime.id}>
              <Link
                to={detailHref}
                className="group relative flex items-center gap-3 overflow-hidden rounded-lg px-2 py-2.5 transition-colors hover:bg-white/[0.04]"
              >
                {/* Faded landscape key art as the row backdrop */}
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[72%] opacity-25 transition-opacity group-hover:opacity-40">
                  <LazyImage
                    src={anime.banner || anime.cover}
                    alt=""
                    fallbackColor={anime.coverColor}
                    sizes="280px"
                    className="object-cover object-center"
                  />
                  <span className="absolute inset-0 bg-gradient-to-r from-ink-900 via-ink-900/70 to-ink-900/10" />
                </span>

                <span className="relative block h-[76px] w-[61px] shrink-0 overflow-hidden rounded-md bg-ink-800">
                  <LazyImage
                    src={anime.cover}
                    alt={`${anime.title} cover art`}
                    fallbackColor={anime.coverColor}
                    fallbackLabel={anime.title.slice(0, 1)}
                    sizes="64px"
                    className="object-cover"
                  />
                </span>

                <span className="relative min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-2 w-2 shrink-0 rounded-full',
                        index === 0 ? 'bg-mint-400' : 'bg-iris-400',
                      )}
                    />
                    <span className="truncate text-[14px] font-semibold text-mist-50 transition-colors group-hover:text-iris-200">
                      {anime.title}
                    </span>
                  </span>

                  <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-4 text-[11px] font-medium text-mist-400">
                    <span>{formatLabel(anime.format)}</span>
                    <span className="tabular-nums">{anime.seasonYear ?? anime.startDate?.slice(0, 4) ?? '—'}</span>
                    <span className="tabular-nums">{anime.totalEpisodes || anime.episodes.length} eps</span>
                    <span className="inline-flex items-center gap-1 text-mist-300">
                      <Star aria-hidden="true" className="h-3 w-3 fill-ember-400 text-ember-400" />
                      {formatScore(anime.score).replace('%', '')}
                    </span>
                  </span>

                  {occurrence && (
                    <span className="mt-2 ml-4 inline-flex items-center gap-1.5 rounded-md border border-mint-400/20 bg-mint-400/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-mint-300">
                      <CalendarClock aria-hidden="true" className="h-3 w-3" />
                      EP {occurrence.episode} · {formatCountdown(occurrence.startsAt, now)}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      <div className="p-2.5 pt-1">
        <Link
          to="/schedule"
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg text-mist-400 transition-colors hover:bg-white/[0.05] hover:text-white"
          aria-label="Open weekly schedule"
          title="Open weekly schedule"
        >
          <ChevronDown aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </aside>
  );
}
