const query = `query ($ids: [Int]) {
  Page(perPage: 5) { media(id_in: $ids, type: ANIME) {
    id title { english romaji }
    episodes nextAiringEpisode { episode airingAt }
    streamingEpisodes { title thumbnail url site }
    airingSchedule(perPage: 4) { nodes { episode airingAt } }
    relations { edges { relationType node { id title { english romaji } format } } }
    characters(perPage: 3, sort: [ROLE, RELEVANCE, ID]) { nodes { name { full } image { medium } } }
    recommendations(perPage: 3) { nodes { mediaRecommendation { id title { english romaji } } } }
  } }
}`;
const res = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables: { ids: [16498, 195604, 204011, 21, 154587] } }) });
const j = await res.json();
if (j.errors) { console.log(JSON.stringify(j.errors)); process.exit(1); }
for (const m of j.data.Page.media) {
  console.log('==', m.id, m.title.english || m.title.romaji, 'eps', m.episodes, 'next', JSON.stringify(m.nextAiringEpisode), 'sched', JSON.stringify(m.airingSchedule.nodes));
  console.log('  streamingEpisodes:', m.streamingEpisodes?.length, JSON.stringify(m.streamingEpisodes?.slice(0, 2)));
  console.log('  rel:', m.relations.edges.slice(0, 4).map(e => `${e.relationType}:${e.node.title.english || e.node.title.romaji}`).join(' | '));
  console.log('  chars:', m.characters.nodes.length, 'recs:', m.recommendations.nodes.filter(n => n.mediaRecommendation).length);
}
