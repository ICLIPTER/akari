import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Clock, CornerDownLeft, LoaderCircle, Search, SearchX, TrendingUp, X } from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSuggestions } from '@/hooks/useCatalog';
import { useLibraryStore } from '@/store/useLibraryStore';
import { formatYear, statusLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

interface SearchBarProps {
  /** Kept for backwards compatibility with hero-style usage. */
  variant?: 'header' | 'hero';
  onNavigate?: () => void;
  autoFocus?: boolean;
  enableShortcut?: boolean;
  className?: string;
  placeholder?: string;
  /** Lets an external square button submit the form (used in the desktop header). */
  formId?: string;
}

export function SearchBar({
  variant = 'header',
  onNavigate,
  autoFocus = false,
  enableShortcut = false,
  className,
  placeholder = 'Search Anime',
  formId,
}: SearchBarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [query, setQuery] = useState(() => (location.pathname === '/search' ? (searchParams.get('q') ?? '') : ''));
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const recentSearches = useLibraryStore((state) => state.recentSearches);
  const addRecentSearch = useLibraryStore((state) => state.addRecentSearch);
  const clearRecentSearches = useLibraryStore((state) => state.clearRecentSearches);

  const debounced = useDebouncedValue(query, 180);
  const trimmedDebounced = debounced.trim();
  const wantsSuggestions = trimmedDebounced.length >= 2;
  const { data: suggestions = [], isFetching, isError } = useSuggestions(debounced);

  // Keep the field in sync with the URL (e.g. back/forward, genre links, logo click, header search).
  const urlQuery = location.pathname === '/search' ? (searchParams.get('q') ?? '') : '';
  useEffect(() => {
    setQuery(urlQuery);
    setOpen(false);
    setActiveIndex(-1);
  }, [location.pathname, urlQuery]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [debounced, open]);

  // Close when clicking outside.
  useEffect(() => {
    const handlePointer = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handlePointer);
    return () => document.removeEventListener('mousedown', handlePointer);
  }, []);

  // ⌘K / Ctrl+K focuses the header search.
  useEffect(() => {
    if (!enableShortcut) return;
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [enableShortcut]);

  const showRecent = open && !wantsSuggestions && query.trim() === '' && recentSearches.length > 0;
  const showSuggestions = open && wantsSuggestions;
  const itemCount = showSuggestions ? suggestions.length : showRecent ? recentSearches.length : 0;
  const dropdownVisible = showRecent || showSuggestions;

  const closeAndBlur = () => {
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
  };

  const goToSearch = (raw: string) => {
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    if (cleaned) addRecentSearch(cleaned);
    closeAndBlur();
    onNavigate?.();
    navigate(cleaned ? `/search?q=${encodeURIComponent(cleaned)}` : '/search');
  };

  const goToAnime = (anime: Anime) => {
    closeAndBlur();
    onNavigate?.();
    navigate(`/anime/${anime.id}/${anime.slug}`);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (showSuggestions && activeIndex >= 0 && suggestions[activeIndex]) {
      goToAnime(suggestions[activeIndex]);
    } else if (showRecent && activeIndex >= 0 && recentSearches[activeIndex]) {
      goToSearch(recentSearches[activeIndex]);
    } else {
      goToSearch(query);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) setOpen(true);
      if (itemCount > 0) setActiveIndex((index) => (index + 1) % itemCount);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (itemCount > 0) setActiveIndex((index) => (index <= 0 ? itemCount - 1 : index - 1));
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  const isHero = variant === 'hero';
  const optionId = (index: number) => `${listboxId}-opt-${index}`;
  const activeDescendant = activeIndex >= 0 && activeIndex < itemCount ? optionId(activeIndex) : undefined;

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <form role="search" id={formId} onSubmit={handleSubmit} className="relative">
        <Search
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-mist-500',
            isHero && 'left-4 h-[18px] w-[18px]',
          )}
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search anime"
          aria-expanded={dropdownVisible}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeDescendant}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          autoFocus={autoFocus}
          value={query}
          placeholder={placeholder}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className={cn(
            'w-full rounded-lg border border-white/10 bg-ink-800 pl-10 text-[13.5px] font-normal text-mist-50 transition-colors outline-none placeholder:text-mist-500 hover:border-white/15 focus:border-iris-400/70 focus:bg-ink-800',
            isHero ? 'h-12 pr-12' : 'h-[42px] pr-16',
          )}
        />

        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setActiveIndex(-1);
              inputRef.current?.focus();
            }}
            className="absolute top-1/2 right-3 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-mist-400 transition hover:bg-white/10 hover:text-white"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        ) : (
          !isHero && (
            <span
              className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 items-center gap-1 text-[11px] font-medium text-mist-500 sm:inline-flex"
              aria-hidden="true"
            >
              <kbd className="rounded border border-white/10 bg-ink-900 px-1.5 py-0.5 font-sans leading-none">⌘</kbd>
              <kbd className="rounded border border-white/10 bg-ink-900 px-1.5 py-0.5 font-sans leading-none">K</kbd>
            </span>
          )
        )}

        {isHero && (
          <button
            type="submit"
            className="absolute top-1/2 right-2 inline-flex h-8 -translate-y-1/2 items-center gap-1.5 rounded-md bg-iris-400 px-3.5 text-xs font-semibold text-ink-950 transition hover:bg-iris-300"
          >
            <Search aria-hidden="true" className="h-3.5 w-3.5" />
            Search
          </button>
        )}
      </form>

      {dropdownVisible && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={showSuggestions ? 'Search suggestions' : 'Recent searches'}
          className="animate-scale-in absolute inset-x-0 top-full z-[60] mt-1.5 min-w-[300px] origin-top overflow-hidden rounded-lg border border-white/10 bg-ink-900 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.95)]"
        >
          {showSuggestions && (
            <>
              <div className="flex items-center justify-between px-3.5 pt-2.5 pb-1.5">
                <span className="text-[10px] font-medium tracking-[0.14em] text-mist-500 uppercase">
                  {isFetching && suggestions.length === 0 ? 'Searching' : 'Top matches'}
                </span>
                {isFetching && suggestions.length > 0 && (
                  <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-iris-400" />
                )}
              </div>

              {suggestions.length === 0 && isFetching && (
                <div className="flex items-center gap-2.5 px-3.5 py-4 text-[13px] text-mist-400">
                  <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin text-iris-400" />
                  Searching AniList…
                </div>
              )}

              {suggestions.length === 0 && !isFetching && (
                <div className="flex flex-col items-center px-4 py-6 text-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-800 text-mist-400">
                    <SearchX aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <p className="mt-2 text-[13px] font-medium text-mist-100">No titles match “{debounced.trim()}”</p>
                  <p className="mt-1 text-[11px] text-mist-500">
                    {isError
                      ? 'Suggestions are unavailable right now — you can still run a full search.'
                      : 'Try another spelling, a full title word, or a genre like “Fantasy”.'}
                  </p>
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => goToSearch(query)}
                    className="mt-3 rounded-md border border-white/10 bg-ink-800 px-3 py-1.5 text-[11px] font-medium text-mist-100 transition hover:border-iris-400/40 hover:bg-iris-400/10"
                  >
                    Search for “{query.trim()}” anyway
                  </button>
                </div>
              )}

              {suggestions.length > 0 && (
                <ul className="px-1.5 pb-1.5">
                  {suggestions.map((anime, index) => {
                    const active = index === activeIndex;
                    return (
                      <li key={anime.id} role="option" id={optionId(index)} aria-selected={active}>
                        <button
                          type="button"
                          tabIndex={-1}
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => goToAnime(anime)}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors',
                            active ? 'bg-iris-400/15' : 'hover:bg-white/[0.05]',
                          )}
                        >
                          <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-ink-800">
                            <LazyImage
                              src={anime.cover}
                              alt=""
                              fallbackColor={anime.coverColor}
                              fallbackLabel={anime.title.slice(0, 1)}
                              className="h-full w-full object-cover"
                            />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-mist-50">{anime.title}</span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-mist-400">
                              <span>{anime.format.replace('_', ' ')}</span>
                              <span>{formatYear(anime.startDate)}</span>
                              <span className={cn(anime.status === 'RELEASING' && 'text-mint-300')}>{statusLabel(anime.status)}</span>
                              <span className="truncate text-mist-500">{anime.genres.slice(0, 2).join(' · ')}</span>
                            </span>
                          </span>
                          {active ? (
                            <CornerDownLeft aria-hidden="true" className="h-4 w-4 shrink-0 text-iris-300" />
                          ) : (
                            <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-mist-500" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                  <li className="mt-1 border-t border-white/[0.07] pt-1.5">
                    <button
                      type="button"
                      tabIndex={-1}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => goToSearch(query)}
                      className="flex w-full items-center justify-between rounded-md px-3 py-2 text-xs font-medium text-iris-300 transition hover:bg-iris-400/10"
                    >
                      <span className="inline-flex items-center gap-2">
                        <TrendingUp aria-hidden="true" className="h-3.5 w-3.5" />
                        See all results for “{debounced.trim()}”
                      </span>
                      <CornerDownLeft aria-hidden="true" className="h-3.5 w-3.5 text-mist-500" />
                    </button>
                  </li>
                </ul>
              )}
            </>
          )}

          {showRecent && (
            <>
              <div className="flex items-center justify-between px-3.5 pt-2.5 pb-1">
                <span className="text-[10px] font-medium tracking-[0.14em] text-mist-500 uppercase">Recent searches</span>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    clearRecentSearches();
                    inputRef.current?.focus();
                  }}
                  className="rounded-md px-2 py-0.5 text-[11px] font-medium text-mist-400 transition hover:bg-white/10 hover:text-white"
                >
                  Clear
                </button>
              </div>
              <ul className="px-1.5 pb-1.5">
                {recentSearches.map((term, index) => {
                  const active = index === activeIndex;
                  return (
                    <li key={term} role="option" id={optionId(index)} aria-selected={active}>
                      <button
                        type="button"
                        tabIndex={-1}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => goToSearch(term)}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-[13px] font-medium transition-colors',
                          active ? 'bg-iris-400/15 text-white' : 'text-mist-200 hover:bg-white/[0.05]',
                        )}
                      >
                        <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-mist-500" />
                        <span className="flex-1 truncate">{term}</span>
                        <CornerDownLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-mist-500" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {!isHero && (
            <div className="hidden items-center gap-3 border-t border-white/[0.07] bg-black/20 px-3.5 py-2 text-[10px] font-medium text-mist-500 sm:flex">
              <span>
                <kbd className="mr-1 rounded border border-white/10 px-1 font-sans">↑</kbd>
                <kbd className="rounded border border-white/10 px-1 font-sans">↓</kbd> navigate
              </span>
              <span>
                <kbd className="mr-1 rounded border border-white/10 px-1 font-sans">Enter</kbd> open
              </span>
              <span>
                <kbd className="rounded border border-white/10 px-1 font-sans">Esc</kbd> close
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
