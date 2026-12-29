import { QueryClient } from '@tanstack/react-query';

/**
 * Shared query client. Reads are served live from AniList (with a short-lived response cache inside
 * `anilist.ts`) and fall back to the bundled snapshot when the network is unavailable, so results
 * are stable enough to keep generous stale times and avoid refetch flicker while navigating.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

export const queryKeys = {
  home: ['catalog', 'home'] as const,
  seasonal: (season: string, year: number) => ['catalog', 'seasonal', season, year] as const,
  schedule: ['catalog', 'schedule'] as const,
  search: (params: unknown) => ['catalog', 'search', params] as const,
  detail: (idOrSlug: string) => ['catalog', 'detail', idOrSlug] as const,
  suggestions: (query: string) => ['catalog', 'suggestions', query] as const,
  byIds: (ids: readonly number[]) => ['catalog', 'byIds', ids] as const,
};
