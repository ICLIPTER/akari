import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  ChevronRight,
  History,
  Info,
  Menu,
  Search,
  Shuffle,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { SearchBar } from './SearchBar';
import { getKnownAnime } from '@/lib/api';
import { selectContinueWatching, useLibraryStore } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { cn, hashCode } from '@/lib/utils';

const HEADER_FORM_ID = 'akari-header-search';

interface HeaderProps {
  onOpenSidebar: () => void;
}

const squareButton =
  'relative inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-mist-200 transition-colors hover:border-white/15 hover:bg-ink-700 hover:text-white disabled:pointer-events-none disabled:opacity-40';

export function Header({ onOpenSidebar }: HeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const watchlistCount = useLibraryStore((state) => state.watchlist.length);
  const historySize = useLibraryStore((state) => state.history.length);
  const inProgressCount = useLibraryStore((state) => selectContinueWatching(state.history).length);
  const clearLibrary = useLibraryStore((state) => state.clearLibrary);
  const resetNotice = useLibraryStore((state) => state.resetNotice);

  // Close transient menus on navigation.
  useEffect(() => {
    setMobileSearchOpen(false);
    setProfileOpen(false);
    setConfirmClear(false);
  }, [location.pathname, location.search]);

  // Close the profile popover on outside click / Escape.
  useEffect(() => {
    if (!profileOpen) return;
    const handlePointer = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
        setConfirmClear(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        setConfirmClear(false);
      }
    };
    document.addEventListener('mousedown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [profileOpen]);

  const handleRandom = () => {
    const currentId =
      location.pathname.startsWith('/anime/') || location.pathname.startsWith('/watch/')
        ? Number(location.pathname.split('/')[2])
        : null;
    const known = getKnownAnime();
    const filtered = known.filter((anime) => anime.id !== currentId);
    const pool = filtered.length > 0 ? filtered : known;
    const pick = pool[hashCode(`${Date.now()}-${Math.random()}`) % pool.length];
    if (pick) navigate(`/anime/${pick.id}/${pick.slug}`);
  };

  const handleClearLibrary = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    clearLibrary();
    setConfirmClear(false);
    setProfileOpen(false);
    toast('Local library data cleared.', 'info');
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-ink-950/95 backdrop-blur-md">
      <div className="mx-auto grid h-[60px] w-full max-w-[1440px] grid-cols-[1fr_auto] items-center gap-2 px-2.5 lg:grid-cols-[1fr_auto_1fr]">
        {/* Left: menu trigger + brand */}
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={onOpenSidebar} aria-label="Open menu" className={squareButton}>
            <Menu aria-hidden="true" className="h-[18px] w-[18px]" />
          </button>
          <Logo className="ml-0.5" />
        </div>

        {/* Center (desktop): search bar centred on the page, submit + shuffle tucked to its right */}
        <div className="hidden items-center justify-center lg:flex">
          <div className="relative">
            <SearchBar formId={HEADER_FORM_ID} enableShortcut className="w-[463px]" />
            <div className="absolute top-0 left-full ml-2 flex items-center gap-2">
              <button type="submit" form={HEADER_FORM_ID} aria-label="Search" title="Search" className={squareButton}>
                <Search aria-hidden="true" className="h-[17px] w-[17px]" />
              </button>
              <button
                type="button"
                onClick={handleRandom}
                aria-label="Surprise me with a random title"
                title="Surprise me"
                className={squareButton}
              >
                <Shuffle aria-hidden="true" className="h-[17px] w-[17px]" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: mobile search (small screens) + profile */}
        <div className="flex shrink-0 items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((open) => !open)}
            aria-label={mobileSearchOpen ? 'Close search' : 'Open search'}
            aria-expanded={mobileSearchOpen}
            className={cn(squareButton, 'lg:hidden')}
          >
            {mobileSearchOpen ? <X aria-hidden="true" className="h-[18px] w-[18px]" /> : <Search aria-hidden="true" className="h-[18px] w-[18px]" />}
          </button>
          <button
            type="button"
            onClick={handleRandom}
            aria-label="Surprise me with a random title"
            title="Surprise me"
            className={cn(squareButton, 'hidden xs:inline-flex lg:hidden')}
          >
            <Shuffle aria-hidden="true" className="h-[17px] w-[17px]" />
          </button>

          {/* Profile popover */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((open) => !open)}
              aria-label="Profile menu"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              className={cn(squareButton, profileOpen && 'border-iris-400/40 bg-iris-400/10 text-iris-300')}
            >
              <UserRound aria-hidden="true" className="h-[18px] w-[18px]" />
              {watchlistCount > 0 && (
                <span aria-hidden="true" className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-iris-400" />
              )}
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label="Profile menu"
                className="animate-scale-in absolute top-full right-0 z-[70] mt-2 w-[290px] origin-top-right overflow-hidden rounded-lg border border-white/10 bg-ink-900 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)]"
              >
                <div className="border-b border-white/[0.07] px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-iris-300">
                      <UserRound aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-mist-50">Guest explorer</p>
                      <p className="mt-0.5 text-[11px] text-mist-500">Local profile · no account needed</p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-md border border-white/[0.07] bg-ink-800 px-3 py-2">
                      <p className="text-base leading-none font-semibold text-mist-50">{watchlistCount}</p>
                      <p className="mt-1 text-[10px] font-medium tracking-wider text-mist-500 uppercase">In My List</p>
                    </div>
                    <div className="rounded-md border border-white/[0.07] bg-ink-800 px-3 py-2">
                      <p className="text-base leading-none font-semibold text-mist-50">{inProgressCount}</p>
                      <p className="mt-1 text-[10px] font-medium tracking-wider text-mist-500 uppercase">In progress</p>
                    </div>
                  </div>
                </div>

                <div className="p-1.5" role="none">
                  <Link
                    to="/my-list"
                    role="menuitem"
                    className="flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] font-medium text-mist-200 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <Bookmark aria-hidden="true" className="h-4 w-4 text-iris-300" />
                    <span className="flex-1">My List</span>
                    <span className="text-xs text-mist-500">{watchlistCount}</span>
                    <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-mist-500" />
                  </Link>
                  <Link
                    to="/history"
                    role="menuitem"
                    className="flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] font-medium text-mist-200 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <History aria-hidden="true" className="h-4 w-4 text-mint-300" />
                    <span className="flex-1">Watch history</span>
                    <span className="text-xs text-mist-500">{historySize}</span>
                    <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-mist-500" />
                  </Link>
                  <Link
                    to="/about"
                    role="menuitem"
                    className="flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] font-medium text-mist-200 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <Info aria-hidden="true" className="h-4 w-4 text-ember-300" />
                    <span className="flex-1">About Akari</span>
                    <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-mist-500" />
                  </Link>
                </div>

                <div className="border-t border-white/[0.07] p-2">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      resetNotice();
                      setProfileOpen(false);
                      toast('Notices restored to the top of the page.', 'info');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-mist-300 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <Info aria-hidden="true" className="h-3.5 w-3.5" />
                    Show notices again
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleClearLibrary}
                    onBlur={() => setConfirmClear(false)}
                    className={cn(
                      'mt-0.5 flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition',
                      confirmClear
                        ? 'bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
                        : 'text-mist-400 hover:bg-rose-500/10 hover:text-rose-200',
                    )}
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    {confirmClear ? 'Click again to erase list, history & prefs' : 'Clear local library data'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile search panel */}
      {mobileSearchOpen && (
        <div className="animate-fade-in absolute inset-x-0 top-full border-b border-white/[0.07] bg-ink-950 px-2.5 pt-2 pb-3 lg:hidden">
          <div className="flex items-center gap-2">
            <SearchBar
              autoFocus
              onNavigate={() => setMobileSearchOpen(false)}
              enableShortcut={false}
              formId="akari-mobile-search"
              className="min-w-0 flex-1"
            />
            <button type="submit" form="akari-mobile-search" aria-label="Search" className={squareButton}>
              <Search aria-hidden="true" className="h-[17px] w-[17px]" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
