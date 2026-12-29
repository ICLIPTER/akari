import { Link } from 'react-router-dom';
import { Command, Search, Sparkles } from 'lucide-react';
import { SearchBar } from '@/components/layout/SearchBar';

const QUICK_SEARCHES = ['Frieren', 'Fantasy', 'Romance', 'MAPPA', '2026', 'Dubbed'];

/** Prominent catalogue search on the home page, backed by the same combobox used in the header. */
export function SearchSpotlight() {
  return (
    <section
      aria-labelledby="search-spotlight-heading"
      className="relative overflow-hidden rounded-[28px] border border-white/8 bg-ink-900/80 px-5 py-9 shadow-card sm:px-10 sm:py-12"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-20 h-72 w-72 rounded-full bg-iris-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -bottom-28 h-72 w-72 rounded-full bg-ember-400/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.7) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse at center, black, transparent 72%)',
        }}
      />

      <div className="relative mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-ember-400/25 bg-ember-400/10 px-3 py-1 text-[11px] font-bold tracking-[0.16em] text-ember-300 uppercase">
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
          Find your next obsession
        </span>
        <h2
          id="search-spotlight-heading"
          className="font-display mt-4 text-2xl font-extrabold tracking-tight text-mist-50 sm:text-4xl"
        >
          What are you in the mood for?
        </h2>
        <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-mist-400 sm:text-[15px]">
          Search by title, genre, studio, year or even a vibe. Start typing and Akari will surface the closest matches as
          you go.
        </p>

        <div className="mt-6">
          <SearchBar variant="hero" placeholder="Try “Frieren”, “MAPPA”, “Fantasy” or “2026”…" />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 text-[11px] font-semibold tracking-wider text-mist-500 uppercase">Popular</span>
          {QUICK_SEARCHES.map((term) => (
            <Link
              key={term}
              to={`/search?q=${encodeURIComponent(term)}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 text-xs font-semibold text-mist-200 transition hover:border-iris-400/50 hover:bg-iris-500/15 hover:text-white"
            >
              <Search aria-hidden="true" className="h-3 w-3 text-mist-500" />
              {term}
            </Link>
          ))}
        </div>

        <p className="mt-5 hidden items-center justify-center gap-1.5 text-[11px] font-medium text-mist-500 sm:flex">
          <Command aria-hidden="true" className="h-3 w-3" />
          Tip: press <kbd className="rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-sans">Ctrl</kbd> +{' '}
          <kbd className="rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-sans">K</kbd> anywhere to jump to
          the header search
        </p>
      </div>
    </section>
  );
}
