# Akari — Anime, illuminated.

Akari is a complete, production-quality anime **discovery** web app: browse a curated catalogue, filter and search it, follow a weekly schedule, track a personal list and watch history, and step through episode pages — all in a flat, near-black interface with a lavender accent.

> **Demo playback notice.** Akari does not host, proxy, scrape, or link to licensed anime streams. The watch page plays **clearly labelled open sample films** (Blender Foundation open movies and public test clips) in place of episodes. Akari is a portfolio/demo project, is not affiliated with Miruro or any anime licensor, and uses its own name, lantern-spark logo, copy and assets.

---

## Highlights

- **Home** — auto-rotating featured hero, genre chip rail, catalogue tabs (Newest / Popular / Top Rated) with pagination and audio pills, a 5-column poster grid, a ranked **Top Airing** sidebar and trending / movie rails.
- **Search & Browse** — Miruro-style filter row: genre popover with counts, audio track filter (subtitled / dubbed), format, status, year, sort, reset and an expandable extra-filters panel. All state is URL-driven (`?q=&genre=&audio=&format=&status=&year=&sort=&page=`) so results are shareable and bookmarkable. Results appear as a responsive poster grid.
- **Trending** — season headline (Winter / Spring / Summer / Fall), year selector and ranked wide cards with cover art, native title, synopsis, AL/MAL links and popularity meta.
- **Schedule** — "next up" strip, format filters, week navigator, oversized day rail and time-grouped release slots computed from the weekly airing patterns in the catalogue. Empty days are handled gracefully.
- **Anime detail** — banner with overlapping cover rail, watch-later and external links (AniList / MyAnimeList), fact list, tabs for Overview / Characters / Artwork / Episodes, trailer embed (YouTube nocookie), relations, recommendations and genres.
- **Watch** — custom HTML5 player (play/pause, seek with buffered track, skip ±10s, volume, speed, captions toggle, PiP, native fullscreen, "Lights Off" mode, autoplay / auto-next / shortcuts preferences, keyboard shortcuts, resume from history), episode info card with audio selector (where supported) and demo-source picker, downloadable sample stream, share action, scrollable episode rail with spoiler toggle / filter / list-grid layouts, and a Seasons panel built from relations.
- **My List** — bookmarks with search, sort (recently added, title, score, year), "pick for me" random selection, episode progress, remove, and empty state.
- **History** — continue-watching entries grouped per title, resume links, per-episode and per-title removal, clear-all confirmation.
- **About / 404 / Preferences** — profile popover exposes real local actions (My List, History, show notices again, clear local data) and the two dismissible notice bars persist their state.
- **Local-first** — watchlist, history, recent searches, player preferences, notice state live in `localStorage` under `akari-library-v1`; no account or backend is required. The catalogue is bundled, so the app works offline after the first load.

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
| `/about` | How Akari works, demo policy, attribution |
| `*` | Not found |

Each page is lazy-loaded as its own route chunk (`React.lazy` + `Suspense`), wrapped in an error boundary keyed by pathname.

---

## Tech stack

| Layer | Choice |
|---|---|
| UI | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4 (CSS-only `@theme` tokens in `src/index.css`, no `tailwind.config.*`), Geist Variable via `@fontsource-variable/geist` |
| Routing | React Router |
| Data fetching / cache | TanStack Query v5 (`src/lib/queryClient.ts`, `src/hooks/useCatalog.ts`) |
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
npm test           # vitest run (70 tests across filters/format/schedule/searchParams)
```

`scripts/explore.mjs` and `scripts/probe.mjs` are small developer queries against the public AniList GraphQL API used while curating the catalogue; they are not part of the app runtime.

### Refreshing the catalogue (optional)

```bash
npm run catalog    # node scripts/build-catalog.mjs → rewrites src/data/catalog.json
```

The generator pulls public metadata from the AniList GraphQL API (titles, descriptions, cover/banner art, scores, genres, studios, relations, recommendations, characters, trailer IDs) and writes a snapshot of 59 titles with over 1,000 episode entries. The snapshot is committed, so the app runs without network access to AniList. Because the reference's own private JSON API is never called or decoded, Akari's data layer is fully independent of it.

---

## Project structure

```
akari/
├─ docs/miruro-audit.md         REA-derived design audit + live re-verification notes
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
│  │                            LoadingSkeleton, EmptyState, ErrorMessage, ErrorBoundary, Toaster
│  ├─ pages/                    Home, Search, Explore, Schedule, AnimeDetail, Watch,
│  │                            MyList, History, About, NotFound
│  ├─ hooks/                    useCatalog (TanStack Query wrappers), useDebouncedValue, …
│  ├─ lib/                      api.ts (local async data layer), filters.ts, format.ts,
│  │                            schedule.ts, searchParams.ts, sampleStreams.ts, queryClient.ts
│  ├─ store/                    useLibraryStore (persisted), useToastStore
│  ├─ data/catalog.json         bundled catalogue snapshot
│  └─ types/anime.ts            shared types
```

### Data flow

1. Pages call hooks in `src/hooks/useCatalog.ts`, which wrap the async functions in `src/lib/api.ts` with TanStack Query keys and caching (`staleTime` 5–10 min, `keepPreviousData` for searches).
2. `api.ts` reads the bundled `catalog.json` through `src/lib/filters.ts` (filtering, sorting, pagination, suggestions, genre/year counts, home/explore/schedule builders). A short simulated delay lets loading skeletons render; swapping in a live provider later means changing only this module.
3. Search/filter state lives in the URL (`src/lib/searchParams.ts` is the single source of truth for parsing and serialising query params).
4. Playback state is mapped deterministically to a sample film by `pickStream(animeId, episodeNumber)` in `src/lib/sampleStreams.ts`, and the watch page also lets the viewer pick any sample source explicitly.

### Local persistence

`useLibraryStore` (Zustand + `persist`, key `akari-library-v1`) keeps:

- `watchlist` — saved title ids with timestamps
- `history` — per-episode progress, duration, audio track, completion flag (max 80 entries)
- `recentSearches` — last 6 unique queries
- `preferences` — autoplay, auto-next, hide spoilers, preferred audio, volume, muted
- notice dismissal flags

Clearing local data from the profile menu resets the library and preferences while keeping notice state consistent.

---

## Demo playback policy

- All playable media comes from `SAMPLE_STREAMS` in `src/lib/sampleStreams.ts`: openly licensed Blender Foundation films (*Big Buck Bunny*, *Sintel*, *Elephants Dream*) and a public-domain MDN clip, streamed from their public hosts (W3C media, Internet Archive, MDN, test-videos.co.uk).
- These are **not** anime episodes. The player, info card, toolbar, page metadata and About page label them as demo samples, and each stream carries its studio, licence and licence URL.
- If a sample host is unreachable or playback errors, the player shows an inline error panel with retry and a link to pick another demo source; the rest of the page keeps working.
- No third-party stream resolver, embed, iframe of a streaming site, or downloader is used. The only third-party embeds are official YouTube trailers on detail pages (nocookie domain, loaded only on click).

---

## Quality notes

- **Accessibility**: skip link, landmark roles, labelled controls and icon buttons, `aria-pressed`/`aria-current`/`aria-selected`/`role="tablist"` semantics, keyboard-operable tabs, sidebar and dropdowns (Escape to close, focus-visible rings), `prefers-reduced-motion` handling, alt text and skeleton fallbacks for lazy images.
- **Performance**: route-level code splitting, manual vendor chunks (`vendor-react`, `vendor-query`, `vendor-state`), lazy images with `IntersectionObserver`, debounced search input, memoised derived lists.
- **Resilience**: every route is wrapped in an error boundary that can reset; unknown ids render a helpful 404/empty state; failed remote images fall back to a gradient placeholder; video errors offer retry and source switching.
- **Responsive**: verified at 1440×1000 and 390×844 across all routes — no horizontal overflow; mobile uses a slide-out navigation drawer, collapsible header search and stacked layouts.

### Verification

```text
npm run typecheck   ✓ clean
npm test -- --run   ✓ 4 files, 70 tests passed
npm run build       ✓ built (index ≈427 kB / gzip ≈113 kB, WatchPage ≈50 kB)
```

Manual browser checks covered the routes above at desktop and mobile widths (console/page errors: none), including search filters and reset, genre pills, bookmark add → My List, episode selection and audio switch, demo-source switching, episode filter and layout toggle, shortcuts dialog, lights-off mode, sample playback, history recording, schedule week navigation and format filters, detail tabs and trailer embed, notice dismiss/restore persistence, profile menu, hero rotation, and the mobile drawer and search.

---

## Attribution & independence

- Anime metadata and imagery are sourced from the **AniList GraphQL API** and remain the property of their respective rights holders. Akari displays attribution and links back to AniList on detail pages.
- Sample films are © their creators under the licences listed in `src/lib/sampleStreams.ts` (Creative Commons / public domain).
- Visual and UX research is documented in `docs/miruro-audit.md`, including the live re-verification addendum and the explicit list of what Akari adopts, changes and avoids. Akari is an independent project and is not affiliated with, endorsed by, or connected to Miruro.
