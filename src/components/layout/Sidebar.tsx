import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Bookmark,
  CalendarDays,
  History,
  Home,
  Info,
  Search,
  TrendingUp,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { selectContinueWatching, useLibraryStore } from '@/store/useLibraryStore';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/trending', label: 'Trending', icon: TrendingUp },
  { to: '/search', label: 'Search & Browse', icon: Search },
  { to: '/schedule', label: 'Schedule', icon: CalendarDays },
];

const LIBRARY_NAV: NavItem[] = [
  { to: '/my-list', label: 'My List', icon: Bookmark },
  { to: '/history', label: 'History', icon: History },
];

const SECONDARY_NAV: NavItem[] = [{ to: '/about', label: 'About', icon: Info }];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const watchlistCount = useLibraryStore((state) => state.watchlist.length);
  const historyCount = useLibraryStore((state) => selectContinueWatching(state.history).length);

  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => closeButtonRef.current?.focus(), 60);
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  // Close when the route changes.
  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);

  if (!open) return null;

  const renderLink = (item: NavItem) => {
    const Icon = item.icon;
    let count: number | undefined;
    if (item.to === '/my-list') count = watchlistCount;
    if (item.to === '/history') count = historyCount;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onClose}
        className={({ isActive }) =>
          cn(
            'group flex h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-medium transition-colors',
            isActive ? 'bg-iris-400/15 text-iris-300' : 'text-mist-200 hover:bg-white/[0.06] hover:text-white',
          )
        }
      >
        {({ isActive }) => (
          <>
            <Icon aria-hidden="true" className={cn('h-[18px] w-[18px] shrink-0', isActive ? 'text-iris-300' : 'text-mist-400 group-hover:text-white')} />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {typeof count === 'number' && count > 0 && (
              <span className="rounded-md bg-white/[0.07] px-2 py-0.5 text-[11px] font-semibold text-mist-200">{count}</span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Site navigation">
      <button
        type="button"
        aria-label="Close navigation"
        onClick={onClose}
        className="absolute inset-0 h-full w-full animate-fade-in cursor-default bg-black/70"
        tabIndex={-1}
      />
      <aside className="animate-slide-in-left absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col border-r border-white/10 bg-ink-900 shadow-2xl">
        <div className="flex h-[60px] items-center justify-between border-b border-white/[0.07] px-3.5">
          <Logo onClick={onClose} />
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-mist-300 transition hover:bg-ink-700 hover:text-white"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-[11px] font-medium tracking-[0.14em] text-mist-500 uppercase">Discover</p>
          <div className="flex flex-col gap-1">{PRIMARY_NAV.map(renderLink)}</div>

          <p className="mt-6 px-3 pb-2 text-[11px] font-medium tracking-[0.14em] text-mist-500 uppercase">Your library</p>
          <div className="flex flex-col gap-1">{LIBRARY_NAV.map(renderLink)}</div>

          <p className="mt-6 px-3 pb-2 text-[11px] font-medium tracking-[0.14em] text-mist-500 uppercase">Akari</p>
          <div className="flex flex-col gap-1">{SECONDARY_NAV.map(renderLink)}</div>
        </nav>

        <div className="border-t border-white/[0.07] p-4">
          <p className="text-[11px] leading-relaxed text-mist-500">
            <span className="font-medium text-mist-300">Akari · Anime, illuminated.</span> Demo playback uses open Blender
            Foundation films. Your list, history and preferences stay in this browser.
          </p>
        </div>
      </aside>
    </div>
  );
}
