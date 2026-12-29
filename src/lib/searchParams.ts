import type { AnimeFormat, AnimeStatus, AudioTrack, CatalogQuery, CatalogSort } from '@/types/anime';
import { AUDIO_OPTIONS, FORMAT_OPTIONS, PAGE_SIZE, SORT_OPTIONS, STATUS_OPTIONS } from './constants';

export interface BrowseState {
  q: string;
  genres: string[];
  format: AnimeFormat | null;
  status: AnimeStatus | null;
  year: number | null;
  audio: AudioTrack | null;
  sort: CatalogSort;
  page: number;
}

export const DEFAULT_BROWSE_STATE: BrowseState = {
  q: '',
  genres: [],
  format: null,
  status: null,
  year: null,
  audio: null,
  sort: 'popularity',
  page: 1,
};

export interface BrowseParamOptions {
  /** When provided, unknown genres are ignored. */
  genres?: readonly string[];
  /** When provided, years outside the available catalogue years are ignored. */
  years?: readonly number[];
}

const SORT_VALUES = new Set<string>(SORT_OPTIONS.map((option) => option.value));
const STATUS_VALUES = new Set<string>(STATUS_OPTIONS.map((option) => option.value));
const FORMAT_VALUES = new Set<string>(FORMAT_OPTIONS.map((option) => option.value));
const AUDIO_VALUES = new Set<string>(AUDIO_OPTIONS.map((option) => option.value));

/** Parses `/search` query-string parameters into a validated, fully-populated browse state. */
export function parseBrowseParams(params: URLSearchParams, options: BrowseParamOptions = {}): BrowseState {
  const q = (params.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);

  const rawGenres = params
    .getAll('genre')
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter(Boolean);
  const allowedGenres = options.genres ? new Set(options.genres) : null;
  const genres = [...new Set(rawGenres)].filter((genre) => !allowedGenres || allowedGenres.has(genre));

  const rawFormat = params.get('format');
  const format = rawFormat && FORMAT_VALUES.has(rawFormat) ? (rawFormat as AnimeFormat) : null;

  const rawStatus = params.get('status');
  const status = rawStatus && STATUS_VALUES.has(rawStatus) ? (rawStatus as AnimeStatus) : null;

  const rawAudio = params.get('audio');
  const audio = rawAudio && AUDIO_VALUES.has(rawAudio) ? (rawAudio as AudioTrack) : null;

  let year: number | null = null;
  const rawYear = params.get('year');
  if (rawYear && /^\d{4}$/.test(rawYear)) {
    const parsedYear = Number(rawYear);
    const years = options.years;
    if (!years || years.includes(parsedYear)) year = parsedYear;
  }

  const rawSort = params.get('sort');
  const sort = rawSort && SORT_VALUES.has(rawSort) ? (rawSort as CatalogSort) : DEFAULT_BROWSE_STATE.sort;

  const rawPage = Number(params.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  return { q, genres, format, status, year, audio, sort, page };
}

/** Serialises browse state back into clean, shareable query parameters (defaults omitted). */
export function buildBrowseParams(state: BrowseState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.genres.length > 0) params.set('genre', state.genres.join(','));
  if (state.format) params.set('format', state.format);
  if (state.status) params.set('status', state.status);
  if (state.year != null) params.set('year', String(state.year));
  if (state.audio) params.set('audio', state.audio);
  if (state.sort !== DEFAULT_BROWSE_STATE.sort) params.set('sort', state.sort);
  if (state.page > 1) params.set('page', String(state.page));
  return params;
}

export function browseStateToQuery(state: BrowseState): CatalogQuery {
  return {
    q: state.q || undefined,
    genres: state.genres,
    format: state.format,
    status: state.status,
    year: state.year,
    audio: state.audio,
    sort: state.sort,
    page: state.page,
    perPage: PAGE_SIZE,
  };
}

/** Number of active filter facets (the search text is reported separately). */
export function countActiveFilters(state: BrowseState): number {
  return (
    state.genres.length +
    (state.format ? 1 : 0) +
    (state.status ? 1 : 0) +
    (state.year != null ? 1 : 0) +
    (state.audio ? 1 : 0)
  );
}
