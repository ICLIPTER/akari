const query = `{
  trending: Page(perPage: 20) { media(type: ANIME, sort: TRENDING_DESC, isAdult: false) { id title { english romaji } format status seasonYear episodes averageScore popularity } }
  popular: Page(perPage: 25) { media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) { id title { english romaji } format status seasonYear episodes averageScore } }
  top: Page(perPage: 15) { media(type: ANIME, sort: SCORE_DESC, isAdult: false) { id title { english romaji } format seasonYear episodes averageScore } }
  airing: Page(perPage: 20) { media(type: ANIME, sort: POPULARITY_DESC, status: RELEASING, isAdult: false) { id title { english romaji } format seasonYear episodes averageScore nextAiringEpisode { episode airingAt } } }
}`;
const res = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query }) });
const j = await res.json();
if (j.errors) { console.log(JSON.stringify(j.errors)); process.exit(1); }
const label = (m) => `${m.id} | ${m.title.english || m.title.romaji} | ${m.format} | ${m.status || ''} | ${m.seasonYear} | ep=${m.episodes} | score=${m.averageScore}`;
for (const k of ['trending', 'popular', 'top', 'airing']) {
  console.log('== ' + k.toUpperCase() + ' ==');
  for (const m of j.data[k].media) console.log(label(m) + (m.nextAiringEpisode ? ` | next=${m.nextAiringEpisode.episode}@${new Date(m.nextAiringEpisode.airingAt * 1000).toISOString()}` : ''));
}
