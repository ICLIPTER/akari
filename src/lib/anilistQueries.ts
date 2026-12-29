/**
 * GraphQL documents and raw response shapes for AniList's public API
 * (https://graphql.anilist.co). Only types and strings live here so the module stays
 * side-effect free and easy to unit test.
 */

export const CARD_FRAGMENT = `
fragment Card on Media {
  id
  title { romaji english native }
  description(asHtml: false)
  coverImage { extraLarge large color }
  bannerImage
  genres
  format status season seasonYear episodes duration
  averageScore meanScore popularity favourites trending
  source countryOfOrigin isAdult type
  startDate { year month day }
  endDate { year month day }
  studios(isMain: true) { nodes { name } }
  trailer { id site }
  externalLinks { site url type }
  nextAiringEpisode { episode airingAt }
}`;

/** The media() filter block shared by every paginated browse / list query. */
const MEDIA_ARGS = `
  type: ANIME
  isAdult: false
  format_not: MUSIC
  search: $search
  genre_in: $genres
  seasonYear: $year
  season: $season
  status: $status
  format: $format
  id_in: $ids
  sort: $sort`;

const BROWSE_VARIABLES = `query ($page: Int, $perPage: Int, $search: String, $genres: [String], $year: Int, $season: MediaSeason, $status: MediaStatus, $format: MediaFormat, $sort: [MediaSort], $ids: [Int])`;

/**
 * Page 1 of a browse query. AniList's page-1 `pageInfo.total` is capped at 5000 even when the
 * real result set is much smaller (e.g. "one piece" reports 5000 on page 1 but 39 on page 2), so
 * the first page also asks page 2 for its pageInfo only. See `resolvePageInfo`.
 */
export const BROWSE_QUERY = `${CARD_FRAGMENT}
${BROWSE_VARIABLES} {
  first: Page(page: $page, perPage: $perPage) {
    pageInfo { total currentPage lastPage hasNextPage }
    media(${MEDIA_ARGS}) { ...Card }
  }
  second: Page(page: 2, perPage: $perPage) {
    pageInfo { total currentPage lastPage hasNextPage }
    media(${MEDIA_ARGS}) { id }
  }
}`;

/** Pages 2+ of a browse query: `first.pageInfo.total` is reliable there, so no probe alias is needed. */
export const BROWSE_PAGE_QUERY = `${CARD_FRAGMENT}
${BROWSE_VARIABLES} {
  first: Page(page: $page, perPage: $perPage) {
    pageInfo { total currentPage lastPage hasNextPage }
    media(${MEDIA_ARGS}) { ...Card }
  }
}`;

/** Every home-page shelf in a single round trip (one rate-limit slot). */
export const HOME_QUERY = `${CARD_FRAGMENT}
query ($season: MediaSeason, $year: Int) {
  trending: Page(page: 1, perPage: 14) {
    media(type: ANIME, isAdult: false, format_not: MUSIC, sort: TRENDING_DESC) { ...Card }
  }
  popular: Page(page: 1, perPage: 14) {
    media(type: ANIME, isAdult: false, format_not: MUSIC, sort: POPULARITY_DESC) { ...Card }
  }
  newest: Page(page: 1, perPage: 14) {
    media(type: ANIME, isAdult: false, format_not: MUSIC, season: $season, seasonYear: $year, sort: START_DATE_DESC) { ...Card }
  }
  topRated: Page(page: 1, perPage: 14) {
    media(type: ANIME, isAdult: false, format_not: MUSIC, sort: SCORE_DESC) { ...Card }
  }
  airing: Page(page: 1, perPage: 6) {
    media(type: ANIME, isAdult: false, format_not: MUSIC, status: RELEASING, sort: POPULARITY_DESC) { ...Card }
  }
  movies: Page(page: 1, perPage: 6) {
    media(type: ANIME, isAdult: false, format_not: MUSIC, format: MOVIE, sort: SCORE_DESC) { ...Card }
  }
}`;

/**
 * Seasonal line-up for /trending. The second alias re-runs the same filter with a single sort so
 * its page-2 pageInfo carries the true season size (multi-sort seasonal totals report the 5000 cap).
 */
export const SEASONAL_QUERY = `${CARD_FRAGMENT}
query ($season: MediaSeason, $year: Int) {
  first: Page(page: 1, perPage: 30) {
    pageInfo { total lastPage hasNextPage }
    media(type: ANIME, isAdult: false, format_not: MUSIC, season: $season, seasonYear: $year, sort: [TRENDING_DESC, POPULARITY_DESC]) { ...Card }
  }
  second: Page(page: 2, perPage: 30) {
    pageInfo { total lastPage }
    media(type: ANIME, isAdult: false, format_not: MUSIC, season: $season, seasonYear: $year, sort: [POPULARITY_DESC]) { id }
  }
}`;

/** Two pages (up to 100 entries) of the next 7 days of broadcast schedules, sorted by air time. */
export const SCHEDULE_QUERY = `${CARD_FRAGMENT}
query ($from: Int, $to: Int) {
  first: Page(page: 1, perPage: 50) {
    pageInfo { hasNextPage }
    airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
      episode
      airingAt
      media { ...Card }
    }
  }
  second: Page(page: 2, perPage: 50) {
    pageInfo { hasNextPage }
    airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
      episode
      airingAt
      media { ...Card }
    }
  }
}`;

/** Full detail payload for /anime/:id and /watch/:id. */
export const DETAIL_QUERY = `${CARD_FRAGMENT}
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    ...Card
    synonyms
    tags { name rank isGeneralSpoiler isMediaSpoiler }
    streamingEpisodes { title thumbnail url site }
    relations { edges { relationType node { ...Card } } }
    recommendations(perPage: 18, sort: RATING_DESC) { nodes { mediaRecommendation { ...Card } } }
    characters(perPage: 6, sort: [ROLE, RELEVANCE, ID]) { nodes { id name { full } image { medium } } }
  }
}`;

/** Hydrates saved library ids (watchlist, history) that are not in the snapshot or registry yet. */
export const BY_IDS_QUERY = `${CARD_FRAGMENT}
query ($ids: [Int]) {
  Page(page: 1, perPage: 50) {
    pageInfo { hasNextPage }
    media(type: ANIME, isAdult: false, id_in: $ids) { ...Card }
  }
}`;

/** Type-ahead suggestions, ranked by AniList search relevance. */
export const SUGGESTIONS_QUERY = `${CARD_FRAGMENT}
query ($search: String) {
  Page(page: 1, perPage: 8) {
    media(type: ANIME, isAdult: false, format_not: MUSIC, search: $search, sort: [SEARCH_MATCH]) { ...Card }
  }
}`;

/** Resolves a slug-only URL (no numeric id) to the best matching AniList title. */
export const LOOKUP_QUERY = `${CARD_FRAGMENT}
query ($search: String) {
  Page(page: 1, perPage: 1) {
    media(type: ANIME, isAdult: false, format_not: MUSIC, search: $search) { ...Card }
  }
}`;

// ---------------------------------------------------------------------------
// Raw response shapes (only the fields the mapper reads)
// ---------------------------------------------------------------------------

export interface RawPageInfo {
  total?: number | null;
  currentPage?: number | null;
  lastPage?: number | null;
  hasNextPage?: boolean | null;
}

export interface RawDate {
  year?: number | null;
  month?: number | null;
  day?: number | null;
}

export interface RawMediaTitle {
  romaji?: string | null;
  english?: string | null;
  native?: string | null;
}

export interface RawMediaTag {
  name?: string | null;
  rank?: number | null;
  isGeneralSpoiler?: boolean | null;
  isMediaSpoiler?: boolean | null;
}

export interface RawStreamingEpisode {
  title?: string | null;
  thumbnail?: string | null;
  url?: string | null;
  site?: string | null;
}

export interface RawExternalLink {
  site?: string | null;
  url?: string | null;
  type?: string | null;
}

export interface RawMedia {
  id: number;
  type?: string | null;
  title?: RawMediaTitle | null;
  synonyms?: string[] | null;
  description?: string | null;
  coverImage?: { extraLarge?: string | null; large?: string | null; color?: string | null } | null;
  bannerImage?: string | null;
  genres?: string[] | null;
  tags?: RawMediaTag[] | null;
  format?: string | null;
  status?: string | null;
  season?: string | null;
  seasonYear?: number | null;
  episodes?: number | null;
  duration?: number | null;
  averageScore?: number | null;
  meanScore?: number | null;
  popularity?: number | null;
  favourites?: number | null;
  trending?: number | null;
  source?: string | null;
  countryOfOrigin?: string | null;
  isAdult?: boolean | null;
  startDate?: RawDate | null;
  endDate?: RawDate | null;
  studios?: { nodes?: ({ name?: string | null } | null)[] | null } | null;
  trailer?: { id?: string | null; site?: string | null } | null;
  externalLinks?: (RawExternalLink | null)[] | null;
  streamingEpisodes?: (RawStreamingEpisode | null)[] | null;
  nextAiringEpisode?: { episode?: number | null; airingAt?: number | null } | null;
  relations?: {
    edges?: ({ relationType?: string | null; node?: RawMedia | null } | null)[] | null;
  } | null;
  recommendations?: {
    nodes?: ({ mediaRecommendation?: RawMedia | null } | null)[] | null;
  } | null;
  characters?: {
    nodes?: ({ id?: number | null; name?: { full?: string | null } | null; image?: { medium?: string | null } | null } | null)[] | null;
  } | null;
}

export interface RawPage<T> {
  pageInfo?: RawPageInfo | null;
  media?: (T | null)[] | null;
}

export type RawBrowseData = {
  first?: RawPage<RawMedia> | null;
  second?: RawPage<{ id?: number | null }> | null;
};

export interface RawHomeData {
  trending?: RawPage<RawMedia> | null;
  popular?: RawPage<RawMedia> | null;
  newest?: RawPage<RawMedia> | null;
  topRated?: RawPage<RawMedia> | null;
  airing?: RawPage<RawMedia> | null;
  movies?: RawPage<RawMedia> | null;
}

export interface RawDetailData {
  Media?: RawMedia | null;
}

export interface RawAiringSchedule {
  episode?: number | null;
  airingAt?: number | null;
  media?: RawMedia | null;
}

export interface RawSchedulePage {
  pageInfo?: { hasNextPage?: boolean | null } | null;
  airingSchedules?: (RawAiringSchedule | null)[] | null;
}

export interface RawScheduleData {
  first?: RawSchedulePage | null;
  second?: RawSchedulePage | null;
}
