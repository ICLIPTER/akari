import type { ReactNode } from 'react';
import { AnimeCard } from './AnimeCard';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

/** Dense 7-column poster grid used on search/browse (3 columns on mobile). */
export const GRID_COLUMNS =
  'grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 xl:gap-x-8 xl:gap-y-9';

/** Five-column variant that fits the 1013px home main column (177px posters with 32px gutters). */
const HOME_GRID_COLUMNS =
  'grid grid-cols-3 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-5 xl:gap-x-8 xl:gap-y-9';

interface AnimeGridProps {
  items: Anime[];
  className?: string;
  /** Number of leading cards whose artwork loads eagerly. */
  eagerCount?: number;
  empty?: ReactNode;
  /** Accepted for API compatibility; Miruro cards surface audio via a compact chip. */
  showAudio?: boolean;
  /** `home` fits five columns inside the main column; `catalog` is the dense seven-column browse grid. */
  variant?: 'catalog' | 'home';
}

export function AnimeGrid({ items, className, eagerCount = 0, empty, variant = 'catalog' }: AnimeGridProps) {
  if (items.length === 0) return <>{empty ?? null}</>;

  return (
    <div className={cn(variant === 'home' ? HOME_GRID_COLUMNS : GRID_COLUMNS, className)}>
      {items.map((anime, index) => (
        <AnimeCard key={anime.id} anime={anime} eager={index < eagerCount} />
      ))}
    </div>
  );
}
