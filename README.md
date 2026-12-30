# Akari — Anime, illuminated.

Akari is a complete anime **discovery** web app: search and browse the live AniList catalogue, follow a weekly broadcast schedule, explore seasonal line-ups, track a personal list and watch history, and step through episode pages — all in a flat, near-black interface with a lavender accent.

> **Playback notice.** Akari does not host, proxy, scrape, embed or link to unlicensed anime streams. The watch page plays **clearly labelled open sample films** (Blender Foundation open movies and public test clips) in place of episodes, and surfaces **official licensed provider links** from AniList metadata (Crunchyroll, YouTube, Bilibili TV, etc.) so you can watch a title where it is actually available. Akari is an independent project, is not affiliated with Miruro or any anime licensor, and uses its own name, lantern-spark logo, copy and assets.

---

## Highlights

- **Home** — auto-rotating featured hero, genre chip rail, catalogue tabs (Newest / Popular / Top Rated) with pagination and audio pills, a 5-column poster grid, a ranked **Top Airing** sidebar and trending / movie rails — all populated live from AniList.
- **Search & Browse** — Miruro-style filter row: genre popover, audio track filter (subtitled / dubbed), format, status, year, sort, reset and an expandable extra-filters panel. All state is URL-driven (`?q=&genre=&audio=&format=&status=&year=&sort=&page=`) so results are shareable and bookmarkable. Results appear as a responsive poster grid with honest pagination (`Page 1 of 2 · 39 titles · 24 per page`, capped counts shown as `5,000+`).
- **Trending** — season headline (Winter / Spring / Summer / Fall), year selector and ranked wide cards with cover art, native title, synopsis, AL/MAL links and popularity meta. Live seasonal line-ups for any season and year.
- **Schedule** — "next up" strip, format filters, week navigator, oversized day rail and time-grouped release slots built from the next 8 days of live AniList broadcast times. Empty days are handled gracefully.
- **Anime detail** — banner with overlapping cover rail, watch-later and external links (AniList / MyAnimeList), fact list, tabs for Overview / Characters / Artwork / Episodes, trailer embed (YouTube nocookie), relations, recommendations, genres and an "Official & legal links" section.
- **Watch** — custom HTML5 player (play/pause, seek with buffered track, skip ±10s, volume, speed, captions toggle, PiP, native fullscreen, "Lights Off" mode, autoplay / auto-next / shortcuts preferences, keyboard shortcuts, resume from history), episode info card with audio selector (where supported) and demo-source picker, downloadable sample stream, share action, a **Watch officially** row of licensed providers from AniList, a scrollable episode rail with spoiler toggle / filter / list-grid layouts, and a Seasons panel built from relations.
- **My List** — bookmarks with search, sort (recently added, title, score, year), "pick for me" random selection, episode progress, remove, and empty state. Saved ids that are not in the snapshot are hydrated live from AniList in one batched request.
- **History** — continue-watching entries grouped per title, resume links, per-episode and per-title removal, clear-all confirmation, also hydrated live.
- **About / 404 / Preferences** — profile popover exposes real local actions (My List, History, show notices again, clear local data) and the two dismissible notice bars persist their state.
- **Local-first** — watchlist, history, recent searches, player preferences and notice state live in `localStorage` under `akari-library-v1`; no account or backend is required. Live API answers are cached briefly under `akari-anilist-v1:*`, and the bundled 59-title snapshot keeps the app usable when AniList is unreachable (every affected view says so).

---

## Routes

| Route | Page |
|---|---|
| `/` | Home |
| `/search` | Search & browse (URL-driven filters, sorting, pagination) |
| `/explore`, `/trending` | Seasonal trending / discovery |
| `/schedule` | Weekly airing schedule |
| `/anime/:id`, `/anime/:id/:slug` | Anime detail (`?tab=overview\|characters\|artwork\|episodes`) |
| `/watch/:id`, `/watch/:id/:slug` | Watch page (`?ep=&audio=sub\|dub`) |
| `/my-list` | Saved titles |
| `/history` | Watch history |
| `/about` | How Akari works, playback policy, attribution |
| `*` | Not found |

Each page is lazy-loaded as its own route chunk (`React.lazy` + `Suspense`), wrapped in an error boundary keyed by pathname.

---

## Tech stack

| Layer | Choice |
|---|---|
| UI | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4 (CSS-only `@theme` tokens in `src/index.css`, no `tailwind.config.*`), Geist Variable via `@fontsource-variable/geist` |
| Routing | React Router |
| Data source | AniList public GraphQL API (`https://graphql.anilist.co`), with bundled snapshot fallback |
| Data fetching / cache | TanStack Query v5 (`src/lib/queryClient.ts`, `src/hooks/useCatalog.ts`) + a paced, cached GraphQL client (`src/lib/anilist.ts`) |
| Client state | Zustand with `persist` (`src/store/useLibraryStore.ts`) |
| Icons | Lucide React |
| Tests | Vitest (`src/lib/__tests__`) |

### Design tokens

`src/index.css` defines the full theme:

- Surfaces: `ink-950 #080808` page, `ink-900 #0e0e0e` panels, `ink-800 #141414` controls, `ink-700 #1a1a1a` hover, hairline borders `rgba(245,245,245,.1)`.
- Accents: lavender `iris-400 #b5a8ff` (active tabs, selected episode, focus), amber `ember-400 #f5b942` (scores, highlights, notice stripe), green `mint-400 #34c759` (demo notice stripe).
- Text: `mist-50 #f5f5f5` → `mist-500 #696969`.
- Flat 8px radii for panels/controls, fully rounded pills for chips/buttons, no decorative glows. Utilities: `surface`, `surface-soft`, `notice-bar`, `text-gradient`, `range-akari`, `skeleton`, `schedule-day`, `.lights-off`.

---

## Getting started

Requires Node 20+ (built and verified with the versions in `package-lock.json`).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit && vite build → dist/
npm run preview    # serve dist/ at http://localhost:4173
npm run typecheck  # tsc --noEmit
npm test           # vitest run (98 tests across 5 files)
```

`scripts/explore.mjs` and `scripts/probe.mjs` are small developer queries against the public AniList GraphQL API used while developing; they are not part of the app runtime. The live app calls AniList directly from the browser — no API key or backend is needed.

### Refreshing the offline snapshot (optional)

```bash
npm run catalog    # node scripts/build-catalog.mjs → rewrites src/data/catalog.json
```

The generator pulls public metadata from the AniList GraphQL API (titles, descriptions, cover/banner art, scores, genres, studios, relations, recommendations, characters, trailer IDs) and writes a snapshot of 59 titles with over 1,000 episode entries. The snapshot is committed and only used as a fallback; it is never the primary source when AniList is reachable. Akari never calls or decodes the reference site's private API.

---

## Project structure

```
akari/
├─ docs/miruro-audit.md         REA-derived design audit + live re-verification + live-data addendum
├─ scripts/                     catalogue generator + AniList dev probes
├─ public/favicon.svg           lantern-spark mark
├─ src/
│  ├─ App.tsx                   routes (lazy pages, error boundary)
│  ├─ main.tsx                  fonts, QueryClient, Router
│  ├─ index.css                 Tailwind v4 @theme tokens + utilities
│  ├─ components/
│  │  ├─ layout/                Header, Sidebar, SearchBar, Footer, Layout (notice bars)
│  │  ├─ home/                  HeroCarousel, GenreRail, CatalogTabs, ContinueWatching, TopAiring
│  │  ├─ anime/                 AnimeCard, AnimeWideCard, AnimeRowCard, AnimeGrid, AnimeCarousel
│  │  ├─ watch/                 VideoPlayer, EpisodeList
│  │  ├─ schedule/              ScheduleCalendar
│  │  └─ ui/                    Logo, Button, Badge, Tabs, Select, LazyImage, Pagination,
│  │                            LoadingSkeleton, EmptyState, ErrorMessage, ErrorBoundary, Toaster,
│  │                            SourceNote
│  ├─ pages/                    Home, Search, Explore, Schedule, AnimeDetail, Watch,
│  │                            MyList, History, About, NotFound
│  ├─ hooks/                    useCatalog (TanStack Query wrappers), useDebouncedValue, …
│  ├─ lib/                      api.ts (live-first data layer with snapshot fallback),
│  │                            anilist.ts (GraphQL client, queue, cache, registry),
│  │                            anilistQueries.ts (GraphQL documents), anilistMap.ts (mapping,
│  │                            query building, pagination helpers), filters.ts, format.ts,
│  │                            schedule.ts, searchParams.ts, sampleStreams.ts, queryClient.ts
│  ├─ store/                    useLibraryStore (persisted), useToastStore
│  ├─ data/catalog.json         bundled 59-title offline snapshot
│  └─ types/anime.ts            shared types
```

### Data flow

1. Pages call hooks in `src/hooks/useCatalog.ts`, which wrap the async functions in `src/lib/api.ts` with TanStack Query keys (`home`, `seasonal`, `schedule`, `search`, `detail`, `suggestions`, `byIds`). Defaults: `staleTime` 5 min, `gcTime` 30 min, `retry: 1`, no refetch on window focus or reconnect.
2. `api.ts` tries the live AniList client first and falls back to the bundled snapshot when AniList is unreachable, rate-limited, timed out, or returns an error. Every live result carries `source: 'live' | 'snapshot'`; snapshot fallbacks render a `SourceNote` disclosure on Home, Search, Explore, Detail, Watch and Schedule.
3. Search/filter state lives in the URL (`src/lib/searchParams.ts` is the single source of truth for parsing and serialising query params).
4. Playback state is mapped deterministically to a sample film by `pickStream(animeId, episodeNumber)` in `src/lib/sampleStreams.ts`; the watch page also lets the viewer pick any sample source explicitly and links out to official licensed providers.

### Live AniList client (`src/lib/anilist.ts`)

AniList's public API allows **30 requests per minute per IP** and answers slowly on cold queries, so the client is deliberately conservative:

- **Serialised priority queue** — every request waits its turn; suggestions, detail and slug lookups are high priority, browse/shelves are normal priority. Requests start at least **2.1 s** apart.
- **Timeouts and rate limits** — a **30 s** deadline covers the whole exchange (AniList sometimes sends headers early and stalls while streaming the body). A `429` is retried once only when the server's wait hint is ≤ 10 s; otherwise the call fails over to the snapshot.
- **Bounded cache** — memory + `localStorage` under `akari-anilist-v1:*`, max 40 stored entries / 80 memory entries, with TTLs: home 10 min, search 10 min, seasonal 15 min, schedule 5 min, detail 30 min, ids 30 min, suggestions 15 min (empty suggestions are not cached).
- **In-memory registry** — every mapped title seen anywhere is kept for the session so cards, detail pages and the library resolve instantly; detailed records win over compact cards, and schedule entries merge `nextAiringEpisode` without clobbering details.
- **Pagination normalisation** — AniList caps totals at 5,000 and reports inconsistent page-1 totals for search (e.g. "one piece" reports 5000 on page 1 but 39 on page 2). Page 1 of a browse query asks page 2 for its `pageInfo` in the same round trip and `resolvePageInfo` takes the smallest uncapped total; when both are capped the UI shows `5,000+`.
- **Seasonal queries** — these are the slowest calls on AniList (observed cold runs from 6 s to 47 s, and occasional timeouts). The query is a single page of 30 sorted by `[TRENDING_DESC, POPULARITY_DESC]`; while it loads, Explore shows a labelled snapshot preview if the bundled snapshot has at least six titles for that season, then swaps to live data when it arrives.
- **Search wording quirk** — AniList's `search` only matches near-complete tokens ("att" returns nothing, "attack" works). An empty live text result falls back to the snapshot, and an error/timeout falls back to the snapshot; deliberate cancellations (`AbortError`) are rethrown and never trigger fallback.
- **Dub availability** — AniList has no dub-track field, so the Dubbed filter and badges use a curated list of 40 well-known English-dubbed AniList ids.
- **Detail & library** — detail loads full metadata, relations, recommendations and up to 60 episode entries; saved ids not in the snapshot are hydrated with one batched `id_in` request (50 per page).

### Local persistence

`useLibraryStore` (Zustand + `persist`, key `akari-library-v1`) keeps:

- `watchlist` — saved title ids with timestamps
- `history` — per-episode progress, duration, audio track, completion flag (max 80 entries)
- `recentSearches` — last 6 unique queries
- `preferences` — autoplay, auto-next, hide spoilers, preferred audio, volume, muted
- notice dismissal flags

Clearing local data from the profile menu resets the library and preferences while keeping notice state consistent.

---

## Playback policy

- All playable media comes from `SAMPLE_STREAMS` in `src/lib/sampleStreams.ts`: openly licensed Blender Foundation films (*Big Buck Bunny*, *Sintel*, *Elephants Dream*) and public-domain / public test clips, streamed from their public hosts (W3C media, Internet Archive, MDN, test-videos.co.uk).
- These are **not** anime episodes. The player, info card, toolbar, page metadata and About page label them as demo samples, and each stream carries its studio, licence and licence URL.
- If a sample host is unreachable or playback errors, the player shows an inline error panel with retry and a link to pick another demo source; the rest of the page keeps working.
- **Official provider links**: AniList metadata lists licensed streaming sites for many titles. The watch page shows a "Watch officially" row and the detail page an "Official & legal links" section; both open the provider in a new tab. Akari does not embed, proxy, mirror or resolve streams from those providers.
- No third-party stream resolver, embed, iframe of a streaming site, or downloader is used. The only third-party embeds are official YouTube trailers on detail pages (nocookie domain, loaded only on click).

---

## Quality notes

- **Accessibility**: skip link, landmark roles, labelled controls and icon buttons, `aria-pressed`/`aria-current`/`aria-selected`/`role="tablist"` semantics, keyboard-operable tabs, sidebar and dropdowns (Escape to close, focus-visible rings), `prefers-reduced-motion` handling, alt text and skeleton fallbacks for lazy images.
- **Performance**: route-level code splitting, manual vendor chunks (`vendor-react`, `vendor-query`, `vendor-state`), lazy images with `IntersectionObserver`, debounced search input, memoised derived lists, cached/paced API reads.
- **Resilience**: every route is wrapped in an error boundary that can reset; unknown ids render a helpful 404/empty state; failed remote images fall back to a gradient placeholder; video errors offer retry and source switching; AniList failures fall back to the bundled snapshot with a visible note.
- **Responsive**: verified at 1440×1000 and 390×844 across all routes — no horizontal overflow; mobile uses a slide-out navigation drawer, collapsible header search and stacked layouts.

### Verification

```text
npm run typecheck   ✓ clean
npm test -- --run   ✓ 5 files, 98 tests passed
npm run build       ✓ built (index ≈449.5 kB / gzip ≈119.8 kB, WatchPage ≈51 kB)
```

Browser checks with Playwright (1440×1000 and 390×844, no console/page errors, no horizontal overflow) covered:

- **Live home** — cold load ≈7 s, live hero, shelves and poster grid, no snapshot note.
- **Live search** — `?q=one piece` returned "39 titles", 24 cards on page 1 and 15 on page 2; `?q=frieren` returned 6 live results after a slow cold request.
- **Live trending** — Fall 2026 top 30 loaded live; Explore shows a labelled snapshot preview while the seasonal query is pending and settles on live data.
- **Live detail / watch** — non-snapshot title `154587` (Frieren) loaded with tabs, relations, recommendations, 28 episodes, "Watch officially" provider links, sample video playback and no errors.
- **Live schedule** — today's live slots and all seven day buttons; 10 entries on Wednesday 30 Dec 2026.
- **My List / History** — saved live-only id `195604` (Black Clover Season 2) hydrated via `BY_IDS_QUERY` alongside snapshot id `16498`, with no false "unavailable" badge.
- **Offline fallback** — blocking `graphql.anilist.co` renders Home, Search, Explore and Schedule from the snapshot with `SourceNote` disclosures; deliberate network failures are the only console errors.
- **Suggestions** — typing "frie" shows live suggestions and keyboard navigation opens the detail page.
- **Mobile 390×844** — Home, Search, Trending, Detail and Watch all keep `scrollWidth === clientWidth`.

Manual browser checks also covered search filters and reset, genre pills, bookmark add → My List, episode selection and audio switch, demo-source switching, episode filter and layout toggle, shortcuts dialog, lights-off mode, sample playback, history recording, schedule week navigation and format filters, detail tabs and trailer embed, notice dismiss/restore persistence, profile menu, hero rotation, and the mobile drawer and search.

> **Latency note:** AniList's cold queries (especially seasonal and older detail requests) can take 15–45 s; Akari queues and caches them, shows loading states, and falls back to the snapshot if a request exceeds the 30 s deadline.

---

## Attribution & independence

- Anime metadata and imagery are sourced live from the **AniList GraphQL API** (with a bundled snapshot fallback) and remain the property of their respective rights holders. Akari displays attribution and links back to AniList on detail pages.
- Official streaming links point to licensed providers listed on AniList; Akari does not host or stream their content.
- Sample films are © their creators under the licences listed in `src/lib/sampleStreams.ts` (Creative Commons / public domain / public test media).
- Visual and UX research is documented in `docs/miruro-audit.md`, including the live re-verification addendum, the live-data addendum and the explicit list of what Akari adopts, changes and avoids. Akari is an independent project and is not affiliated with, endorsed by, or connected to Miruro.
