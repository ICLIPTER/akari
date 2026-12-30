import type {
  Anime,
  AnimeFormat,
  AnimeSeason,
  AnimeStatus,
  CatalogQuery,
  CatalogSort,
  Character,
  Episode,
  ExternalLink,
  NextAiring,
  RelationRef,
} from '@/types/anime';
import type { RawDate, RawMedia, RawMediaTag, RawPageInfo, RawStreamingEpisode } from './anilistQueries';

/**
 * Pure helpers that translate between AniList GraphQL payloads and Akari's `Anime` model.
 * Nothing in this file touches the network or the DOM, so it is covered directly by unit tests.
 */

export const ANILIST_ENDPOINT = 'https://graphql.anilist.co';

/** AniList's fixed genre list (the same facets the AniList website filters by). */
export const ANILIST_GENRES: readonly string[] = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Ecchi',
  'Fantasy',
  'Horror',
  'Mahou Shoujo',
  'Mecha',
  'Music',
  'Mystery',
  'Psychological',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Supernatural',
  'Thriller',
];

/**
 * Locally curated English-dub availability. AniList does not publish audio-track data, so Akari
 * marks the well-established dubbed catalogue; everything else is treated as subtitled-only.
 * Mirrors `DUBBED_IDS` in scripts/build-catalog.mjs.
 */
export const DUBBED_IDS: readonly number[] = [
  16498, 20958, 99147, 104578, 110277, 101922, 113415, 1535, 21459, 21856, 11061, 21087, 21, 5114, 20954, 21519,
  11757, 20605, 127230, 171627, 21355, 189046, 21507, 20755, 20665, 101759, 154587, 9253, 124194, 195604, 195516,
  189123, 213805, 178083, 206814, 235, 966, 152677, 140842,
];
const DUBBED_SET: ReadonlySet<number> = new Set(DUBBED_IDS);

/** AniList refuses pages deeper than 5000 entries (page 209 at 24 per page). */
export const ANILIST_PAGE_CAP = 5000;

const LIVE_EPISODE_CAP = 60;
const CARD_EPISODE_PREVIEW = 12;
const DEFAULT_DESCRIPTION = 'No synopsis has been published for this title yet.';

export type AniListSort =
  | 'POPULARITY_DESC'
  | 'SCORE_DESC'
  | 'TRENDING_DESC'
  | 'START_DATE_DESC'
  | 'TITLE_ENGLISH'
  | 'SEARCH_MATCH';

const SORT_MAP: Record<CatalogSort, AniListSort> = {
  popularity: 'POPULARITY_DESC',
  score: 'SCORE_DESC',
  trending: 'TRENDING_DESC',
  newest: 'START_DATE_DESC',
  title: 'TITLE_ENGLISH',
};

const FORMAT_VALUES: ReadonlySet<string> = new Set(['TV', 'TV_SHORT', 'MOVIE', 'SPECIAL', 'OVA', 'ONA', 'MUSIC']);
const STATUS_VALUES: ReadonlySet<string> = new Set(['FINISHED', 'RELEASING', 'NOT_YET_RELEASED', 'CANCELLED', 'HIATUS']);
const SEASON_VALUES: ReadonlySet<string> = new Set(['WINTER', 'SPRING', 'SUMMER', 'FALL']);

// ---------------------------------------------------------------------------
// String / date helpers (ported from scripts/build-catalog.mjs)
// ---------------------------------------------------------------------------

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export function cleanText(value: string | null | undefined): string {
  return (value || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function dateToISO(date: RawDate | null | undefined): string | null {
  if (!date || !date.year) return null;
  return `${String(date.year).padStart(4, '0')}-${String(date.month || 1).padStart(2, '0')}-${String(date.day || 1).padStart(2, '0')}`;
}

export function addDaysISO(iso: string | null, days: number): string | null {
  if (!iso) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export interface ParsedStreamingEpisode {
  number: number;
  title: string;
  thumb: string | null;
  url: string | null;
  site: string | null;
}

/** Parses AniList's streamingEpisodes titles ("Episode 12 - Title") into numbered rows. */
export function parseStreamingEpisodes(list: readonly (RawStreamingEpisode | null)[] | null | undefined): ParsedStreamingEpisode[] {
  const out: ParsedStreamingEpisode[] = [];
  const seen = new Set<number>();
  for (const episode of list ?? []) {
    if (!episode) continue;
    const match = /^Episode\s+(\d+)\s*[-–—:]\s*(.+)$/i.exec(episode.title || '');
    if (!match) continue;
    const number = Number(match[1]);
    if (!Number.isFinite(number) || seen.has(number)) continue;
    seen.add(number);
    out.push({
      number,
      title: match[2].trim(),
      thumb: episode.thumbnail || null,
      url: episode.url || null,
      site: episode.site || null,
    });
  }
  return out.sort((a, b) => a.number - b.number);
}

export function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Accepts a numeric AniList id or a slug ending in the id (`attack-on-titan-16498`). */
export function extractAnimeId(idOrSlug: string): number | null {
  const trimmed = safeDecode(idOrSlug).trim();
  if (/^\d+$/.test(trimmed)) {
    const id = Number(trimmed);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
  if (/^-\d+$/.test(trimmed)) return null;
  const suffix = trimmed.match(/-(\d+)$/);
  if (suffix) {
    const id = Number(suffix[1]);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
  return null;
}

/** Converts a slug without an id suffix into words suitable for an AniList title search. */
export function slugToSearchText(idOrSlug: string): string {
  const base = safeDecode(idOrSlug)
    .trim()
    .replace(/-\d+$/, '');
  // A bare numeric id is not a title; callers should resolve ids with `extractAnimeId` instead.
  if (/^\d+$/.test(base)) return '';
  return base.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * The season currently airing according to AniList's calendar (Jan–Mar = Winter, Apr–Jun = Spring,
 * Jul–Sep = Summer, Oct–Dec = Fall). Note this differs from `format.ts#seasonForDate`, which is kept
 * as-is for the bundled snapshot's legacy tests.
 */
export function anilistSeasonForDate(date: Date): AnimeSeason {
  const month = date.getMonth();
  if (month <= 2) return 'WINTER';
  if (month <= 5) return 'SPRING';
  if (month <= 8) return 'SUMMER';
  return 'FALL';
}

// ---------------------------------------------------------------------------
// Query-variable builders
// ---------------------------------------------------------------------------

export interface BrowseVariables {
  page: number;
  perPage: number;
  search?: string;
  genres?: string[];
  year?: number;
  season?: AnimeSeason;
  status?: AnimeStatus;
  format?: AnimeFormat;
  sort: AniListSort[];
  ids?: number[];
}

export function clampPerPage(perPage: number | undefined): number {
  const value = Number.isFinite(perPage) ? Math.floor(perPage as number) : 24;
  return Math.min(50, Math.max(1, value));
}

/** Deepest page AniList accepts for a given page size (page * perPage must stay within 5000 entries). */
export function maxAniListPage(perPage: number): number {
  return Math.max(1, Math.floor(ANILIST_PAGE_CAP / clampPerPage(perPage)));
}

export function toAniListSort(sort: CatalogSort | undefined): AniListSort[] {
  return [SORT_MAP[sort ?? 'popularity'] ?? 'POPULARITY_DESC'];
}

/**
 * Turns a `/search` query into variables for BROWSE_QUERY / BROWSE_PAGE_QUERY.
 * Genres use `genre_in` (AniList ANDs multiple genres), year maps to `seasonYear`, a dub filter maps
 * to the curated `DUBBED_IDS` list and everything is restricted to non-adult anime without music videos.
 */
export function buildBrowseVariables(query: CatalogQuery, overrides: { page?: number; perPage?: number } = {}): BrowseVariables {
  const perPage = clampPerPage(overrides.perPage ?? query.perPage);
  const rawPage = overrides.page ?? query.page ?? 1;
  const page = Math.max(1, Math.floor(Number.isFinite(rawPage) ? rawPage : 1));
  const variables: BrowseVariables = { page, perPage, sort: toAniListSort(query.sort) };

  const search = query.q?.trim().replace(/\s+/g, ' ');
  if (search) variables.search = search;
  if (query.genres && query.genres.length > 0) variables.genres = [...query.genres];
  if (typeof query.year === 'number' && Number.isFinite(query.year)) variables.year = Math.floor(query.year);
  if (query.season) variables.season = query.season;
  if (query.status) variables.status = query.status;
  // `format_not: MUSIC` is baked into the query, so never ask for MUSIC explicitly.
  if (query.format && query.format !== 'MUSIC') variables.format = query.format;
  if (query.audio === 'dub') variables.ids = [...DUBBED_IDS];
  return variables;
}

/** Stable, compact cache key for a browse request (independent of object key order). */
export function browseCacheKey(variables: BrowseVariables): string {
  return JSON.stringify([
    variables.page,
    variables.perPage,
    variables.search ?? '',
    variables.genres ?? [],
    variables.year ?? null,
    variables.season ?? null,
    variables.status ?? null,
    variables.format ?? null,
    variables.sort,
    variables.ids ? 'dub' : 'all',
  ]);
}

// ---------------------------------------------------------------------------
// pageInfo normalisation
// ---------------------------------------------------------------------------

export interface ResolvedPageInfo {
  total: number;
  page: number;
  totalPages: number;
  /** True when AniList capped the count (the real total is at least 5000). */
  capped: boolean;
}

function readTotal(info: RawPageInfo | null | undefined): number {
  const total = info?.total;
  return typeof total === 'number' && Number.isFinite(total) ? Math.max(0, total) : 0;
}

/**
 * Normalises AniList's inconsistent pagination metadata:
 * - AniList caps totals at 5000. Result sets at or above the cap report 5000 on every page and can
 *   only be paged up to `floor(5000 / perPage)` entries.
 * - For search queries, page 1's `total` is unreliable in both directions: an unfiltered browse
 *   reports 5000 on page 1, while "one piece" reports 5000 on page 1 but 39 on page 2 (and page 2
 *   really holds the remaining 15 rows). The `second` probe (page 2's pageInfo, captured in the same
 *   request) carries the real count whenever it is below the cap.
 * - Conversely, some searches over-report on page 2 ("frieren" reports 6 rows on page 1 and 24 total
 *   on page 2, yet page 2 is empty). Taking the smallest uncapped total keeps pagination honest:
 *   never more pages than there are rows to show.
 */
export function resolvePageInfo(
  first: RawPageInfo | null | undefined,
  second: RawPageInfo | null | undefined,
  requestedPage: number,
  perPage: number,
  cap: number = ANILIST_PAGE_CAP,
): ResolvedPageInfo {
  const size = Math.max(1, clampPerPage(perPage));
  const requested = Math.max(1, Math.floor(requestedPage) || 1);
  if (!first) return { total: 0, page: 1, totalPages: 1, capped: false };

  const firstTotal = readTotal(first);
  const secondTotal = readTotal(second);
  const candidates: number[] = [];
  if (firstTotal > 0 && firstTotal < cap) candidates.push(firstTotal);
  if (secondTotal > 0 && secondTotal < cap) candidates.push(secondTotal);

  if (candidates.length > 0) {
    const total = Math.min(...candidates);
    const totalPages = Math.max(1, Math.ceil(total / size));
    return { total, page: Math.min(requested, totalPages), totalPages, capped: false };
  }
  if (firstTotal >= cap || secondTotal >= cap) {
    const totalPages = Math.max(1, Math.floor(cap / size));
    return { total: cap, page: Math.min(requested, totalPages), totalPages, capped: true };
  }
  return { total: 0, page: 1, totalPages: 1, capped: false };
}

// ---------------------------------------------------------------------------
// Media -> Anime mapping
// ---------------------------------------------------------------------------

export interface MapMediaOptions {
  /** Full detail payload: up to 60 episodes, streaming-episode titles, relations and recommendations. */
  detailed?: boolean;
  /** Episodes kept on compact list cards (default 12, ignored when `detailed` is true). */
  previewEpisodes?: number;
  /** Overrides `nextAiringEpisode` (used by schedule entries, whose episode number is authoritative). */
  airing?: NextAiring | null;
}

function normalizeFormat(value: string | null | undefined): AnimeFormat {
  return value && FORMAT_VALUES.has(value) ? (value as AnimeFormat) : 'TV';
}

function normalizeStatus(value: string | null | undefined): AnimeStatus {
  return value && STATUS_VALUES.has(value) ? (value as AnimeStatus) : 'FINISHED';
}

function normalizeSeason(value: string | null | undefined): AnimeSeason | null {
  return value && SEASON_VALUES.has(value) ? (value as AnimeSeason) : null;
}

/**
 * Maps a raw AniList media object onto Akari's `Anime` shape. Returns null for entries Akari never
 * shows (adult titles, non-anime media, missing title or cover art).
 */
export function mapMedia(raw: RawMedia | null | undefined, options: MapMediaOptions = {}): Anime | null {
  if (!raw || typeof raw.id !== 'number' || !Number.isFinite(raw.id)) return null;
  if (raw.isAdult) return null;
  if (raw.type && raw.type !== 'ANIME') return null;

  const title = raw.title?.english?.trim() || raw.title?.romaji?.trim() || raw.title?.native?.trim() || '';
  const cover = raw.coverImage?.extraLarge || raw.coverImage?.large || '';
  if (!title || !cover) return null;

  const format = normalizeFormat(raw.format);
  const status = normalizeStatus(raw.status);
  const season = normalizeSeason(raw.season);
  const description = cleanText(raw.description) || DEFAULT_DESCRIPTION;
  const startDate = dateToISO(raw.startDate);
  const endDate = dateToISO(raw.endDate);

  const nextAiring: NextAiring | null =
    options.airing !== undefined
      ? options.airing
      : raw.nextAiringEpisode &&
          typeof raw.nextAiringEpisode.episode === 'number' &&
          typeof raw.nextAiringEpisode.airingAt === 'number'
        ? { episode: raw.nextAiringEpisode.episode, airingAt: raw.nextAiringEpisode.airingAt }
        : null;

  // ---- Episodes ----
  const episodeLimit = options.detailed
    ? LIVE_EPISODE_CAP
    : Math.max(0, Math.min(LIVE_EPISODE_CAP, Math.floor(options.previewEpisodes ?? CARD_EPISODE_PREVIEW)));
  const realCount = typeof raw.episodes === 'number' && raw.episodes > 0 ? raw.episodes : null;

  let episodes: Episode[] = [];
  let contiguous = false;
  if (options.detailed) {
    const streamed = parseStreamingEpisodes(raw.streamingEpisodes);
    // Trust the public streaming-episode list only when it is a clean 1..N run that fits the
    // title's real episode count. AniList sometimes carries a franchise-wide list on sequels.
    contiguous =
      streamed.length > 0 &&
      streamed[0].number === 1 &&
      streamed.every((episode, index) => episode.number === index + 1) &&
      (realCount == null || streamed.length <= realCount);
    if (contiguous) {
      episodes = streamed.slice(0, episodeLimit).map((episode) => ({
        number: episode.number,
        title: episode.title,
        thumbnail: episode.thumb,
        sourceUrl: episode.url,
        sourceSite: episode.site,
        airedAt: addDaysISO(startDate, (episode.number - 1) * 7),
      }));
    }
  }
  if (episodes.length === 0 && episodeLimit > 0) {
    let count: number;
    if (realCount) count = realCount;
    else if (status === 'RELEASING' && nextAiring) count = Math.max(nextAiring.episode - 1, 1);
    else count = 0;
    count = Math.min(count, episodeLimit);
    for (let n = 1; n <= count; n++) {
      episodes.push({
        number: n,
        title: count === 1 && format === 'MOVIE' ? 'Feature Film' : `Episode ${n}`,
        thumbnail: null,
        sourceUrl: null,
        sourceSite: null,
        airedAt: addDaysISO(startDate, (n - 1) * 7),
      });
    }
  }

  const totalEpisodes =
    realCount || (nextAiring ? Math.max(nextAiring.episode - 1, episodes.length) : episodes.length) || 0;

  // ---- Relations & recommendations (detail payload only, all non-adult titles kept) ----
  const relations: RelationRef[] = [];
  if (options.detailed) {
    const seen = new Set<number>([raw.id]);
    for (const edge of raw.relations?.edges ?? []) {
      const node = edge?.node;
      if (!node || typeof node.id !== 'number' || !edge?.relationType || seen.has(node.id)) continue;
      if (node.isAdult || (node.type && node.type !== 'ANIME')) continue;
      seen.add(node.id);
      relations.push({ id: node.id, relationType: edge.relationType });
    }
  }

  const recommendations: number[] = [];
  if (options.detailed) {
    const seen = new Set<number>([raw.id]);
    for (const rec of raw.recommendations?.nodes ?? []) {
      const recommended = rec?.mediaRecommendation;
      if (!recommended || typeof recommended.id !== 'number' || seen.has(recommended.id)) continue;
      if (recommended.isAdult || (recommended.type && recommended.type !== 'ANIME')) continue;
      seen.add(recommended.id);
      recommendations.push(recommended.id);
    }
  }

  const tags = (raw.tags ?? [])
    .filter((tag): tag is RawMediaTag => Boolean(tag && typeof tag.name === 'string'))
    .filter((tag) => !tag.isMediaSpoiler && !tag.isGeneralSpoiler && (tag.rank ?? 0) >= 55)
    .sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0))
    .slice(0, 8)
    .map((tag) => tag.name as string);

  const externalLinks: ExternalLink[] = [];
  for (const link of raw.externalLinks ?? []) {
    if (!link || !link.url || !link.site) continue;
    externalLinks.push({ site: link.site, url: link.url, type: link.type || 'INFO' });
    if (externalLinks.length >= 6) break;
  }

  const characters: Character[] = [];
  if (options.detailed) {
    for (const character of raw.characters?.nodes ?? []) {
      if (!character || typeof character.id !== 'number') continue;
      characters.push({
        id: character.id,
        name: character.name?.full || 'Unknown',
        image: character.image?.medium || null,
      });
    }
  }

  const trailer = raw.trailer && raw.trailer.site === 'youtube' && raw.trailer.id ? raw.trailer.id : null;
  const slugBase = slugify(title) || 'anime';

  return {
    id: raw.id,
    slug: `${slugBase}-${raw.id}`,
    title,
    romajiTitle: raw.title?.romaji || null,
    nativeTitle: raw.title?.native || null,
    synonyms: (raw.synonyms ?? []).filter((synonym): synonym is string => typeof synonym === 'string').slice(0, 4),
    description,
    cover,
    coverColor: raw.coverImage?.color || '#8b7cf6',
    banner: raw.bannerImage || null,
    genres: (raw.genres ?? []).filter((genre): genre is string => typeof genre === 'string' && genre.length > 0),
    audio: DUBBED_SET.has(raw.id) ? ['sub', 'dub'] : ['sub'],
    tags,
    format,
    status,
    season,
    seasonYear: raw.seasonYear || raw.startDate?.year || null,
    startDate,
    endDate,
    totalEpisodes,
    duration: raw.duration || (format === 'MOVIE' ? 100 : format === 'TV_SHORT' ? 12 : 24),
    score: typeof raw.averageScore === 'number' ? raw.averageScore : null,
    popularity: raw.popularity || 0,
    favourites: raw.favourites || 0,
    trending: raw.trending || 0,
    source: raw.source || null,
    country: raw.countryOfOrigin || 'JP',
    studios: (raw.studios?.nodes ?? []).map((studio) => studio?.name).filter((name): name is string => Boolean(name)),
    trailer,
    externalLinks,
    nextAiring,
    relations,
    recommendations,
    characters,
    episodes,
    episodesAreEstimated: !contiguous,
  };
}

/** Maps a list of raw media objects, dropping entries that cannot be shown. */
export function mapMediaList(
  list: readonly (RawMedia | null | undefined)[] | null | undefined,
  options: MapMediaOptions = {},
): Anime[] {
  const out: Anime[] = [];
  for (const raw of list ?? []) {
    const mapped = mapMedia(raw, options);
    if (mapped) out.push(mapped);
  }
  return out;
}
