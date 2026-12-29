import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchAnimeByIds,
  fetchAnimeDetail,
  fetchHomeData,
  fetchScheduleData,
  fetchSearch,
  fetchSeasonalAnime,
  fetchSuggestions,
} from '@/lib/api';
import { queryKeys } from '@/lib/queryClient';
import type { AnimeSeason, CatalogQuery } from '@/types/anime';

export function useHomeData() {
  return useQuery({
    queryKey: queryKeys.home,
    queryFn: ({ signal }) => fetchHomeData(signal),
  });
}

export function useSeasonalAnime(season: AnimeSeason, year: number) {
  return useQuery({
    queryKey: queryKeys.seasonal(season, year),
    queryFn: ({ signal }) => fetchSeasonalAnime(season, year, signal),
    placeholderData: keepPreviousData,
  });
}

export function useSearchAnime(query: CatalogQuery) {
  return useQuery({
    queryKey: queryKeys.search(query),
    queryFn: ({ signal }) => fetchSearch(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAnimeDetail(idOrSlug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.detail(idOrSlug ?? ''),
    queryFn: ({ signal }) => fetchAnimeDetail(idOrSlug as string, signal),
    enabled: Boolean(idOrSlug),
  });
}

export function useScheduleData() {
  return useQuery({
    queryKey: queryKeys.schedule,
    queryFn: ({ signal }) => fetchScheduleData(signal),
  });
}

export function useSuggestions(query: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: queryKeys.suggestions(trimmed.toLowerCase()),
    queryFn: ({ signal }) => fetchSuggestions(trimmed, signal),
    enabled: trimmed.length >= 2,
    staleTime: 1000 * 60 * 10,
  });
}

/**
 * Hydrates saved library ids (watchlist, history, continue watching). Ids already in the snapshot
 * or the live registry resolve instantly; anything else is fetched from AniList in batches of 50.
 */
export function useAnimeByIds(ids: readonly number[]) {
  const key = [...new Set(ids.filter((id) => Number.isSafeInteger(id) && id > 0))].sort((a, b) => a - b);
  return useQuery({
    queryKey: queryKeys.byIds(key),
    queryFn: ({ signal }) => fetchAnimeByIds(key, signal),
    enabled: key.length > 0,
    staleTime: 1000 * 60 * 10,
  });
}
