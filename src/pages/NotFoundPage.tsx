import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, Compass, Home, Search, SearchX } from 'lucide-react';
import { LogoMark } from '@/components/ui/Logo';
import { buttonClasses } from '@/components/ui/Button';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ALL_ANIME } from '@/lib/api';
import { sortAnime } from '@/lib/filters';

const SUGGESTED = sortAnime(ALL_ANIME, 'trending').slice(0, 5);

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  const location = useLocation();
  const attempted = `${location.pathname}${location.search}`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col px-2.5 py-8 sm:py-14">
      <section className="flex flex-col items-center rounded-lg border border-white/10 bg-ink-900 px-5 py-10 text-center sm:px-10 sm:py-12">
        <div className="flex items-center gap-3" aria-hidden="true">
          <span className="text-[72px] leading-none font-bold tracking-[-0.04em] text-ink-600 sm:text-[96px]">404</span>
          <LogoMark className="h-11 w-11 sm:h-14 sm:w-14" />
        </div>

        <span className="mt-5 inline-flex items-center gap-1.5 rounded-md border border-ember-400/25 bg-ember-400/10 px-2.5 py-1 text-[11px] font-medium tracking-[0.14em] text-ember-300 uppercase">
          <SearchX aria-hidden="true" className="h-3.5 w-3.5" />
          Lost in the dark
        </span>
        <h1 className="mt-3.5 text-2xl font-bold tracking-tight text-mist-50 sm:text-[28px]">
          This page isn’t part of the catalogue
        </h1>
        <p className="mt-2.5 max-w-md text-[13.5px] leading-relaxed text-mist-400">
          The page you were looking for doesn’t exist, may have moved, or the address was mistyped. Try one of the paths below
          to get back into the light.
        </p>
        <p className="mt-3 max-w-full truncate rounded-md border border-white/[0.08] bg-ink-800 px-3 py-1.5 font-mono text-[11px] text-mist-400">
          {attempted}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Link to="/" className={buttonClasses({ variant: 'primary', size: 'md' })}>
            <Home aria-hidden="true" className="h-4 w-4" />
            Back to home
          </Link>
          <Link to="/search" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
            <Search aria-hidden="true" className="h-4 w-4" />
            Search titles
          </Link>
          <Link to="/trending" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
            <Compass aria-hidden="true" className="h-4 w-4" />
            Trending
          </Link>
          <Link to="/schedule" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
            <CalendarDays aria-hidden="true" className="h-4 w-4" />
            Schedule
          </Link>
        </div>

        <div className="mt-8 w-full border-t border-white/[0.07] pt-5">
          <p className="text-[11px] font-medium tracking-[0.16em] text-mist-500 uppercase">Or jump into something popular</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {SUGGESTED.map((anime) => (
              <Link
                key={anime.id}
                to={`/anime/${anime.id}/${anime.slug}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-ink-800 px-3 py-1.5 text-xs font-medium text-mist-200 transition-colors hover:border-iris-400/50 hover:bg-iris-400/10 hover:text-white"
              >
                {anime.title}
                <ArrowRight aria-hidden="true" className="h-3 w-3 text-mist-500" />
              </Link>
            ))}
          </div>
        </div>

        <Link
          to="/"
          className="mt-7 inline-flex items-center gap-1.5 text-xs font-medium text-mist-400 transition-colors hover:text-white"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Return to the front page
        </Link>
      </section>
    </div>
  );
}
