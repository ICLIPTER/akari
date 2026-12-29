import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ANILIST_GENRES } from '@/lib/anilistMap';
import { cn } from '@/lib/utils';

/** Horizontally scrollable pill rail of AniList's official genres with circular edge arrows and fade masks. */
export function GenreRail() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const update = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [update]);

  const scrollBy = (direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(260, Math.round(el.clientWidth * 0.7)), behavior: 'smooth' });
  };

  return (
    <nav aria-label="Browse by genre" className="relative">
      <div
        ref={scrollerRef}
        className="no-scrollbar flex items-center gap-2.5 overflow-x-auto scroll-smooth px-8 py-3 sm:px-9"
      >
        {ANILIST_GENRES.map((genre) => (
          <Link
            key={genre}
            to={`/search?genre=${encodeURIComponent(genre)}&sort=popularity`}
            className="inline-flex h-9 shrink-0 items-center rounded-lg border border-white/[0.06] bg-ink-800 px-4 text-[14px] font-medium text-mist-100 transition-colors hover:border-white/15 hover:bg-ink-700 hover:text-white"
          >
            {genre}
          </Link>
        ))}
      </div>

      {/* Fade masks keep the pills from visibly clipping at the edges */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-ink-950 to-transparent transition-opacity',
          canPrev ? 'opacity-100' : 'opacity-0',
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-ink-950 to-transparent transition-opacity',
          canNext ? 'opacity-100' : 'opacity-0',
        )}
      />

      <button
        type="button"
        onClick={() => scrollBy(-1)}
        disabled={!canPrev}
        aria-label="Scroll genres left"
        className={cn(
          'absolute top-1/2 left-1 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-ink-800 text-mist-100 transition hover:bg-ink-700 hover:text-white disabled:pointer-events-none disabled:opacity-0',
        )}
      >
        <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(1)}
        disabled={!canNext}
        aria-label="Scroll genres right"
        className={cn(
          'absolute top-1/2 right-1 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-ink-800 text-mist-100 transition hover:bg-ink-700 hover:text-white disabled:pointer-events-none disabled:opacity-0',
        )}
      >
        <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    </nav>
  );
}
