import { useState } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GenreFilterProps {
  genres: string[];
  selected: string[];
  onToggle: (genre: string) => void;
  onClear?: () => void;
  /** How many chips to show before "More genres". 0 = show all. */
  initialVisible?: number;
  className?: string;
}

/** Multi-select genre chips shared by Search and Explore. */
export function GenreFilter({ genres, selected, onToggle, onClear, initialVisible = 10, className }: GenreFilterProps) {
  const [expanded, setExpanded] = useState(false);
  const canCollapse = initialVisible > 0 && genres.length > initialVisible;
  const visible = expanded || !canCollapse ? genres : genres.slice(0, initialVisible);

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)} role="group" aria-label="Filter by genre">
      {selected.length > 0 && onClear && (
        <button
          type="button"
          onClick={onClear}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ember-400/30 bg-ember-400/10 px-3 text-[12px] font-semibold text-ember-300 transition-colors hover:bg-ember-400/20"
        >
          Clear genres
          <span className="rounded bg-ember-400/20 px-1.5 text-[10px] leading-4">{selected.length}</span>
        </button>
      )}

      {visible.map((genre) => {
        const active = selected.includes(genre);
        return (
          <button
            key={genre}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(genre)}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-colors active:scale-[0.98]',
              active
                ? 'border-iris-400/60 bg-iris-400/25 text-iris-200'
                : 'border-white/10 bg-ink-800 text-mist-200 hover:border-white/20 hover:bg-ink-700 hover:text-white',
            )}
          >
            {active && <Check aria-hidden="true" className="h-3 w-3" />}
            {genre}
          </button>
        );
      })}

      {canCollapse && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-3 text-[12px] font-semibold text-iris-300 transition-colors hover:bg-iris-400/10 hover:text-white"
        >
          {expanded ? (
            <>
              Fewer genres <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              +{genres.length - initialVisible} more <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
