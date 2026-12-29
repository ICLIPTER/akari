import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AudioTrack } from '@/types/anime';
import { STORAGE_KEY } from '@/lib/constants';

export interface WatchlistEntry {
  animeId: number;
  addedAt: number;
}

export interface HistoryEntry {
  animeId: number;
  episodeNumber: number;
  progress: number;
  duration: number;
  audio: AudioTrack;
  updatedAt: number;
  completed: boolean;
}

export interface Preferences {
  autoplay: boolean;
  autoNext: boolean;
  hideSpoilers: boolean;
  preferredAudio: AudioTrack;
  volume: number;
  muted: boolean;
}

interface LibraryState {
  watchlist: WatchlistEntry[];
  history: HistoryEntry[];
  recentSearches: string[];
  preferences: Preferences;
  noticeDismissed: boolean;
  demoNoticeDismissed: boolean;
  guideNoticeDismissed: boolean;
  toggleWatchlist: (animeId: number) => boolean;
  removeFromWatchlist: (animeId: number) => void;
  recordProgress: (entry: Omit<HistoryEntry, 'updatedAt' | 'completed'> & { completed?: boolean }) => void;
  markCompleted: (animeId: number, episodeNumber: number, audio: AudioTrack) => void;
  removeHistoryEntry: (animeId: number, episodeNumber: number) => void;
  removeAnimeHistory: (animeId: number) => void;
  clearHistory: () => void;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  setPreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  dismissNotice: () => void;
  dismissDemoNotice: () => void;
  dismissGuideNotice: () => void;
  resetNotice: () => void;
  clearLibrary: () => void;
}

const MAX_HISTORY = 80;
const MAX_RECENT_SEARCHES = 6;

export const defaultPreferences: Preferences = {
  autoplay: false,
  autoNext: true,
  hideSpoilers: false,
  preferredAudio: 'sub',
  volume: 0.8,
  muted: false,
};

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      watchlist: [],
      history: [],
      recentSearches: [],
      preferences: { ...defaultPreferences },
      noticeDismissed: false,
      demoNoticeDismissed: false,
      guideNoticeDismissed: false,

      toggleWatchlist: (animeId) => {
        const exists = get().watchlist.some((e) => e.animeId === animeId);
        if (exists) {
          set({ watchlist: get().watchlist.filter((e) => e.animeId !== animeId) });
          return false;
        }
        set({ watchlist: [{ animeId, addedAt: Date.now() }, ...get().watchlist] });
        return true;
      },

      removeFromWatchlist: (animeId) => set({ watchlist: get().watchlist.filter((e) => e.animeId !== animeId) }),

      recordProgress: ({ animeId, episodeNumber, progress, duration, audio, completed }) => {
        const now = Date.now();
        const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
        const safeProgress = Number.isFinite(progress) && progress > 0 ? progress : 0;
        const isCompleted = completed ?? (safeDuration > 0 && safeProgress >= safeDuration - 8);
        const rest = get().history.filter((e) => !(e.animeId === animeId && e.episodeNumber === episodeNumber));
        const next: HistoryEntry[] = [
          {
            animeId,
            episodeNumber,
            progress: Math.min(safeProgress, safeDuration || safeProgress),
            duration: safeDuration,
            audio,
            updatedAt: now,
            completed: isCompleted,
          },
          ...rest,
        ].slice(0, MAX_HISTORY);
        set({ history: next });
      },

      markCompleted: (animeId, episodeNumber, audio) => {
        const existing = get().history.find((e) => e.animeId === animeId && e.episodeNumber === episodeNumber);
        const duration = existing?.duration ?? 0;
        get().recordProgress({
          animeId,
          episodeNumber,
          progress: duration || existing?.progress || 1,
          duration,
          audio,
          completed: true,
        });
      },

      removeHistoryEntry: (animeId, episodeNumber) =>
        set({ history: get().history.filter((e) => !(e.animeId === animeId && e.episodeNumber === episodeNumber)) }),

      removeAnimeHistory: (animeId) => set({ history: get().history.filter((e) => e.animeId !== animeId) }),

      clearHistory: () => set({ history: [] }),

      addRecentSearch: (query) => {
        const cleaned = query.trim().replace(/\s+/g, ' ');
        if (!cleaned) return;
        const lower = cleaned.toLowerCase();
        const rest = get().recentSearches.filter((q) => q.toLowerCase() !== lower);
        set({ recentSearches: [cleaned, ...rest].slice(0, MAX_RECENT_SEARCHES) });
      },

      clearRecentSearches: () => set({ recentSearches: [] }),

      setPreference: (key, value) => set({ preferences: { ...get().preferences, [key]: value } }),

      dismissNotice: () => set({ noticeDismissed: true, demoNoticeDismissed: true, guideNoticeDismissed: true }),
      dismissDemoNotice: () => set({ demoNoticeDismissed: true }),
      dismissGuideNotice: () => set({ guideNoticeDismissed: true }),
      resetNotice: () => set({ noticeDismissed: false, demoNoticeDismissed: false, guideNoticeDismissed: false }),

      clearLibrary: () =>
        set({
          watchlist: [],
          history: [],
          recentSearches: [],
          preferences: { ...defaultPreferences },
        }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      partialize: (state) => ({
        watchlist: state.watchlist,
        history: state.history,
        recentSearches: state.recentSearches,
        preferences: state.preferences,
        noticeDismissed: state.noticeDismissed,
        demoNoticeDismissed: state.demoNoticeDismissed,
        guideNoticeDismissed: state.guideNoticeDismissed,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<LibraryState>;
        return {
          ...current,
          ...p,
          preferences: { ...defaultPreferences, ...(p.preferences ?? {}) },
        };
      },
    },
  ),
);

/** Latest history entry per anime, most recent first. */
export function selectContinueWatching(history: HistoryEntry[]): HistoryEntry[] {
  const seen = new Set<number>();
  const out: HistoryEntry[] = [];
  for (const entry of [...history].sort((a, b) => b.updatedAt - a.updatedAt)) {
    if (seen.has(entry.animeId)) continue;
    seen.add(entry.animeId);
    out.push(entry);
  }
  return out;
}
