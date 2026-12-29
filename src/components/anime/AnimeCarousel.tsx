import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimeCard } from './AnimeCard';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

interface AnimeCarouselProps {
  title: string;
  subtitle?: string;
  items: Anime[];
  viewAllTo?: string;
  viewAllLabel?: string;
  /** Accepted for compatibility; flat headers no longer use per-section accent colours. */
  accent?: 'iris' | 'ember' | 'mint';
  className?: string;
  eyebrow?: string;
}

/** Flat horizontally scrollable rail of poster cards with square arrow controls. */
export function AnimeCarousel({
  title,
  subtitle,
  items,
  viewAllTo,
  viewAllLabel = 'View all',
  className,
  eyebrow,
}: AnimeCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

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
  }, [update, items.length]);

  const scrollByPage = (direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const amount = Math.max(240, Math.round(el.clientWidth * 0.8));
    el.scrollBy({ left: direction * amount, behavior: 'smooth' });
  };

  if (items.length === 0) return null;

  const headingId = `carousel-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <section aria-roledescription="carousel" aria-labelledby={headingId} className={cn('min-w-0', className)}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <p className="mb-1 text-[11px] font-semibold tracking-[0.14em] text-mist-500 uppercase">{eyebrow}</p>}
          <div className="flex items-center gap-1.5">
            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-mist-300" />
            <h2 id={headingId} className="truncate text-[13px] font-bold tracking-[0.06em] text-mist-50 uppercase">
              {title}
            </h2>
          </div>
          {subtitle && <p className="mt-1.5 pl-5 text-[13px] text-mist-400">{subtitle}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {viewAllTo && (
            <Link
              to={viewAllTo}
              className="mr-1 hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold text-mist-300 transition-colors hover:bg-white/[0.06] hover:text-white sm:inline-flex"
            >
              {viewAllLabel}
            </Link>
          )}
          <button
            type="button"
            onClick={() => scrollByPage(-1)}
            disabled={!canPrev}
            aria-label={`Scroll ${title} left`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-mist-200 transition-colors hover:border-white/15 hover:bg-ink-700 hover:text-white disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByPage(1)}
            disabled={!canNext}
            aria-label={`Scroll ${title} right`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-mist-200 transition-colors hover:border-white/15 hover:bg-ink-700 hover:text-white disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        tabIndex={0}
        role="group"
        aria-label={`${title} — scrollable list`}
        className="no-scrollbar -mx-1 flex snap-x gap-5 overflow-x-auto scroll-smooth px-1 pt-1 pb-2 xl:gap-8"
      >
        {items.map((anime, index) => (
          <div
            key={anime.id}
            className="w-[42%] shrink-0 snap-start xs:w-[30%] sm:w-[22%] md:w-[18%] lg:w-[15.2%] xl:w-[calc((100%-128px)/5)]"
          >
            <AnimeCard anime={anime} eager={index < 4} />
          </div>
        ))}
      </div>

      {viewAllTo && (
        <Link
          to={viewAllTo}
          className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-iris-300 transition-colors hover:text-white sm:hidden"
        >
          {viewAllLabel}
        </Link>
      )}
    </section>
  );
}
