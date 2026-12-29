import type { Anime, CatalogQuery, CatalogSort, Paginated } from '@/types/anime';

export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildHaystack(anime: Anime): string {
  return normalizeText(
    [
      anime.title,
      anime.romajiTitle ?? '',
      anime.nativeTitle ?? '',
      ...anime.synonyms,
      ...anime.genres,
      ...anime.tags,
      ...anime.studios,
      anime.seasonYear ?? '',
      anime.startDate?.slice(0, 4) ?? '',
      anime.format,
      anime.format === 'TV_SHORT' ? 'tv short' : '',
      anime.status === 'RELEASING' ? 'airing releasing' : '',
      anime.status === 'FINISHED' ? 'finished completed' : '',
      anime.status === 'NOT_YET_RELEASED' ? 'upcoming' : '',
      anime.audio.includes('dub') ? 'dub dubbed' : 'sub subtitled',
      anime.score ? `${anime.score}` : '',
    ].join(' '),
  );
}

/** Every whitespace-separated token must appear somewhere in the title, synopsis tags, studio, etc. */
export function matchesSearch(anime: Anime, query: string | undefined): boolean {
  const tokens = normalizeText(query ?? '').split(' ').filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = buildHaystack(anime);
  return tokens.every((token) => haystack.includes(token));
}

export function matchesFilters(anime: Anime, query: CatalogQuery): boolean {
  if (query.genres && query.genres.length > 0 && !query.genres.every((g) => anime.genres.includes(g))) return false;
  if (query.year != null) {
    const year = anime.seasonYear ?? (anime.startDate ? Number(anime.startDate.slice(0, 4)) : null);
    if (year !== query.year) return false;
  }
  if (query.season && anime.season !== query.season) return false;
  if (query.status && anime.status !== query.status) return false;
  if (query.format && anime.format !== query.format) return false;
  if (query.audio && !anime.audio.includes(query.audio)) return false;
  return matchesSearch(anime, query.q);
}

export function sortAnime(list: readonly Anime[], sort: CatalogSort = 'popularity'): Anime[] {
  const copy = [...list];
  switch (sort) {
    case 'score':
      copy.sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.popularity - a.popularity);
      break;
    case 'trending':
      copy.sort((a, b) => b.trending - a.trending || b.popularity - a.popularity);
      break;
    case 'newest':
      copy.sort((a, b) => {
        const da = a.startDate ?? `${a.seasonYear ?? 0}-01-01`;
        const db = b.startDate ?? `${b.seasonYear ?? 0}-01-01`;
        return db.localeCompare(da) || b.popularity - a.popularity;
      });
      break;
    case 'title':
      copy.sort((a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }));
      break;
    case 'popularity':
    default:
      copy.sort((a, b) => b.popularity - a.popularity);
  }
  return copy;
}

export function queryCatalog(list: readonly Anime[], query: CatalogQuery = {}): Paginated<Anime> {
  const perPage = Math.max(1, Math.floor(query.perPage ?? 24));
  const filtered = sortAnime(
    list.filter((anime) => matchesFilters(anime, query)),
    query.sort ?? 'popularity',
  );
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, Math.floor(query.page ?? 1)), totalPages);
  const start = (page - 1) * perPage;
  return {
    items: filtered.slice(start, start + perPage),
    total,
    page,
    perPage,
    totalPages,
  };
}

export function suggestAnime(list: readonly Anime[], query: string, limit = 6): Anime[] {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  return sortAnime(
    list.filter((anime) => matchesSearch(anime, trimmed)),
    'popularity',
  ).slice(0, limit);
}

export function getYears(list: readonly Anime[]): number[] {
  const years = new Set<number>();
  for (const anime of list) {
    const year = anime.seasonYear ?? (anime.startDate ? Number(anime.startDate.slice(0, 4)) : null);
    if (year) years.add(year);
  }
  return [...years].sort((a, b) => b - a);
}

export function getGenreCounts(list: readonly Anime[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const anime of list) {
    for (const genre of anime.genres) counts.set(genre, (counts.get(genre) ?? 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Recommendations for a title: curated AniList recommendation ids first (when they exist in the
 * catalogue), then filled with titles that share genres, weighted by score and popularity.
 */
export function fillRecommendations(target: Anime, list: readonly Anime[], limit = 6): Anime[] {
  const byId = new Map(list.map((a) => [a.id, a]));
  const picked: Anime[] = [];
  const seen = new Set<number>([target.id]);
  for (const id of target.recommendations) {
    const anime = byId.get(id);
    if (anime && !seen.has(id)) {
      picked.push(anime);
      seen.add(id);
    }
    if (picked.length >= limit) return picked;
  }
  const scored = list
    .filter((a) => !seen.has(a.id))
    .map((a) => {
      const shared = a.genres.filter((g) => target.genres.includes(g)).length;
      const formatBonus = a.format === target.format ? 4 : 0;
      const recency = a.seasonYear ? Math.max(0, 6 - Math.abs((target.seasonYear ?? 2020) - a.seasonYear)) : 0;
      return { anime: a, score: shared * 14 + formatBonus + recency + (a.score ?? 60) * 0.25 + Math.log10(a.popularity + 10) * 2 };
    })
    .sort((x, y) => y.score - x.score);
  for (const { anime } of scored) {
    if (picked.length >= limit) break;
    picked.push(anime);
  }
  return picked;
}

export function uniqueById(list: readonly Anime[]): Anime[] {
  const seen = new Set<number>();
  return list.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
}
