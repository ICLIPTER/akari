import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BROWSE_STATE,
  browseStateToQuery,
  buildBrowseParams,
  countActiveFilters,
  parseBrowseParams,
  type BrowseState,
} from '@/lib/searchParams';
import { PAGE_SIZE } from '@/lib/constants';

describe('parseBrowseParams', () => {
  it('returns defaults for an empty query string', () => {
    expect(parseBrowseParams(new URLSearchParams())).toEqual(DEFAULT_BROWSE_STATE);
  });

  it('normalises the search text', () => {
    const state = parseBrowseParams(new URLSearchParams({ q: '  attack    on   titan  ' }));
    expect(state.q).toBe('attack on titan');

    const long = parseBrowseParams(new URLSearchParams({ q: 'x'.repeat(120) }));
    expect(long.q).toHaveLength(80);
  });

  it('splits comma-separated genres, deduplicates and respects the allowed list', () => {
    const params = new URLSearchParams();
    params.append('genre', 'Action, Romance');
    params.append('genre', 'Action');
    params.append('genre', 'Not A Genre');
    const state = parseBrowseParams(params, { genres: ['Action', 'Romance', 'Comedy'] });
    expect(state.genres).toEqual(['Action', 'Romance']);

    const unfiltered = parseBrowseParams(params);
    expect(unfiltered.genres).toEqual(['Action', 'Romance', 'Not A Genre']);
  });

  it('accepts only known enum values', () => {
    const state = parseBrowseParams(
      new URLSearchParams({ format: 'MOVIE', status: 'RELEASING', audio: 'dub', sort: 'score' }),
    );
    expect(state.format).toBe('MOVIE');
    expect(state.status).toBe('RELEASING');
    expect(state.audio).toBe('dub');
    expect(state.sort).toBe('score');

    const invalid = parseBrowseParams(
      new URLSearchParams({ format: 'PODCAST', status: 'BOGUS', audio: 'spanish', sort: 'random' }),
    );
    expect(invalid.format).toBeNull();
    expect(invalid.status).toBeNull();
    expect(invalid.audio).toBeNull();
    expect(invalid.sort).toBe(DEFAULT_BROWSE_STATE.sort);
  });

  it('validates years as four digits and against the allowed list', () => {
    expect(parseBrowseParams(new URLSearchParams({ year: '2026' })).year).toBe(2026);
    expect(parseBrowseParams(new URLSearchParams({ year: '26' })).year).toBeNull();
    expect(parseBrowseParams(new URLSearchParams({ year: 'abcd' })).year).toBeNull();
    expect(parseBrowseParams(new URLSearchParams({ year: '2026' }), { years: [2024, 2025] }).year).toBeNull();
    expect(parseBrowseParams(new URLSearchParams({ year: '2025' }), { years: [2024, 2025] }).year).toBe(2025);
  });

  it('parses pages defensively', () => {
    expect(parseBrowseParams(new URLSearchParams({ page: '3' })).page).toBe(3);
    expect(parseBrowseParams(new URLSearchParams({ page: '2.9' })).page).toBe(2);
    expect(parseBrowseParams(new URLSearchParams({ page: '0' })).page).toBe(1);
    expect(parseBrowseParams(new URLSearchParams({ page: '-4' })).page).toBe(1);
    expect(parseBrowseParams(new URLSearchParams({ page: 'abc' })).page).toBe(1);
  });
});

describe('buildBrowseParams', () => {
  it('omits default values', () => {
    expect(buildBrowseParams(DEFAULT_BROWSE_STATE).toString()).toBe('');
    const defaultsWithWhitespace: BrowseState = { ...DEFAULT_BROWSE_STATE, q: '   ' };
    expect(buildBrowseParams(defaultsWithWhitespace).toString()).toBe('');
  });

  it('serialises every active facet', () => {
    const state: BrowseState = {
      q: 'action',
      genres: ['Action', 'Fantasy'],
      format: 'TV',
      status: 'RELEASING',
      year: 2026,
      audio: 'dub',
      sort: 'trending',
      page: 2,
    };
    const params = buildBrowseParams(state);
    expect(params.get('q')).toBe('action');
    expect(params.get('genre')).toBe('Action,Fantasy');
    expect(params.get('format')).toBe('TV');
    expect(params.get('status')).toBe('RELEASING');
    expect(params.get('year')).toBe('2026');
    expect(params.get('audio')).toBe('dub');
    expect(params.get('sort')).toBe('trending');
    expect(params.get('page')).toBe('2');
    expect(parseBrowseParams(params)).toEqual(state);
  });

  it('trims the query when serialising', () => {
    const params = buildBrowseParams({ ...DEFAULT_BROWSE_STATE, q: '  frieren  ' });
    expect(params.get('q')).toBe('frieren');
  });
});

describe('browseStateToQuery', () => {
  it('maps state into the catalogue query contract', () => {
    const state: BrowseState = {
      q: '',
      genres: ['Action'],
      format: null,
      status: 'FINISHED',
      year: 2024,
      audio: 'sub',
      sort: 'newest',
      page: 2,
    };
    expect(browseStateToQuery(state)).toEqual({
      q: undefined,
      genres: ['Action'],
      format: null,
      status: 'FINISHED',
      year: 2024,
      audio: 'sub',
      sort: 'newest',
      page: 2,
      perPage: PAGE_SIZE,
    });
  });
});

describe('countActiveFilters', () => {
  it('counts every facet but not the text query or sort', () => {
    expect(countActiveFilters(DEFAULT_BROWSE_STATE)).toBe(0);
    expect(
      countActiveFilters({
        ...DEFAULT_BROWSE_STATE,
        q: 'ignored',
        sort: 'score',
      }),
    ).toBe(0);
    expect(
      countActiveFilters({
        ...DEFAULT_BROWSE_STATE,
        genres: ['Action', 'Fantasy'],
        format: 'TV',
        status: 'RELEASING',
        year: 2026,
        audio: 'dub',
      }),
    ).toBe(6);
  });
});
