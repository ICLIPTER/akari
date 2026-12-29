import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Info, Sparkles, X } from 'lucide-react';
import { Header } from './Header';
import { Footer } from './Footer';
import { Sidebar } from './Sidebar';
import { Toaster } from '@/components/ui/Toaster';
import { useLibraryStore } from '@/store/useLibraryStore';

/** Two flat, Miruro-style notice bars with an inset accent stripe. Each dismissal persists locally. */
function AnnouncementBars() {
  const demoDismissed = useLibraryStore((state) => state.demoNoticeDismissed);
  const guideDismissed = useLibraryStore((state) => state.guideNoticeDismissed);
  const dismissDemo = useLibraryStore((state) => state.dismissDemoNotice);
  const dismissGuide = useLibraryStore((state) => state.dismissGuideNotice);

  if (demoDismissed && guideDismissed) return null;

  return (
    <div className="lights-dim mx-auto flex w-full max-w-[1440px] flex-col gap-2 px-2.5 pt-3">
      {!demoDismissed && (
        <div
          role="note"
          aria-label="Demo playback notice"
          className="notice-bar border-[rgba(67,203,101,0.6)] bg-[rgb(18_36_23)] text-[#c7ecd0]"
        >
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-mint-400" />
          <Info aria-hidden="true" className="ml-1.5 h-4 w-4 shrink-0 text-mint-300" />
          <p className="min-w-0 flex-1 text-[12.5px] leading-snug sm:text-[13px]">
            <span className="font-semibold text-white">Demo streams only.</span> Playback uses openly licensed Blender
            Foundation sample films — never licensed anime streams.{' '}
            <Link to="/about" className="font-semibold text-white underline decoration-mint-400/50 underline-offset-2 hover:text-mint-300">
              How Akari works
            </Link>
          </p>
          <button
            type="button"
            onClick={dismissDemo}
            aria-label="Dismiss demo notice"
            className="shrink-0 rounded-md p-1.5 text-mint-200/70 transition hover:bg-white/10 hover:text-white"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {!guideDismissed && (
        <div
          role="note"
          aria-label="Getting started notice"
          className="notice-bar border-[rgba(245,190,80,0.6)] bg-[rgb(42_35_20)] text-[#f0d9a8]"
        >
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-ember-400" />
          <Sparkles aria-hidden="true" className="ml-1.5 h-4 w-4 shrink-0 text-ember-300" />
          <p className="min-w-0 flex-1 text-[12.5px] leading-snug sm:text-[13px]">
            <span className="font-semibold text-white">Local-first by design.</span> Your list, watch history and
            preferences stay in this browser — no account needed.{' '}
            <Link to="/trending" className="font-semibold text-white underline decoration-ember-400/50 underline-offset-2 hover:text-ember-300">
              Start exploring
            </Link>
          </p>
          <button
            type="button"
            onClick={dismissGuide}
            aria-label="Dismiss getting started notice"
            className="shrink-0 rounded-md p-1.5 text-ember-200/70 transition hover:bg-white/10 hover:text-white"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  // Scroll to the top on route (pathname) changes, but not when only query params change
  // (filters, pagination and episode switches manage their own scroll behaviour).
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-lg bg-iris-400 px-4 py-2 text-sm font-semibold text-ink-950 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <div className="lights-dim">
        <Header onOpenSidebar={() => setSidebarOpen(true)} />
      </div>
      {/* Spacer for the fixed 60px header */}
      <div aria-hidden="true" className="h-[60px] shrink-0" />

      <AnnouncementBars />

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <div className="lights-dim">
        <Footer />
      </div>

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <Toaster />
    </div>
  );
}
