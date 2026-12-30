import type { Anime, AnimeSeason, CatalogQuery, NextAiring } from '@/types/anime';
import {
  ANILIST_ENDPOINT,
  buildBrowseVariables,
  browseCacheKey,
  clampPerPage,
  extractAnimeId,
  mapMedia,
  mapMediaList,
  maxAniListPage,
  resolvePageInfo,
  slugToSearchText,
  type BrowseVariables,
  type MapMediaOptions,
} from './anilistMap';
import {
  BROWSE_PAGE_QUERY,
  BROWSE_QUERY,
  BY_IDS_QUERY,
  DETAIL_QUERY,
  HOME_QUERY,
  LOOKUP_QUERY,
  SCHEDULE_QUERY,
  SEASONAL_QUERY,
  SUGGESTIONS_QUERY,
  type RawBrowseData,
  type RawDetailData,
  type RawHomeData,
  type RawMedia,
  type RawPage,
  type RawScheduleData,
} from './anilistQueries';
import { sortAnime } from './filters';

/**
 * Live AniList GraphQL client for Akari.
 *
 * AniList's public API allows 30 requests per minute per IP and answers slowly on cold queries, so
 * this module serialises every request through a small priority queue with paced starts, coalesces
 * repeated reads through a short-lived localStorage cache, and keeps an in-memory registry of every
 * title it has seen so navigation between cards, detail pages and the library stays instant.
 */

// ---------------------------------------------------------------------------
// Errors & abort helpers
// ---------------------------------------------------------------------------

export class AniListError extends Error {
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'AniListError';
    this.status = status;
  }
}

export class AniListNotFoundError extends AniListError {
  constructor() {
    super('AniList title not found', 404);
    this.name = 'AniListNotFoundError';
  }
}

function abortError(): Error {
  if (typeof DOMException !== 'undefined') return new DOMException('The operation was aborted.', 'AbortError');
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
}

/** True for fetch/queue cancellation errors that must never trigger the offline fallback. */
export function isAbortError(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && (error as { name?: string }).name === 'AbortError');
}

// ---------------------------------------------------------------------------
// Priority queue + pacing (30 requests/minute)
// ---------------------------------------------------------------------------

export const PRIORITY_HIGH = 0;
export const PRIORITY_NORMAL = 1;

const MIN_REQUEST_SPACING_MS = 2100;
const MAX_RETRY_WAIT_MS = 10_000;
const REQUEST_TIMEOUT_MS = 30_000;

interface QueueJob {
  priority: number;
  cancelled: boolean;
  start: () => void;
}

const queue: QueueJob[] = [];
let pumping = false;
let nextSlotAt = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function pump(): void {
  if (pumping) return;
  pumping = true;
  void (async () => {
    try {
      while (queue.length > 0) {
        let best = 0;
        for (let i = 1; i < queue.length; i++) {
          if (queue[i].priority < queue[best].priority) best = i;
        }
        const job = queue.splice(best, 1)[0];
        if (job.cancelled) continue;
        const wait = nextSlotAt - Date.now();
        if (wait > 0) await sleep(wait);
        if (job.cancelled) continue;
        nextSlotAt = Date.now() + MIN_REQUEST_SPACING_MS;
        job.start();
      }
    } finally {
      pumping = false;
      if (queue.length > 0) pump();
    }
  })();
}

function enqueue<T>(priority: number, signal: AbortSignal | undefined, task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    let settled = false;
    let onAbort: (() => void) | null = null;
    const cleanup = () => {
      if (onAbort) signal?.removeEventListener('abort', onAbort);
    };
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
    };
    const job: QueueJob = {
      priority,
      cancelled: false,
      start: () => {
        if (signal?.aborted) {
          finish(() => reject(abortError()));
          return;
        }
        task().then(
          (value) => finish(() => resolve(value)),
          (error) => finish(() => reject(error)),
        );
      },
    };
    onAbort = () => {
      job.cancelled = true;
      finish(() => reject(abortError()));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    queue.push(job);
    pump();
  });
}

// ---------------------------------------------------------------------------
// Cache (memory + localStorage, bounded and time-limited)
// ---------------------------------------------------------------------------

const CACHE_PREFIX = 'akari-anilist-v1:';
const MAX_CACHE_ENTRIES = 40;
const MAX_MEMORY_ENTRIES = 80;

const TTL = {
  home: 10 * 60_000,
  search: 10 * 60_000,
  seasonal: 15 * 60_000,
  schedule: 5 * 60_000,
  detail: 30 * 60_000,
  ids: 30 * 60_000,
  suggestions: 15 * 60_000,
} as const;

const memoryCache = new Map<string, { expiresAt: number; value: unknown }>();

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function readCache<T>(key: string, ttlMs: number): T | undefined {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem) {
    if (mem.expiresAt > now) return mem.value as T;
    memoryCache.delete(key);
  }
  const store = getStorage();
  if (!store) return undefined;
  try {
    const raw = store.getItem(CACHE_PREFIX + key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { t?: number; v?: T } | null;
    if (!parsed || typeof parsed.t !== 'number') return undefined;
    const expiresAt = parsed.t + ttlMs;
    if (expiresAt <= now) {
      store.removeItem(CACHE_PREFIX + key);
      return undefined;
    }
    memoryCache.set(key, { expiresAt, value: parsed.v });
    return parsed.v;
  } catch {
    return undefined;
  }
}

function pruneStorage(store: Storage): void {
  try {
    const entries: { key: string; t: number }[] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (!key || !key.startsWith(CACHE_PREFIX)) continue;
      let t = 0;
      try {
        const parsed = JSON.parse(store.getItem(key) || 'null') as { t?: number } | null;
        if (parsed && typeof parsed.t === 'number') t = parsed.t;
      } catch {
        t = 0;
      }
      entries.push({ key, t });
    }
    const overflow = entries.length - MAX_CACHE_ENTRIES + 1;
    if (overflow > 0) {
      entries.sort((a, b) => a.t - b.t);
      for (const entry of entries.slice(0, overflow)) store.removeItem(entry.key);
    }
  } catch {
    // Storage is best-effort only.
  }
}

function writeCache<T>(key: string, value: T, ttlMs: number): void {
  const now = Date.now();
  if (memoryCache.size >= MAX_MEMORY_ENTRIES && !memoryCache.has(key)) {
    const oldest = memoryCache.keys().next().value;
    if (oldest !== undefined) memoryCache.delete(oldest);
  }
  memoryCache.set(key, { expiresAt: now + ttlMs, value });
  const store = getStorage();
  if (!store) return;
  try {
    pruneStorage(store);
    store.setItem(CACHE_PREFIX + key, JSON.stringify({ t: now, v: value }));
  } catch {
    // Quota exceeded or storage disabled: the memory cache still works for this session.
  }
}

async function cachedQuery<T>(
  key: string,
  ttlMs: number,
  signal: AbortSignal | undefined,
  loader: () => Promise<T>,
  shouldCache: (value: T) => boolean = () => true,
): Promise<T> {
  void signal;
  const hit = readCache<T>(key, ttlMs);
  if (hit !== undefined) return hit;
  const value = await loader();
  if (shouldCache(value)) writeCache(key, value, ttlMs);
  return value;
}

// ---------------------------------------------------------------------------
// In-memory registry (cards seen anywhere in the session)
// ---------------------------------------------------------------------------

const registry = new Map<number, Anime>();
const detailedIds = new Set<number>();

/** Stores a mapped title in the registry. Detailed records always win over compact cards. */
export function registerAnime(anime: Anime, detailed = false): Anime {
  if (detailed) {
    registry.set(anime.id, anime);
    detailedIds.add(anime.id);
    return anime;
  }
  const existing = registry.get(anime.id);
  if (existing) {
    if (detailedIds.has(anime.id)) {
      if (!existing.nextAiring && anime.nextAiring) {
        const merged = { ...existing, nextAiring: anime.nextAiring };
        registry.set(anime.id, merged);
        return merged;
      }
      return existing;
    }
    if (existing.episodes.length > anime.episodes.length) return existing;
  }
  registry.set(anime.id, anime);
  return anime;
}

function registerAll(list: readonly Anime[], detailed = false): Anime[] {
  return list.map((anime) => registerAnime(anime, detailed));
}

export function getLiveAnime(id: number): Anime | undefined {
  return registry.get(id);
}

export function isDetailedAnime(id: number): boolean {
  return detailedIds.has(id);
}

export function getLiveRegistrySnapshot(): Anime[] {
  return [...registry.values()];
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

function graphQLError(json: unknown): string | null {
  if (!json || typeof json !== 'object') return null;
  const errors = (json as { errors?: { message?: unknown }[] }).errors;
  if (!Array.isArray(errors)) return null;
  const message = errors.find((entry) => entry && typeof entry.message === 'string')?.message;
  return typeof message === 'string' ? message : null;
}

function retryWaitMs(headers: Headers): number {
  const retryAfter = Number(headers.get('retry-after'));
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.ceil(retryAfter * 1000);
  const reset = Number(headers.get('x-ratelimit-reset'));
  if (Number.isFinite(reset) && reset > 0) {
    const ms = reset * 1000 - Date.now();
    return ms > 0 ? Math.min(ms, 60_000) : 1000;
  }
  return 1000;
}

type AttemptOutcome<T> = { rateLimited: true; waitMs: number } | { rateLimited: false; data: T };

async function requestAttempt<T>(
  query: string,
  variables: object,
  signal: AbortSignal | undefined,
): Promise<AttemptOutcome<T>> {
  if (signal?.aborted) throw abortError();

  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  // The deadline covers the whole exchange: AniList sometimes sends headers quickly and then
  // stalls for tens of seconds while it streams the JSON body.
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const timeoutError = () => {
    if (signal?.aborted) return abortError();
    if (timedOut) return new AniListError('AniList took too long to respond.', 0);
    return new AniListError('Could not reach AniList.', 0);
  };

  try {
    let res: Response;
    try {
      res = await fetch(ANILIST_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query, variables }),
        signal: controller.signal,
      });
    } catch {
      throw timeoutError();
    }

    if (res.status === 429) return { rateLimited: true, waitMs: retryWaitMs(res.headers) };
    if (res.status === 404) throw new AniListNotFoundError();

    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      if (signal?.aborted || timedOut) throw timeoutError();
      json = null;
    }

    if (!res.ok) {
      throw new AniListError(graphQLError(json) ?? `AniList request failed (${res.status}).`, res.status);
    }
    const payload = json as { data?: T | null } | null;
    if (!payload || payload.data == null) {
      throw new AniListError(graphQLError(json) ?? 'AniList returned an empty response.', 502);
    }
    return { rateLimited: false, data: payload.data };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

function requestGraphQL<T>(
  query: string,
  variables: object,
  options: { signal?: AbortSignal; priority?: number } = {},
): Promise<T> {
  const priority = options.priority ?? PRIORITY_NORMAL;
  const signal = options.signal;
  return enqueue(priority, signal, async () => {
    const outcome = await requestAttempt<T>(query, variables, signal);
    if (!outcome.rateLimited) return outcome.data;
    if (outcome.waitMs > 0 && outcome.waitMs <= MAX_RETRY_WAIT_MS) {
      // Hold the next slot until the rate-limit window resets, then retry once from the queue.
      nextSlotAt = Math.max(nextSlotAt, Date.now() + outcome.waitMs);
      return enqueue(priority, signal, async () => {
        const retry = await requestAttempt<T>(query, variables, signal);
        if (!retry.rateLimited) return retry.data;
        throw new AniListError('AniList rate limit reached. Try again in a moment.', 429);
      });
    }
    throw new AniListError('AniList rate limit reached. Try again in a moment.', 429);
  });
}

// ---------------------------------------------------------------------------
// Shared mapping options
// ---------------------------------------------------------------------------

/** Compact cards keep totals but skip generated episode rows to keep caches small. */
const CARD_OPTIONS: MapMediaOptions = { previewEpisodes: 0 };

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

export interface LiveHomeShelves {
  featured: Anime[];
  popular: Anime[];
  newest: Anime[];
  topRated: Anime[];
  trending: Anime[];
  topAiring: Anime[];
  movies: Anime[];
}

export async function fetchLiveHome(season: AnimeSeason, year: number, signal?: AbortSignal): Promise<LiveHomeShelves> {
  const shelves = await cachedQuery<LiveHomeShelves>(`home:${season}:${year}`, TTL.home, signal, async () => {
    const data = await requestGraphQL<RawHomeData>(HOME_QUERY, { season, year }, { signal });
    const trending = mapMediaList(data.trending?.media, CARD_OPTIONS);
    const popular = mapMediaList(data.popular?.media, CARD_OPTIONS);
    const newest = mapMediaList(data.newest?.media, CARD_OPTIONS);
    const topRated = mapMediaList(data.topRated?.media, CARD_OPTIONS);
    const topAiring = mapMediaList(data.airing?.media, CARD_OPTIONS);
    const movies = mapMediaList(data.movies?.media, CARD_OPTIONS);
    return { featured: trending.slice(0, 7), popular, newest, topRated, trending, topAiring, movies };
  });
  // Re-register on cache hits too, so a fresh page load warms the registry.
  registerAll(shelves.trending);
  registerAll(shelves.popular);
  registerAll(shelves.newest);
  registerAll(shelves.topRated);
  registerAll(shelves.topAiring);
  registerAll(shelves.movies);
  return shelves;
}

// ---------------------------------------------------------------------------
// Search / browse
// ---------------------------------------------------------------------------

export interface LiveSearchResult {
  items: Anime[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  capped: boolean;
}

export async function fetchLiveSearch(query: CatalogQuery, signal?: AbortSignal): Promise<LiveSearchResult> {
  const perPage = clampPerPage(query.perPage ?? 24);
  const requestedPage = Math.max(1, Math.floor(query.page ?? 1) || 1);
  const base = buildBrowseVariables(query, { perPage, page: 1 });
  const variables: BrowseVariables = { ...base, page: Math.min(requestedPage, maxAniListPage(perPage)) };

  const load = async (vars: BrowseVariables): Promise<LiveSearchResult> => {
    const isFirst = vars.page === 1;
    const data = await requestGraphQL<RawBrowseData>(isFirst ? BROWSE_QUERY : BROWSE_PAGE_QUERY, vars, { signal });
    const pageInfo = resolvePageInfo(
      data.first?.pageInfo,
      isFirst ? data.second?.pageInfo : undefined,
      vars.page,
      vars.perPage,
    );
    const items = mapMediaList(data.first?.media, CARD_OPTIONS);
    return {
      items,
      total: pageInfo.total,
      page: pageInfo.page,
      perPage: vars.perPage,
      totalPages: pageInfo.totalPages,
      capped: pageInfo.capped,
    };
  };

  let result = await cachedQuery<LiveSearchResult>(`search:${browseCacheKey(variables)}`, TTL.search, signal, () =>
    load(variables),
  );

  // A deep link to a page beyond the real result set: pages 2+ come back empty while pageInfo clamps
  // the page back to the last real one, so fetch that page instead of showing a misleading empty grid.
  if (result.page !== variables.page && result.items.length === 0) {
    const clamped: BrowseVariables = { ...variables, page: result.page };
    result = await cachedQuery<LiveSearchResult>(`search:${browseCacheKey(clamped)}`, TTL.search, signal, () =>
      load(clamped),
    );
  }

  registerAll(result.items);
  return result;
}

// ---------------------------------------------------------------------------
// Suggestions
// ---------------------------------------------------------------------------

export async function fetchLiveSuggestions(query: string, signal?: AbortSignal): Promise<Anime[]> {
  const search = query.trim().replace(/\s+/g, ' ');
  if (search.length < 2) return [];
  const items = await cachedQuery<Anime[]>(
    `suggest:${search.toLowerCase()}`,
    TTL.suggestions,
    signal,
    async () => {
      const data = await requestGraphQL<{ Page?: RawPage<RawMedia> | null }>(
        SUGGESTIONS_QUERY,
        { search },
        { signal, priority: PRIORITY_HIGH },
      );
      return mapMediaList(data.Page?.media, CARD_OPTIONS).slice(0, 8);
    },
    (value) => value.length > 0,
  );
  registerAll(items);
  return items;
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

export interface LiveDetailResult {
  anime: Anime;
  related: { anime: Anime; relationType: string }[];
  recommendations: Anime[];
  similar: Anime[];
}

async function lookupIdBySlug(slug: string, signal?: AbortSignal): Promise<number> {
  const search = slugToSearchText(slug);
  if (!search) throw new AniListNotFoundError();
  const data = await requestGraphQL<{ Page?: RawPage<RawMedia> | null }>(
    LOOKUP_QUERY,
    { search },
    { signal, priority: PRIORITY_HIGH },
  );
  const first = (data.Page?.media ?? [])[0];
  if (!first || typeof first.id !== 'number') throw new AniListNotFoundError();
  return first.id;
}

export async function fetchLiveDetail(idOrSlug: string, signal?: AbortSignal): Promise<LiveDetailResult | null> {
  let id = extractAnimeId(idOrSlug);
  if (id == null) id = await lookupIdBySlug(idOrSlug, signal);

  const result = await cachedQuery<LiveDetailResult | null>(`detail:${id}`, TTL.detail, signal, async () => {
    const data = await requestGraphQL<RawDetailData>(DETAIL_QUERY, { id }, { signal, priority: PRIORITY_HIGH });
    const raw = data.Media;
    if (!raw) return null;
    const anime = mapMedia(raw, { detailed: true });
    if (!anime) return null;

    const related: { anime: Anime; relationType: string }[] = [];
    const relatedSeen = new Set<number>([anime.id]);
    for (const edge of raw.relations?.edges ?? []) {
      if (related.length >= 12) break;
      const node = edge?.node;
      const relationType = edge?.relationType;
      if (!node || !relationType || typeof node.id !== 'number' || relatedSeen.has(node.id)) continue;
      const rel = mapMedia(node, CARD_OPTIONS);
      if (!rel) continue;
      relatedSeen.add(rel.id);
      related.push({ anime: rel, relationType });
    }

    const recs: Anime[] = [];
    const recSeen = new Set<number>([anime.id]);
    for (const node of raw.recommendations?.nodes ?? []) {
      if (recs.length >= 18) break;
      const media = node?.mediaRecommendation;
      if (!media || typeof media.id !== 'number' || recSeen.has(media.id)) continue;
      const rec = mapMedia(media, CARD_OPTIONS);
      if (!rec) continue;
      recSeen.add(rec.id);
      recs.push(rec);
    }

    return { anime, related, recommendations: recs.slice(0, 6), similar: recs.slice(6, 18) };
  });

  if (!result) return null;
  registerAnime(result.anime, true);
  for (const rel of result.related) registerAnime(rel.anime);
  for (const rec of result.recommendations) registerAnime(rec);
  for (const rec of result.similar) registerAnime(rec);
  return result;
}

// ---------------------------------------------------------------------------
// Seasonal line-up (used by /trending and /explore)
// ---------------------------------------------------------------------------

export interface LiveSeasonalResult {
  items: Anime[];
  total: number;
  capped: boolean;
}

export async function fetchLiveSeasonal(season: AnimeSeason, year: number, signal?: AbortSignal): Promise<LiveSeasonalResult> {
  const result = await cachedQuery<LiveSeasonalResult>(`seasonal:${season}:${year}`, TTL.seasonal, signal, async () => {
    const data = await requestGraphQL<{ Page?: RawPage<RawMedia> | null }>(SEASONAL_QUERY, { season, year }, { signal });
    const items = mapMediaList(data.Page?.media, CARD_OPTIONS);
    const pageInfo = resolvePageInfo(data.Page?.pageInfo, undefined, 1, 30);
    return { items, total: Math.max(pageInfo.total, items.length), capped: pageInfo.capped };
  });
  registerAll(result.items);
  return result;
}

// ---------------------------------------------------------------------------
// Schedule (next 8 days of broadcasts, two pages)
// ---------------------------------------------------------------------------

const SCHEDULE_WINDOW_DAYS = 8;
const SCHEDULE_PREVIEW_EPISODES = 12;

export interface LiveScheduleResult {
  releasing: Anime[];
}

export async function fetchLiveSchedule(nowMs: number = Date.now(), signal?: AbortSignal): Promise<LiveScheduleResult> {
  const from = Math.floor(nowMs / 1000) - 1800;
  const to = from + SCHEDULE_WINDOW_DAYS * 86_400 + 3600;

  const releasing = await cachedQuery<Anime[]>('schedule', TTL.schedule, signal, async () => {
    const data = await requestGraphQL<RawScheduleData>(SCHEDULE_QUERY, { from, to }, { signal });
    const entries: { media: RawMedia; airing: NextAiring }[] = [];
    const seen = new Set<number>();
    // Both pages are sorted by air time, so the first occurrence per title is its next broadcast.
    for (const page of [data.first, data.second]) {
      for (const item of page?.airingSchedules ?? []) {
        const media = item?.media;
        if (!media || typeof media.id !== 'number') continue;
        if (typeof item?.episode !== 'number' || typeof item.airingAt !== 'number') continue;
        if (media.isAdult || (media.type && media.type !== 'ANIME')) continue;
        if (seen.has(media.id)) continue;
        seen.add(media.id);
        entries.push({ media, airing: { episode: item.episode, airingAt: item.airingAt } });
      }
    }
    const shows: Anime[] = [];
    for (const { media, airing } of entries) {
      const mapped = mapMedia(media, { previewEpisodes: SCHEDULE_PREVIEW_EPISODES, airing });
      if (mapped) shows.push(mapped);
    }
    return sortAnime(shows, 'popularity');
  });

  // Register without clobbering richer detail records, and inject the authoritative airing slot.
  const withSlots = releasing.map((anime) => {
    const existing = getLiveAnime(anime.id);
    if (existing && isDetailedAnime(anime.id)) {
      const sameSlot =
        existing.nextAiring?.episode === anime.nextAiring?.episode &&
        existing.nextAiring?.airingAt === anime.nextAiring?.airingAt;
      if (sameSlot) return existing;
      const merged = { ...existing, nextAiring: anime.nextAiring };
      registry.set(anime.id, merged);
      return merged;
    }
    return registerAnime(anime);
  });
  return { releasing: withSlots };
}

// ---------------------------------------------------------------------------
// Library hydration (saved ids not present in the snapshot or registry)
// ---------------------------------------------------------------------------

export async function fetchLiveByIds(ids: readonly number[], signal?: AbortSignal): Promise<Anime[]> {
  const unique = [...new Set(ids.filter((id) => Number.isSafeInteger(id) && id > 0))];
  const out: Anime[] = [];
  for (let start = 0; start < unique.length; start += 50) {
    const chunk = unique.slice(start, start + 50);
    const key = `ids:${[...chunk].sort((a, b) => a - b).join(',')}`;
    const list = await cachedQuery<Anime[]>(key, TTL.ids, signal, async () => {
      const data = await requestGraphQL<{ Page?: RawPage<RawMedia> | null }>(
        BY_IDS_QUERY,
        { ids: chunk },
        { signal },
      );
      return mapMediaList(data.Page?.media, CARD_OPTIONS);
    });
    out.push(...registerAll(list));
  }
  return out;
}
