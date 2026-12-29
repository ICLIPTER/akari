/**
 * Builds src/data/catalog.json from the public AniList GraphQL API.
 *
 * Usage: node scripts/build-catalog.mjs
 * The generated snapshot is committed so the app runs fully offline.
 * Metadata © AniList contributors – https://anilist.co
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, '..', 'src', 'data', 'catalog.json');

const IDS = [
  // Popular & acclaimed catalogue
  16498, 20958, 99147, 104578, 110277, // Attack on Titan saga
  101922, 113415, 1535, 21459, 21856, 11061, 21087, 21, 5114,
  20954, 21519, 11757, 20605, 127230, 171627, 21355, 189046,
  21507, 20755, 20665, 101759, 154587, 9253, 124194, 182469,
  // 2026–2027 season / airing titles
  195604, 189123, 213805, 195516, 212888, 213457, 205909, 186541,
  180136, 206814, 204011, 203275, 152677, 206949, 219548, 140842,
  202957, 205896, 207329, 191656, 178083, 235, 966, 118123, 178868,
  187316, 137653, 212799, 209463,
];

const DETAIL_QUERY = `
query ($ids: [Int]) {
  Page(perPage: 25) {
    media(id_in: $ids, type: ANIME, isAdult: false) {
      id
      title { romaji english native }
      synonyms
      description(asHtml: false)
      coverImage { extraLarge large color }
      bannerImage
      genres
      tags { name rank isGeneralSpoiler isMediaSpoiler }
      format status season seasonYear episodes duration
      averageScore meanScore popularity favourites trending
      source countryOfOrigin isAdult
      startDate { year month day }
      endDate { year month day }
      studios(isMain: true) { nodes { name } }
      trailer { id site }
      externalLinks { site url type }
      streamingEpisodes { title thumbnail url site }
      nextAiringEpisode { episode airingAt }
      relations { edges { relationType node { id title { english romaji } coverImage { large } format status seasonYear } } }
      recommendations(perPage: 10, sort: RATING_DESC) { nodes { mediaRecommendation { id title { english romaji } format averageScore seasonYear } } }
      characters(perPage: 6, sort: [ROLE, RELEVANCE, ID]) { nodes { id name { full } image { medium } } }
    }
  }
}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchBatch(ids, attempt = 1) {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: DETAIL_QUERY, variables: { ids } }),
  });
  if (res.status === 429 && attempt <= 4) {
    console.warn(`  rate limited, retrying batch in ${attempt * 8}s...`);
    await sleep(attempt * 8000);
    return fetchBatch(ids, attempt + 1);
  }
  if (!res.ok) throw new Error(`AniList HTTP ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(`AniList GraphQL error: ${JSON.stringify(json.errors)}`);
  return json.data.Page.media;
}

const slugify = (s) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);

const cleanText = (s) =>
  (s || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const dateToISO = (d) => {
  if (!d || !d.year) return null;
  return `${String(d.year).padStart(4, '0')}-${String(d.month || 1).padStart(2, '0')}-${String(d.day || 1).padStart(2, '0')}`;
};

const addDaysISO = (iso, days) => {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

function parseStreamingEpisodes(list) {
  const out = [];
  const seen = new Set();
  for (const ep of list || []) {
    const m = /^Episode\s+(\d+)\s*[-–—:]\s*(.+)$/i.exec(ep.title || '');
    if (!m) continue;
    const n = Number(m[1]);
    if (seen.has(n)) continue;
    seen.add(n);
    out.push({ number: n, title: m[2].trim(), thumb: ep.thumbnail || null, url: ep.url || null, site: ep.site || null });
  }
  return out.sort((a, b) => a.number - b.number);
}

/**
 * Locally curated English-dub availability. AniList does not publish audio-track data, so Akari
 * marks the well-established dubbed catalogue; everything else is subtitled-only.
 */
const DUBBED_IDS = new Set([
  16498, 20958, 99147, 104578, 110277, 101922, 113415, 1535, 21459, 21856, 11061, 21087, 21, 5114, 20954, 21519,
  11757, 20605, 127230, 171627, 21355, 189046, 21507, 20755, 20665, 101759, 154587, 9253, 124194, 195604, 195516,
  189123, 213805, 178083, 206814, 235, 966, 152677, 140842,
]);

const cat = IDS;

async function main() {
  const media = [];
  for (let i = 0; i < IDS.length; i += 8) {
    const ids = IDS.slice(i, i + 8);
    process.stdout.write(`Fetching ${ids.length} titles (${i + 1}–${i + ids.length} of ${IDS.length})... `);
    const batch = await fetchBatch(ids);
    media.push(...batch);
    console.log(`got ${batch.length}`);
    await sleep(900);
  }

  const byId = new Map(media.map((m) => [m.id, m]));
  const catalog = [];

  for (const m of media) {
    if (!m || m.isAdult || !m.title || !m.coverImage?.extraLarge) continue;
    if (m.format === 'MUSIC') continue;
    const title = m.title.english || m.title.romaji || m.title.native;
    const description = cleanText(m.description) || 'No synopsis has been published for this title yet.';
    const startDate = dateToISO(m.startDate);
    const endDate = dateToISO(m.endDate);

    // ---- Episodes ----
    const streamed = parseStreamingEpisodes(m.streamingEpisodes);
    let episodes = [];
    const realCount = m.episodes || null;
    // Trust the public streaming-episode list only when it is a clean 1..N run that fits the
    // title's real episode count. AniList sometimes carries a franchise-wide list on sequels.
    const contiguous =
      streamed.length > 0 &&
      streamed[0].number === 1 &&
      streamed.every((e, i) => e.number === i + 1) &&
      (realCount == null || streamed.length <= realCount);
    if (contiguous) {
      episodes = streamed.slice(0, 60).map((e) => ({
        number: e.number,
        title: e.title,
        thumbnail: e.thumb,
        sourceUrl: e.url,
        sourceSite: e.site,
        airedAt: addDaysISO(startDate, (e.number - 1) * 7),
      }));
    }
    if (episodes.length === 0) {
      let count;
      if (realCount) count = realCount;
      else if (m.status === 'RELEASING' && m.nextAiringEpisode) count = Math.max(m.nextAiringEpisode.episode - 1, 1);
      else count = 0;
      count = Math.min(count, 24);
      for (let n = 1; n <= count; n++) {
        episodes.push({
          number: n,
          title: count === 1 && m.format === 'MOVIE' ? 'Feature Film' : `Episode ${n}`,
          thumbnail: null,
          sourceUrl: null,
          sourceSite: null,
          airedAt: addDaysISO(startDate, (n - 1) * 7),
        });
      }
    }

    const totalEpisodes =
      realCount || (m.nextAiringEpisode ? Math.max(m.nextAiringEpisode.episode - 1, episodes.length) : episodes.length) || episodes.length;

    // ---- Relations (catalogue only) ----
    const relations = [];
    const relSeen = new Set();
    for (const edge of m.relations?.edges || []) {
      const node = edge.node;
      if (!node || !cat.includes(node.id) || node.id === m.id || relSeen.has(node.id)) continue;
      relSeen.add(node.id);
      relations.push({ id: node.id, relationType: edge.relationType });
    }

    // ---- Recommendations (catalogue only) ----
    const recommendations = [];
    const recSeen = new Set();
    for (const rec of m.recommendations?.nodes || []) {
      const r = rec.mediaRecommendation;
      if (!r || !cat.includes(r.id) || r.id === m.id || recSeen.has(r.id)) continue;
      recSeen.add(r.id);
      recommendations.push(r.id);
    }

    const tags = (m.tags || [])
      .filter((t) => !t.isMediaSpoiler && !t.isGeneralSpoiler && t.rank >= 55)
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 8)
      .map((t) => t.name);

    const links = (m.externalLinks || [])
      .filter((l) => l.url && l.site)
      .slice(0, 6)
      .map((l) => ({ site: l.site, url: l.url, type: l.type || 'INFO' }));

    const trailer = m.trailer && m.trailer.site === 'youtube' && m.trailer.id ? m.trailer.id : null;

    catalog.push({
      id: m.id,
      slug: `${slugify(title)}-${m.id}`,
      title,
      romajiTitle: m.title.romaji || null,
      nativeTitle: m.title.native || null,
      synonyms: (m.synonyms || []).slice(0, 4),
      description,
      cover: m.coverImage.extraLarge || m.coverImage.large,
      coverColor: m.coverImage.color || '#8b7cf6',
      banner: m.bannerImage || null,
      genres: m.genres || [],
      audio: DUBBED_IDS.has(m.id) ? ['sub', 'dub'] : ['sub'],
      tags,
      format: m.format || 'TV',
      status: m.status || 'FINISHED',
      season: m.season || null,
      seasonYear: m.seasonYear || m.startDate?.year || null,
      startDate,
      endDate,
      totalEpisodes,
      duration: m.duration || (m.format === 'MOVIE' ? 100 : m.format === 'TV_SHORT' ? 12 : 24),
      score: m.averageScore ?? null,
      popularity: m.popularity || 0,
      favourites: m.favourites || 0,
      trending: m.trending || 0,
      source: m.source || null,
      country: m.countryOfOrigin || 'JP',
      studios: (m.studios?.nodes || []).map((s) => s.name),
      trailer,
      externalLinks: links,
      nextAiring: m.nextAiringEpisode
        ? { episode: m.nextAiringEpisode.episode, airingAt: m.nextAiringEpisode.airingAt }
        : null,
      relations,
      recommendations,
      characters: (m.characters?.nodes || []).map((c) => ({
        id: c.id,
        name: c.name?.full || 'Unknown',
        image: c.image?.medium || null,
      })),
      episodes,
      episodesAreEstimated: !contiguous,
    });
  }

  // Sort by popularity for stable output & neat diffs
  catalog.sort((a, b) => b.popularity - a.popularity);

  const payload = {
    source: 'AniList GraphQL API (public)',
    attribution: 'Metadata and artwork © AniList contributors — https://anilist.co',
    generatedAt: new Date().toISOString(),
    titles: catalog.length,
    anime: catalog,
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(payload, null, 1));
  console.log(`\nWrote ${catalog.length} titles -> ${OUT} (${(fs.statSync(OUT).size / 1024).toFixed(1)} KB)`);

  const statusCounts = {};
  let epTotal = 0;
  let realEpTotal = 0;
  for (const a of catalog) {
    statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
    epTotal += a.episodes.length;
    if (!a.episodesAreEstimated) realEpTotal += a.episodes.length;
  }
  console.log('Status:', statusCounts);
  console.log(`Episodes stored: ${epTotal} (${realEpTotal} with real titles)`);
  console.log('Releasing with weekly slot:', catalog.filter((a) => a.status === 'RELEASING' && a.nextAiring).map((a) => `${a.title} (ep ${a.nextAiring.episode}, ${new Date(a.nextAiring.airingAt * 1000).toISOString()})`).join('\n  '));
  console.log('Genres:', [...new Set(catalog.flatMap((a) => a.genres))].sort().join(', '));
  console.log('Dubbed titles:', catalog.filter((a) => a.audio.includes('dub')).length, '/', catalog.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
