import { describe, expect, it } from 'vitest';
import type { Anime } from '@/types/anime';
import {
  fillRecommendations,
  getGenreCounts,
  getYears,
  matchesFilters,
  matchesSearch,
  normalizeText,
  queryCatalog,
  sortAnime,
  suggestAnime,
  uniqueById,
} from '@/lib/filters';
import { ALL_ANIME } from '@/lib/api';

function makeAnime(overrides: Partial<Anime> & { id: number; title: string }): Anime {
  const { id, title, ...rest } = overrides;
  return {
    id,
    slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${id}`,
    title,
    romajiTitle: null,
    nativeTitle: null,
    synonyms: [],
    description: '',
    cover: '',
    coverColor: '#8b7cf6',
    banner: null,
    genres: [],
    audio: ['sub'],
    tags: [],
    format: 'TV',
    status: 'FINISHED',
    season: null,
    seasonYear: null,
    startDate: null,
    endDate: null,
    totalEpisodes: 12,
    duration: 24,
    score: null,
    popularity: 0,
    favourites: 0,
    trending: 0,
    source: null,
    country: 'JP',
    studios: [],
    trailer: null,
    externalLinks: [],
    nextAiring: null,
    relations: [],
    recommendations: [],
    characters: [],
    episodes: [],
    episodesAreEstimated: false,
    ...rest,
  };
}

const SAMPLE: Anime[] = [
  makeAnime({
    id: 1,
    title: 'Café Moonlight',
    romajiTitle: 'Tsuki no Kissa',
    synonyms: ['Moon Café'],
    genres: ['Romance', 'Slice of Life'],
    tags: ['Iyashikei'],
    studios: ['Studio A'],
    audio: ['sub', 'dub'],
    format: 'TV',
    status: 'FINISHED',
    season: 'SPRING',
    seasonYear: 2024,
    startDate: '2024-04-06',
    score: 86,
    popularity: 120000,
    trending: 40,
    recommendations: [2],
  }),
  makeAnime({
    id: 2,
    title: 'Blade of Dawn',
    romajiTitle: 'Akatsuki no Yaiba',
    genres: ['Action', 'Fantasy'],
    audio: ['sub'],
    format: 'MOVIE',
    status: 'RELEASING',
    season: 'WINTER',
    seasonYear: 2026,
    startDate: '2026-01-10',
    score: 91,
    popularity: 300000,
    trending: 95,
  }),
  makeAnime({
    id: 3,
    title: 'Quiet Harbour',
    genres: ['Slice of Life', 'Drama'],
    studios: ['Studio A'],
    audio: ['dub'],
    format: 'ONA',
    status: 'FINISHED',
    season: 'FALL',
    seasonYear: 2024,
    startDate: '2024-10-02',
    score: null,
    popularity: 50000,
    trending: 10,
  }),
  makeAnime({
    id: 4,
    title: 'Starfall Academy',
    genres: ['Action', 'Fantasy', 'Romance'],
    audio: ['sub', 'dub'],
    format: 'TV',
    status: 'NOT_YET_RELEASED',
    season: 'SPRING',
    seasonYear: 2027,
    startDate: null,
    score: 78,
    popularity: 80000,
    trending: 60,
  }),
];

describe('normalizeText', () => {
  it('lowercases, strips diacritics and collapses punctuation', () => {
    expect(normalizeText('  Café   Moonlight!! ')).toBe('cafe moonlight');
    expect(normalizeText('Re:ZERO - Starting Life')).toBe('re zero starting life');
    expect(normalizeText('')).toBe('');
  });
});

describe('matchesSearch', () => {
  it('matches every token across different fields', () => {
    expect(matchesSearch(SAMPLE[0], 'cafe romance')).toBe(true);
    expect(matchesSearch(SAMPLE[0], 'studio a iyashikei')).toBe(true);
    expect(matchesSearch(SAMPLE[0], 'tsuki')).toBe(true);
    expect(matchesSearch(SAMPLE[0], 'moon cafe')).toBe(true);
    expect(matchesSearch(SAMPLE[0], 'blade')).toBe(false);
  });

  it('treats empty queries as a match', () => {
    expect(matchesSearch(SAMPLE[1], '')).toBe(true);
    expect(matchesSearch(SAMPLE[1], '   ')).toBe(true);
    expect(matchesSearch(SAMPLE[1], undefined)).toBe(true);
  });

  it('matches derived status and audio keywords', () => {
    expect(matchesSearch(SAMPLE[1], 'airing')).toBe(true);
    expect(matchesSearch(SAMPLE[0], 'dubbed')).toBe(true);
    expect(matchesSearch(SAMPLE[2], 'sub subtitled')).toBe(false);
  });
});

describe('matchesFilters', () => {
  it('requires all requested genres', () => {
    expect(matchesFilters(SAMPLE[0], { genres: ['Romance'] })).toBe(true);
    expect(matchesFilters(SAMPLE[0], { genres: ['Romance', 'Slice of Life'] })).toBe(true);
    expect(matchesFilters(SAMPLE[0], { genres: ['Romance', 'Action'] })).toBe(false);
    expect(matchesFilters(SAMPLE[0], { genres: [] })).toBe(true);
  });

  it('filters by year using seasonYear or the start date', () => {
    expect(matchesFilters(SAMPLE[1], { year: 2026 })).toBe(true);
    const withoutSeason = makeAnime({ id: 9, title: 'No Season', startDate: '2019-07-01' });
    expect(matchesFilters(withoutSeason, { year: 2019 })).toBe(true);
    expect(matchesFilters(withoutSeason, { year: 2020 })).toBe(false);
    expect(matchesFilters(SAMPLE[3], { year: 2027 })).toBe(true);
  });

  it('filters by season, status, format and audio availability', () => {
    expect(matchesFilters(SAMPLE[0], { season: 'SPRING', status: 'FINISHED', format: 'TV', audio: 'dub' })).toBe(true);
    expect(matchesFilters(SAMPLE[0], { audio: 'dub' })).toBe(true);
    expect(matchesFilters(SAMPLE[1], { audio: 'dub' })).toBe(false);
    expect(matchesFilters(SAMPLE[2], { audio: 'sub' })).toBe(false);
    expect(matchesFilters(SAMPLE[1], { format: 'TV' })).toBe(false);
    expect(matchesFilters(SAMPLE[1], { status: 'FINISHED' })).toBe(false);
    expect(matchesFilters(SAMPLE[1], { season: 'SPRING' })).toBe(false);
  });

  it('combines filters with the text query', () => {
    expect(matchesFilters(SAMPLE[0], { q: 'moon', genres: ['Romance'], audio: 'dub' })).toBe(true);
    expect(matchesFilters(SAMPLE[0], { q: 'blade', genres: ['Romance'] })).toBe(false);
  });
});

describe('sortAnime', () => {
  it('does not mutate the input array', () => {
    const input = [...SAMPLE];
    const output = sortAnime(input, 'score');
    expect(input.map((a) => a.id)).toEqual([1, 2, 3, 4]);
    expect(output).not.toBe(input);
  });

  it('sorts by score descending with missing scores last', () => {
    expect(sortAnime(SAMPLE, 'score').map((a) => a.id)).toEqual([2, 1, 4, 3]);
  });

  it('sorts by popularity, trending and newest', () => {
    expect(sortAnime(SAMPLE, 'popularity').map((a) => a.id)).toEqual([2, 1, 4, 3]);
    expect(sortAnime(SAMPLE).map((a) => a.id)).toEqual([2, 1, 4, 3]);
    expect(sortAnime(SAMPLE, 'trending').map((a) => a.id)).toEqual([2, 4, 1, 3]);
    // Missing startDate falls back to `${seasonYear}-01-01`, so 2027-01-01 beats 2026-01-10.
    expect(sortAnime(SAMPLE, 'newest').map((a) => a.id)).toEqual([4, 2, 3, 1]);
  });

  it('sorts titles alphabetically ignoring case', () => {
    const list = [makeAnime({ id: 1, title: 'zeta' }), makeAnime({ id: 2, title: 'Alpha' }), makeAnime({ id: 3, title: 'beta' })];
    expect(sortAnime(list, 'title').map((a) => a.title)).toEqual(['Alpha', 'beta', 'zeta']);
  });
});

describe('queryCatalog', () => {
  it('filters, sorts and paginates', () => {
    const page1 = queryCatalog(SAMPLE, { perPage: 2, sort: 'score', page: 1 });
    expect(page1.total).toBe(4);
    expect(page1.totalPages).toBe(2);
    expect(page1.page).toBe(1);
    expect(page1.items.map((a) => a.id)).toEqual([2, 1]);

    const page2 = queryCatalog(SAMPLE, { perPage: 2, sort: 'score', page: 2 });
    expect(page2.items.map((a) => a.id)).toEqual([4, 3]);
  });

  it('clamps out-of-range pages and floors perPage', () => {
    const result = queryCatalog(SAMPLE, { perPage: 2, page: 99 });
    expect(result.page).toBe(2);
    expect(result.totalPages).toBe(2);
    expect(result.items).toHaveLength(2);

    const low = queryCatalog(SAMPLE, { page: -5, perPage: 0 });
    expect(low.page).toBe(1);
    expect(low.perPage).toBe(1);
    expect(low.items).toHaveLength(1);
    expect(low.totalPages).toBe(4);
  });

  it('returns an empty page 1 when nothing matches', () => {
    const result = queryCatalog(SAMPLE, { q: 'nothing-matches-this', perPage: 10 });
    expect(result.total).toBe(0);
    expect(result.totalPages).toBe(1);
    expect(result.page).toBe(1);
    expect(result.items).toEqual([]);
  });

  it('applies genre, audio, format and year filters together', () => {
    const result = queryCatalog(SAMPLE, { genres: ['Romance'], audio: 'dub', year: 2024, format: 'TV' });
    expect(result.items.map((a) => a.id)).toEqual([1]);
  });
});

describe('suggestAnime', () => {
  it('requires at least two characters', () => {
    expect(suggestAnime(SAMPLE, '')).toEqual([]);
    expect(suggestAnime(SAMPLE, 'b')).toEqual([]);
    expect(suggestAnime(SAMPLE, '  b ')).toEqual([]);
  });

  it('returns popular matches up to the limit', () => {
    expect(suggestAnime(SAMPLE, 'bl').map((a) => a.id)).toEqual([2]);
    expect(suggestAnime(SAMPLE, 'a', 10)).toEqual([]);
    expect(suggestAnime(SAMPLE, 'fa', 1).map((a) => a.id)).toEqual([2]);
    expect(suggestAnime(SAMPLE, 'fa', 5).map((a) => a.id)).toEqual([2, 4]);
  });
});

describe('catalogue helpers', () => {
  it('collects years newest first from seasonYear or startDate', () => {
    expect(getYears([...SAMPLE, makeAnime({ id: 8, title: 'Fallback', startDate: '2018-05-01' })])).toEqual([
      2027, 2026, 2024, 2018,
    ]);
  });

  it('counts genres and sorts them alphabetically', () => {
    expect(getGenreCounts(SAMPLE)).toEqual([
      { name: 'Action', count: 2 },
      { name: 'Drama', count: 1 },
      { name: 'Fantasy', count: 2 },
      { name: 'Romance', count: 2 },
      { name: 'Slice of Life', count: 2 },
    ]);
  });

  it('deduplicates by id while preserving order', () => {
    expect(uniqueById([SAMPLE[1], SAMPLE[0], SAMPLE[1], SAMPLE[2]]).map((a) => a.id)).toEqual([2, 1, 3]);
  });
});

describe('fillRecommendations', () => {
  it('prefers curated recommendation ids and never includes the target', () => {
    const picks = fillRecommendations(SAMPLE[0], SAMPLE, 2);
    expect(picks[0].id).toBe(2);
    expect(picks).toHaveLength(2);
    expect(picks.every((a) => a.id !== 1)).toBe(true);
    expect(new Set(picks.map((a) => a.id)).size).toBe(picks.length);
  });

  it('ignores curated ids missing from the catalogue and fills by similarity', () => {
    const target = makeAnime({ id: 99, title: 'Target', genres: ['Action'], recommendations: [12345], seasonYear: 2025 });
    const picks = fillRecommendations(target, [...SAMPLE, target], 3);
    expect(picks).toHaveLength(3);
    expect(picks.map((a) => a.id)).not.toContain(99);
    // Action titles score higher than the non-action ones.
    expect(picks.slice(0, 2).every((a) => a.genres.includes('Action'))).toBe(true);
  });

  it('returns everything available when the catalogue is smaller than the limit', () => {
    expect(fillRecommendations(SAMPLE[0], SAMPLE.slice(0, 2), 10).map((a) => a.id)).toEqual([2]);
  });
});

describe('bundled catalogue', () => {
  it('contains the expected snapshot and realistic search results', () => {
    expect(ALL_ANIME.length).toBeGreaterThanOrEqual(50);
    const attack = queryCatalog(ALL_ANIME, { q: 'attack on titan' });
    expect(attack.total).toBeGreaterThan(0);
    expect(attack.items[0].title.toLowerCase()).toContain('attack on titan');
  });

  it('respects dub filters and genre facets', () => {
    const dubbed = queryCatalog(ALL_ANIME, { audio: 'dub', perPage: 100 });
    expect(dubbed.total).toBeGreaterThan(0);
    expect(dubbed.items.every((a) => a.audio.includes('dub'))).toBe(true);

    const action = queryCatalog(ALL_ANIME, { genres: ['Action'], perPage: 100 });
    expect(action.total).toBeGreaterThan(0);
    expect(action.items.every((a) => a.genres.includes('Action'))).toBe(true);
  });
});
