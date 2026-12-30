import { describe, expect, it } from 'vitest';
import {
  ANILIST_PAGE_CAP,
  DUBBED_IDS,
  addDaysISO,
  anilistSeasonForDate,
  browseCacheKey,
  buildBrowseVariables,
  clampPerPage,
  cleanText,
  dateToISO,
  extractAnimeId,
  mapMedia,
  mapMediaList,
  maxAniListPage,
  parseStreamingEpisodes,
  resolvePageInfo,
  slugToSearchText,
  slugify,
  toAniListSort,
} from '@/lib/anilistMap';
import type { RawMedia } from '@/lib/anilistQueries';

function makeRaw(overrides: Partial<RawMedia> = {}): RawMedia {
  return {
    id: 16498,
    type: 'ANIME',
    title: { romaji: 'Shingeki no Kyojin', english: 'Attack on Titan', native: '進撃の巨人' },
    description: 'Several hundred years ago, humans were nearly exterminated by titans.',
    coverImage: { extraLarge: 'https://img.example/cover-xl.jpg', large: 'https://img.example/cover.jpg', color: '#b0b0b0' },
    bannerImage: 'https://img.example/banner.jpg',
    genres: ['Action', 'Drama'],
    format: 'TV',
    status: 'FINISHED',
    season: 'SPRING',
    seasonYear: 2013,
    episodes: 25,
    duration: 24,
    averageScore: 85,
    popularity: 400000,
    favourites: 50000,
    trending: 12,
    source: 'MANGA',
    countryOfOrigin: 'JP',
    isAdult: false,
    startDate: { year: 2013, month: 4, day: 7 },
    endDate: { year: 2013, month: 9, day: 28 },
    studios: { nodes: [{ name: 'Wit Studio' }, { name: 'Production I.G' }] },
    trailer: { id: 'LHtdKWJdif4', site: 'youtube' },
    externalLinks: [{ site: 'Crunchyroll', url: 'https://crunchyroll.com/aot', type: 'STREAMING' }],
    nextAiringEpisode: null,
    ...overrides,
  };
}

describe('string and date helpers', () => {
  it('slugifies titles the same way the offline snapshot does', () => {
    expect(slugify('Attack on Titan')).toBe('attack-on-titan');
    expect(slugify("Frieren: Beyond Journey's End")).toBe('frieren-beyond-journeys-end');
    expect(slugify('  Café  Ñandú!! ')).toBe('cafe-nandu');
    expect(slugify('進撃の巨人')).toBe('');
  });

  it('strips HTML and decodes the entities AniList emits', () => {
    expect(cleanText('<br>Hello &quot;world&quot;<br/>It&#039;s &amp; more&nbsp;text')).toBe('Hello "world" It\'s & more text');
    expect(cleanText(null)).toBe('');
  });

  it('formats partial AniList dates and adds days safely', () => {
    expect(dateToISO({ year: 2023, month: 9, day: 29 })).toBe('2023-09-29');
    expect(dateToISO({ year: 2023 })).toBe('2023-01-01');
    expect(dateToISO({ year: null, month: 4, day: 1 })).toBeNull();
    expect(addDaysISO('2023-12-30', 3)).toBe('2024-01-02');
    expect(addDaysISO(null, 7)).toBeNull();
  });

  it('parses only well-formed streaming episode titles and de-duplicates them', () => {
    const parsed = parseStreamingEpisodes([
      { title: 'Episode 2 - The Second', thumbnail: 'https://img/2.jpg', url: 'https://cr/2', site: 'Crunchyroll' },
      { title: 'Episode 1 - The First', thumbnail: 'https://img/1.jpg', url: 'https://cr/1', site: 'Crunchyroll' },
      { title: 'Episode 2 - Duplicate', thumbnail: 'https://img/dup.jpg', url: 'https://cr/dup', site: 'Crunchyroll' },
      { title: 'Special', thumbnail: 'https://img/s.jpg', url: 'https://cr/s', site: 'Crunchyroll' },
      { title: 'Episode 3 – En dash title', thumbnail: null, url: null, site: null },
      null,
    ]);
    expect(parsed.map((episode) => [episode.number, episode.title])).toEqual([
      [1, 'The First'],
      [2, 'The Second'],
      [3, 'En dash title'],
    ]);
    expect(parsed[0].thumb).toBe('https://img/1.jpg');
    expect(parsed[2].site).toBeNull();
    expect(parseStreamingEpisodes(undefined)).toEqual([]);
  });
});

describe('id and slug parsing', () => {
  it('extracts ids from numeric ids and slug suffixes', () => {
    expect(extractAnimeId('16498')).toBe(16498);
    expect(extractAnimeId('attack-on-titan-16498')).toBe(16498);
    expect(extractAnimeId('attack-on-titan-16498/')).toBeNull();
    expect(extractAnimeId('attack%2Don%2Dtitan-16498')).toBe(16498);
    expect(extractAnimeId('attack-on-titan')).toBeNull();
    expect(extractAnimeId('0')).toBeNull();
    expect(extractAnimeId('-5')).toBeNull();
  });

  it('turns slugs into search text', () => {
    expect(slugToSearchText('frieren-beyond-journeys-end-154587')).toBe('frieren beyond journeys end');
    expect(slugToSearchText('sousou_no_frieren')).toBe('sousou no frieren');
    expect(slugToSearchText('154587')).toBe('');
  });
});

describe('season helper', () => {
  it('maps months to AniList seasons (Jan–Mar Winter, Apr–Jun Spring, Jul–Sep Summer, Oct–Dec Fall)', () => {
    expect(anilistSeasonForDate(new Date(2026, 0, 1))).toBe('WINTER');
    expect(anilistSeasonForDate(new Date(2026, 2, 31))).toBe('WINTER');
    expect(anilistSeasonForDate(new Date(2026, 3, 1))).toBe('SPRING');
    expect(anilistSeasonForDate(new Date(2026, 5, 30))).toBe('SPRING');
    expect(anilistSeasonForDate(new Date(2026, 6, 1))).toBe('SUMMER');
    expect(anilistSeasonForDate(new Date(2026, 8, 30))).toBe('SUMMER');
    expect(anilistSeasonForDate(new Date(2026, 9, 1))).toBe('FALL');
    expect(anilistSeasonForDate(new Date(2026, 11, 29))).toBe('FALL');
  });
});

describe('query builders', () => {
  it('clamps per-page sizes and derives the deepest AniList page', () => {
    expect(clampPerPage(undefined)).toBe(24);
    expect(clampPerPage(0)).toBe(1);
    expect(clampPerPage(500)).toBe(50);
    expect(clampPerPage(Number.NaN)).toBe(24);
    expect(maxAniListPage(24)).toBe(Math.floor(ANILIST_PAGE_CAP / 24));
    expect(maxAniListPage(50)).toBe(100);
    expect(maxAniListPage(1000)).toBe(100);
  });

  it('maps every catalogue sort onto an AniList sort', () => {
    expect(toAniListSort(undefined)).toEqual(['POPULARITY_DESC']);
    expect(toAniListSort('popularity')).toEqual(['POPULARITY_DESC']);
    expect(toAniListSort('score')).toEqual(['SCORE_DESC']);
    expect(toAniListSort('trending')).toEqual(['TRENDING_DESC']);
    expect(toAniListSort('newest')).toEqual(['START_DATE_DESC']);
    expect(toAniListSort('title')).toEqual(['TITLE_ENGLISH']);
  });

  it('builds browse variables with AniList filter semantics', () => {
    expect(buildBrowseVariables({})).toEqual({ page: 1, perPage: 24, sort: ['POPULARITY_DESC'] });

    const full = buildBrowseVariables(
      {
        q: '  one   piece ',
        genres: ['Action', 'Adventure'],
        year: 1999,
        season: 'FALL',
        status: 'RELEASING',
        format: 'TV',
        audio: 'dub',
        sort: 'score',
        page: 3,
        perPage: 24,
      },
      { perPage: 36 },
    );
    expect(full).toEqual({
      page: 3,
      perPage: 36,
      search: 'one piece',
      genres: ['Action', 'Adventure'],
      year: 1999,
      season: 'FALL',
      status: 'RELEASING',
      format: 'TV',
      sort: ['SCORE_DESC'],
      ids: [...DUBBED_IDS],
    });
    expect(full.genres).not.toBe(DUBBED_IDS);
  });

  it('never requests MUSIC explicitly and drops blank search terms', () => {
    const vars = buildBrowseVariables({ q: '   ', format: 'MUSIC', audio: 'sub', page: 0 });
    expect(vars.search).toBeUndefined();
    expect(vars.format).toBeUndefined();
    expect(vars.ids).toBeUndefined();
    expect(vars.page).toBe(1);
  });

  it('produces stable cache keys independent of key order', () => {
    const a = browseCacheKey(buildBrowseVariables({ q: 'frieren', genres: ['Fantasy'], page: 2 }));
    const b = browseCacheKey({
      sort: ['POPULARITY_DESC'],
      perPage: 24,
      page: 2,
      genres: ['Fantasy'],
      search: 'frieren',
    });
    expect(a).toBe(b);
    expect(a).not.toBe(browseCacheKey(buildBrowseVariables({ q: 'frieren', genres: ['Fantasy'], page: 1 })));
    expect(browseCacheKey(buildBrowseVariables({ audio: 'sub' }))).not.toBe(
      browseCacheKey(buildBrowseVariables({ audio: 'dub' })),
    );
  });
});

describe('resolvePageInfo', () => {
  it('trusts a normal page-1 total', () => {
    expect(resolvePageInfo({ total: 39 }, { total: 39 }, 1, 24)).toEqual({
      total: 39,
      page: 1,
      totalPages: 2,
      capped: false,
    });
  });

  it('uses the page-2 probe when page 1 reports the 5000 cap ("one piece")', () => {
    expect(resolvePageInfo({ total: 5000 }, { total: 39 }, 1, 24)).toEqual({
      total: 39,
      page: 1,
      totalPages: 2,
      capped: false,
    });
  });

  it('keeps the smaller honest total when the probe over-reports ("frieren")', () => {
    expect(resolvePageInfo({ total: 6 }, { total: 24 }, 1, 24)).toEqual({
      total: 6,
      page: 1,
      totalPages: 1,
      capped: false,
    });
  });

  it('flags truly capped result sets and limits page depth to floor(5000 / perPage)', () => {
    expect(resolvePageInfo({ total: 5000 }, { total: 5000 }, 1, 24)).toEqual({
      total: 5000,
      page: 1,
      totalPages: 208,
      capped: true,
    });
    expect(resolvePageInfo({ total: 5000 }, undefined, 999, 24)).toEqual({
      total: 5000,
      page: 208,
      totalPages: 208,
      capped: true,
    });
    expect(resolvePageInfo({ total: 5000 }, { total: 5000 }, 1, 50).totalPages).toBe(100);
  });

  it('handles empty results and clamps deep links to the last real page', () => {
    expect(resolvePageInfo({ total: 0 }, { total: 0 }, 4, 24)).toEqual({
      total: 0,
      page: 1,
      totalPages: 1,
      capped: false,
    });
    expect(resolvePageInfo({ total: 39 }, undefined, 9, 24)).toEqual({
      total: 39,
      page: 2,
      totalPages: 2,
      capped: false,
    });
    expect(resolvePageInfo(null, null, 1, 24).total).toBe(0);
  });
});

describe('mapMedia', () => {
  it('maps a full AniList record onto the Anime model', () => {
    const anime = mapMedia(makeRaw(), { detailed: true })!;
    expect(anime).not.toBeNull();
    expect(anime.id).toBe(16498);
    expect(anime.slug).toBe('attack-on-titan-16498');
    expect(anime.title).toBe('Attack on Titan');
    expect(anime.romajiTitle).toBe('Shingeki no Kyojin');
    expect(anime.nativeTitle).toBe('進撃の巨人');
    expect(anime.cover).toBe('https://img.example/cover-xl.jpg');
    expect(anime.coverColor).toBe('#b0b0b0');
    expect(anime.banner).toBe('https://img.example/banner.jpg');
    expect(anime.genres).toEqual(['Action', 'Drama']);
    expect(anime.audio).toEqual(['sub', 'dub']);
    expect(anime.format).toBe('TV');
    expect(anime.status).toBe('FINISHED');
    expect(anime.season).toBe('SPRING');
    expect(anime.seasonYear).toBe(2013);
    expect(anime.startDate).toBe('2013-04-07');
    expect(anime.endDate).toBe('2013-09-28');
    expect(anime.totalEpisodes).toBe(25);
    expect(anime.duration).toBe(24);
    expect(anime.score).toBe(85);
    expect(anime.popularity).toBe(400000);
    expect(anime.trending).toBe(12);
    expect(anime.source).toBe('MANGA');
    expect(anime.studios).toEqual(['Wit Studio', 'Production I.G']);
    expect(anime.trailer).toBe('LHtdKWJdif4');
    expect(anime.externalLinks).toEqual([{ site: 'Crunchyroll', url: 'https://crunchyroll.com/aot', type: 'STREAMING' }]);
    expect(anime.episodes).toHaveLength(25);
    expect(anime.episodes[0]).toMatchObject({ number: 1, title: 'Episode 1', airedAt: '2013-04-07' });
    expect(anime.episodes[24].airedAt).toBe('2013-09-22');
    expect(anime.episodesAreEstimated).toBe(true);
  });

  it('rejects adult titles, non-anime media and entries without a title or cover', () => {
    expect(mapMedia(makeRaw({ isAdult: true }))).toBeNull();
    expect(mapMedia(makeRaw({ type: 'MANGA' }))).toBeNull();
    expect(mapMedia(makeRaw({ title: { romaji: null, english: null, native: null } }))).toBeNull();
    expect(mapMedia(makeRaw({ coverImage: null }))).toBeNull();
    expect(mapMedia(null)).toBeNull();
  });

  it('falls back through romaji and native titles and gives undubbed titles sub-only audio', () => {
    const romaji = mapMedia(makeRaw({ id: 1, title: { romaji: 'Romaji Only' } }))!;
    expect(romaji.title).toBe('Romaji Only');
    expect(romaji.slug).toBe('romaji-only-1');
    expect(romaji.audio).toEqual(['sub']);

    const native = mapMedia(makeRaw({ id: 2, title: { native: '君の名は。' } }))!;
    expect(native.title).toBe('君の名は。');
    expect(native.slug).toBe('anime-2');
  });

  it('marks curated dub titles and only YouTube trailers', () => {
    expect(mapMedia(makeRaw({ id: DUBBED_IDS[0] }))!.audio).toEqual(['sub', 'dub']);
    expect(mapMedia(makeRaw({ trailer: { id: 'abc', site: 'dailymotion' } }))!.trailer).toBeNull();
    expect(mapMedia(makeRaw({ trailer: null }))!.trailer).toBeNull();
  });

  it('uses compact previews on cards and the 60-episode cap on details', () => {
    const card = mapMedia(makeRaw({ episodes: 1000 }))!;
    expect(card.episodes).toHaveLength(12);
    expect(card.totalEpisodes).toBe(1000);

    const detail = mapMedia(makeRaw({ episodes: 1000 }), { detailed: true })!;
    expect(detail.episodes).toHaveLength(60);
    expect(detail.totalEpisodes).toBe(1000);

    expect(mapMedia(makeRaw({ episodes: 25 }), { previewEpisodes: 0 })!.episodes).toEqual([]);
    expect(mapMedia(makeRaw({ episodes: 25 }), { previewEpisodes: 3 })!.episodes).toHaveLength(3);
  });

  it('estimates episodes for airing shows from nextAiringEpisode and respects overrides', () => {
    const airing = mapMedia(
      makeRaw({ episodes: null, status: 'RELEASING', nextAiringEpisode: { episode: 9, airingAt: 1_800_000_000 } }),
    )!;
    expect(airing.episodes).toHaveLength(8);
    expect(airing.totalEpisodes).toBe(8);
    expect(airing.nextAiring).toEqual({ episode: 9, airingAt: 1_800_000_000 });
    expect(airing.episodesAreEstimated).toBe(true);

    const schedule = mapMedia(makeRaw({ episodes: null, status: 'RELEASING', nextAiringEpisode: { episode: 4, airingAt: 1 } }), {
      previewEpisodes: 12,
      airing: { episode: 12, airingAt: 1_900_000_000 },
    })!;
    expect(schedule.nextAiring).toEqual({ episode: 12, airingAt: 1_900_000_000 });
    expect(schedule.totalEpisodes).toBe(11);
    expect(schedule.episodes).toHaveLength(11);

    const cleared = mapMedia(makeRaw({ nextAiringEpisode: { episode: 5, airingAt: 1 } }), { airing: null })!;
    expect(cleared.nextAiring).toBeNull();
  });

  it('uses a clean 1..N streaming-episode list on detail pages and rejects mismatched ones', () => {
    const streamingEpisodes = [
      { title: 'Episode 1 - The Fall', thumbnail: 'https://img/1.jpg', url: 'https://cr/1', site: 'Crunchyroll' },
      { title: 'Episode 2 - The Wall', thumbnail: 'https://img/2.jpg', url: 'https://cr/2', site: 'Crunchyroll' },
    ];
    const detail = mapMedia(makeRaw({ episodes: 25, streamingEpisodes }), { detailed: true })!;
    expect(detail.episodesAreEstimated).toBe(false);
    expect(detail.episodes[0]).toMatchObject({
      number: 1,
      title: 'The Fall',
      thumbnail: 'https://img/1.jpg',
      sourceUrl: 'https://cr/1',
      sourceSite: 'Crunchyroll',
      airedAt: '2013-04-07',
    });
    expect(detail.episodes).toHaveLength(2);

    // Cards never use the streaming list (keeps the compact preview honest and small).
    expect(mapMedia(makeRaw({ episodes: 25, streamingEpisodes }))!.episodesAreEstimated).toBe(true);

    // Gaps, missing episode 1 and franchise-wide lists on short sequels fall back to estimates.
    const gap = [{ title: 'Episode 1 - One' }, { title: 'Episode 3 - Three' }];
    expect(mapMedia(makeRaw({ episodes: 12, streamingEpisodes: gap }), { detailed: true })!.episodesAreEstimated).toBe(true);
    const noFirst = [{ title: 'Episode 2 - Two' }];
    expect(mapMedia(makeRaw({ episodes: 12, streamingEpisodes: noFirst }), { detailed: true })!.episodesAreEstimated).toBe(true);
    const tooLong = [1, 2, 3, 4].map((n) => ({ title: `Episode ${n} - T${n}` }));
    expect(mapMedia(makeRaw({ episodes: 2, streamingEpisodes: tooLong }), { detailed: true })!.episodesAreEstimated).toBe(true);
  });

  it('filters spoiler and low-rank tags, keeps the top 8 and caps external links at 6', () => {
    const tags = [
      { name: 'Spoiler', rank: 99, isMediaSpoiler: true },
      { name: 'Low', rank: 20 },
      { name: 'General Spoiler', rank: 90, isGeneralSpoiler: true },
      ...Array.from({ length: 10 }, (_, index) => ({ name: `Tag ${index}`, rank: 60 + index })),
    ];
    const anime = mapMedia(makeRaw({ tags }), { detailed: true })!;
    expect(anime.tags).toHaveLength(8);
    expect(anime.tags[0]).toBe('Tag 9');
    expect(anime.tags).not.toContain('Spoiler');
    expect(anime.tags).not.toContain('Low');
    expect(anime.tags).not.toContain('General Spoiler');

    const links = Array.from({ length: 9 }, (_, index) => ({ site: `Site ${index}`, url: `https://s/${index}` }));
    expect(mapMedia(makeRaw({ externalLinks: links }))!.externalLinks).toHaveLength(6);
    expect(mapMedia(makeRaw({ externalLinks: [{ site: null, url: 'x' }] }))!.externalLinks).toEqual([]);
  });

  it('keeps relations, recommendations and characters on detail payloads only', () => {
    const raw = makeRaw({
      relations: {
        edges: [
          { relationType: 'SEQUEL', node: makeRaw({ id: 2, title: { english: 'Sequel' } }) },
          { relationType: 'SIDE_STORY', node: makeRaw({ id: 3, isAdult: true }) },
          { relationType: 'ALTERNATIVE', node: makeRaw({ id: 4, title: { english: 'Alt' } }) },
          { relationType: 'SEQUEL', node: makeRaw({ id: 2, title: { english: 'Duplicate' } }) },
        ],
      },
      recommendations: {
        nodes: [
          { mediaRecommendation: makeRaw({ id: 10, title: { english: 'Rec A' } }) },
          { mediaRecommendation: makeRaw({ id: 11, type: 'MANGA' }) },
          { mediaRecommendation: makeRaw({ id: 10, title: { english: 'Rec A again' } }) },
        ],
      },
      characters: {
        nodes: [
          { id: 100, name: { full: 'Eren Yeager' }, image: { medium: 'https://img/eren.jpg' } },
          { id: 101, name: { full: 'Mikasa Ackerman' }, image: null },
          { name: { full: 'No id' } },
        ],
      },
    });

    const detail = mapMedia(raw, { detailed: true })!;
    expect(detail.relations).toEqual([
      { id: 2, relationType: 'SEQUEL' },
      { id: 4, relationType: 'ALTERNATIVE' },
    ]);
    expect(detail.recommendations).toEqual([10]);
    expect(detail.characters).toEqual([
      { id: 100, name: 'Eren Yeager', image: 'https://img/eren.jpg' },
      { id: 101, name: 'Mikasa Ackerman', image: null },
    ]);

    const card = mapMedia(raw)!;
    expect(card.relations).toEqual([]);
    expect(card.recommendations).toEqual([]);
    expect(card.characters).toEqual([]);
    expect(card.tags).toEqual([]);
  });

  it('normalises unknown enum values and fills sensible defaults', () => {
    const anime = mapMedia(
      makeRaw({
        format: 'UNKNOWN',
        status: 'SOMETHING',
        season: 'MONSOON',
        seasonYear: null,
        startDate: { year: 2001, month: 1, day: 1 },
        duration: null,
        averageScore: null,
        description: null,
        genres: ['', null as unknown as string, 'Comedy'],
        studios: { nodes: [null, { name: null }, { name: 'Studio X' }] },
      }),
    )!;
    expect(anime.format).toBe('TV');
    expect(anime.status).toBe('FINISHED');
    expect(anime.season).toBeNull();
    expect(anime.seasonYear).toBe(2001);
    expect(anime.duration).toBe(24);
    expect(anime.score).toBeNull();
    expect(anime.description).toBe('No synopsis has been published for this title yet.');
    expect(anime.genres).toEqual(['Comedy']);
    expect(anime.studios).toEqual(['Studio X']);

    const movie = mapMedia(makeRaw({ format: 'MOVIE', duration: null, episodes: 1 }))!;
    expect(movie.duration).toBe(100);
    expect(movie.episodes[0].title).toBe('Feature Film');
  });

  it('mapMediaList drops unmappable entries', () => {
    const list = mapMediaList([makeRaw({ id: 1 }), null, makeRaw({ id: 2, isAdult: true }), makeRaw({ id: 3 })]);
    expect(list.map((anime) => anime.id)).toEqual([1, 3]);
    expect(mapMediaList(undefined)).toEqual([]);
  });
});
