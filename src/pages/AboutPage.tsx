import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Accessibility,
  Bookmark,
  CalendarDays,
  Clapperboard,
  Compass,
  Database,
  ExternalLink,
  Film,
  HardDrive,
  History as HistoryIcon,
  Info,
  Lock,
  Play,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { LogoMark } from '@/components/ui/Logo';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useLibraryStore } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ALL_ANIME, ATTRIBUTION, CATALOG_GENERATED_AT, getAllGenres } from '@/lib/api';
import { DEMO_STREAM_NOTICE, SITE_TAGLINE } from '@/lib/constants';
import { SAMPLE_STREAMS } from '@/lib/sampleStreams';
import { cn } from '@/lib/utils';

const EPISODE_COUNT = ALL_ANIME.reduce((sum, anime) => sum + anime.episodes.length, 0);
const RELEASING_COUNT = ALL_ANIME.filter((anime) => anime.status === 'RELEASING').length;
const DUBBED_COUNT = ALL_ANIME.filter((anime) => anime.audio.includes('dub')).length;
const GENRE_COUNT = getAllGenres().length;
const GENERATED_LABEL = new Date(CATALOG_GENERATED_AT).toLocaleDateString('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const FEATURES = [
  {
    icon: Search,
    title: 'Search that understands anime',
    body: 'Live AniList search with keyboard-navigable suggestions, plus genre, year, status, format and sub/dub filters, sorting and pagination on the browse page.',
    tone: 'iris',
  },
  {
    icon: Compass,
    title: 'Seasonal discovery',
    body: 'Explore live seasonal line-ups for any Winter, Spring, Summer or Fall, alongside trending, popular, top-rated and airing shelves on the home page.',
    tone: 'ember',
  },
  {
    icon: CalendarDays,
    title: 'Weekly broadcast schedule',
    body: 'A local-time calendar of every airing title with live countdowns, format filters, day-by-day browsing and next/previous week projections.',
    tone: 'mint',
  },
  {
    icon: Bookmark,
    title: 'A list that stays yours',
    body: 'Bookmark any title in one tap. My List sorts, filters and picks a random title when you cannot decide what to watch next.',
    tone: 'iris',
  },
  {
    icon: HistoryIcon,
    title: 'Progress that remembers',
    body: 'Episode, audio preference, timestamp and completion are saved per episode, so Resume and Mark completed always do what they say.',
    tone: 'ember',
  },
  {
    icon: Clapperboard,
    title: 'A real custom player',
    body: 'Keyboard shortcuts, variable speed, ±10 second skips, fullscreen, lights-off mode, autoplay, auto-next and spoiler-blurred episode lists.',
    tone: 'mint',
  },
] as const;

const TONE_CLASSES: Record<string, string> = {
  iris: 'bg-iris-400/15 text-iris-300',
  ember: 'bg-ember-400/12 text-ember-300',
  mint: 'bg-mint-400/12 text-mint-300',
};

const STORED_ITEMS = [
  { icon: Bookmark, label: 'My List', detail: 'Titles you bookmarked, with the date each was added.' },
  { icon: HistoryIcon, label: 'Watch history', detail: 'Per-episode progress, timestamps, duration, audio track and completion.' },
  { icon: Search, label: 'Recent searches', detail: 'Your last six search queries, used for quick suggestions.' },
  { icon: Play, label: 'Player preferences', detail: 'Autoplay, auto-next, spoiler blur, preferred audio, volume and mute.' },
  { icon: Database, label: 'AniList response cache', detail: 'Short-lived copies of recent API answers (akari-anilist-v1:*) keep navigation fast and stay within the rate limit.' },
];

const STACK = ['React 19', 'TypeScript', 'Vite', 'Tailwind CSS v4', 'React Router', 'TanStack Query', 'Zustand', 'Lucide'];

const eyebrowClass = 'mb-1.5 flex items-center gap-2 text-[11px] font-medium tracking-[0.16em] uppercase';

export default function AboutPage() {
  useDocumentTitle('About');
  const clearLibrary = useLibraryStore((state) => state.clearLibrary);
  const resetNotice = useLibraryStore((state) => state.resetNotice);
  const watchlistCount = useLibraryStore((state) => state.watchlist.length);
  const historyCount = useLibraryStore((state) => state.history.length);
  const [confirming, setConfirming] = useState(false);

  const handleClear = () => {
    clearLibrary();
    resetNotice();
    setConfirming(false);
    toast('Local library, history and preferences cleared', 'info');
  };

  const hasLocalData = watchlistCount > 0 || historyCount > 0;

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-2.5 pt-3 pb-6 sm:gap-9">
      {/* Hero */}
      <section className="rounded-lg border border-white/10 bg-ink-900 px-5 py-7 sm:px-8 sm:py-9">
        <div className="flex flex-col items-start gap-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3">
              <LogoMark className="h-11 w-11" />
              <div>
                <p className="text-[11px] font-medium tracking-[0.18em] text-iris-300 uppercase">About Akari</p>
                <p className="text-[15px] font-semibold text-mist-50">{SITE_TAGLINE}</p>
              </div>
            </div>
            <h1 className="mt-5 text-[28px] leading-tight font-bold tracking-tight text-mist-50 sm:text-[34px]">
              A lantern for your <span className="text-gradient">next favourite story</span>.
            </h1>
            <p className="mt-3.5 max-w-xl text-[13.5px] leading-relaxed text-mist-400">
              Akari is an original, self-contained anime discovery and streaming demo. It pairs a fast, thoughtful catalogue
              experience — live AniList search, seasonal discovery, schedule, list and history — with transparently labelled
              open sample films inside a fully custom player.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Badge tone="iris">Original branding</Badge>
              <Badge tone="mint">Local-first · no account</Badge>
              <Badge tone="amber">Demo sample streams</Badge>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link to="/trending" className={buttonClasses({ variant: 'primary', size: 'md', className: 'h-10' })}>
                <Compass aria-hidden="true" className="h-4 w-4" />
                Explore trending
              </Link>
              <Link to="/search" className={buttonClasses({ variant: 'secondary', size: 'md', className: 'h-10' })}>
                <Search aria-hidden="true" className="h-4 w-4" />
                Search titles
              </Link>
            </div>
          </div>

          {/* Lantern crest */}
          <div className="hidden shrink-0 lg:block" aria-hidden="true">
            <div className="flex h-48 w-48 flex-col items-center justify-center gap-3 rounded-lg border border-white/10 bg-ink-800">
              <LogoMark className="h-20 w-20" />
              <span className="text-[10px] font-medium tracking-[0.24em] text-mist-500 uppercase">Anime, illuminated</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section aria-labelledby="about-features-heading">
        <SectionHeading
          id="about-features-heading"
          eyebrow="What is inside"
          title="Everything here actually works"
          subtitle="No placeholder buttons or dead links. Every control you see is wired to real state, real routing or clearly explained sample playback."
          accent="iris"
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body, tone }) => (
            <article
              key={title}
              className="flex flex-col gap-3 rounded-lg border border-white/[0.08] bg-ink-900 p-5 transition-colors hover:border-white/[0.16]"
            >
              <span className={cn('flex h-10 w-10 items-center justify-center rounded-lg', TONE_CLASSES[tone])}>
                <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
              </span>
              <h3 className="text-[15px] leading-snug font-semibold text-mist-50">{title}</h3>
              <p className="text-[13px] leading-relaxed text-mist-400">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Playback */}
      <section aria-labelledby="about-playback-heading" className="overflow-hidden rounded-lg border border-white/10 bg-ink-900">
        <div className="border-b border-white/[0.07] p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <p className={cn(eyebrowClass, 'text-ember-300')}>
                <Film aria-hidden="true" className="h-3.5 w-3.5" />
                Playback, honestly explained
              </p>
              <h2 id="about-playback-heading" className="text-xl font-bold tracking-tight text-mist-50 sm:text-2xl">
                Demo playback with open sample films
              </h2>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-mist-200">{DEMO_STREAM_NOTICE}</p>
              <p className="mt-2.5 text-[13px] leading-relaxed text-mist-400">
                Every watch page tells you which open film is playing, who made it and under which licence. Episode navigation,
                audio selection, resume timestamps, completion tracking, autoplay and auto-next are real features of the player —
                they simply run against these open works instead of copyrighted episodes. Choosing “Dub” or “Sub” changes how
                Akari displays and remembers your preference for a title; it cannot change the language of the sample film’s own
                soundtrack.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Badge tone="amber">Always labelled “Demo sample”</Badge>
              <Badge tone="mint">No pirated streams</Badge>
              <Badge tone="iris">No third-party video hosts</Badge>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <h3 className="text-[11px] font-medium tracking-[0.16em] text-iris-300 uppercase">
            Sample sources · {SAMPLE_STREAMS.length} open works
          </h3>
          <ul className="mt-3.5 grid gap-3 md:grid-cols-2">
            {SAMPLE_STREAMS.map((stream) => (
              <li
                key={stream.id}
                className="flex flex-col gap-2 rounded-lg border border-white/[0.07] bg-ink-800/60 p-4 transition-colors hover:border-iris-400/30"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-mist-50">{stream.title}</p>
                    <p className="mt-0.5 text-[11px] font-medium text-mist-400">
                      {stream.studio} · <span className="uppercase">{stream.kind}</span>
                    </p>
                  </div>
                  <Badge tone="amber" size="sm">{stream.license}</Badge>
                </div>
                <p className="text-xs leading-relaxed text-mist-400">{stream.blurb}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <a
                    href={stream.src}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-ink-800 px-2.5 py-1 text-[11px] font-medium text-mist-200 transition-colors hover:border-iris-400/50 hover:text-white"
                  >
                    Source file
                    <ExternalLink aria-hidden="true" className="h-3 w-3" />
                  </a>
                  <a
                    href={stream.licenseUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-ink-800 px-2.5 py-1 text-[11px] font-medium text-mist-200 transition-colors hover:border-iris-400/50 hover:text-white"
                  >
                    Licence deed
                    <ExternalLink aria-hidden="true" className="h-3 w-3" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Catalogue & attribution */}
      <section aria-labelledby="about-catalogue-heading">
        <SectionHeading
          id="about-catalogue-heading"
          eyebrow="Catalogue & attribution"
          title="Live AniList metadata, with an offline safety net"
          subtitle="Every page queries AniList’s public GraphQL API straight from your browser for browsing, search, seasonal line-ups, details and schedules. A bundled 59-title snapshot takes over automatically when AniList is slow, rate-limited or unreachable — and the interface says so."
          accent="mint"
        />

        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { value: '5,000+', label: 'Live titles per query' },
            { value: EPISODE_COUNT.toLocaleString('en-US'), label: 'Offline snapshot episodes' },
            { value: RELEASING_COUNT, label: 'Airing in snapshot' },
            { value: DUBBED_COUNT, label: 'Snapshot dub titles' },
            { value: GENRE_COUNT, label: 'Official genres' },
            { value: GENERATED_LABEL, label: 'Snapshot date' },
          ].map(({ value, label }) => (
            <div key={label} className="flex flex-col gap-1 rounded-lg border border-white/[0.08] bg-ink-900 p-4">
              <span className="text-xl leading-tight font-bold tracking-tight text-mist-50 sm:text-[22px]">{value}</span>
              <span className="text-[10.5px] font-medium tracking-[0.12em] text-mist-500 uppercase">{label}</span>
            </div>
          ))}
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <article className="flex gap-4 rounded-lg border border-white/[0.08] bg-ink-900 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-mint-400/12 text-mint-300">
              <Database aria-hidden="true" className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h3 className="text-[15px] font-semibold text-mist-50">Metadata & artwork</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-mist-400">
                {ATTRIBUTION}. Synopses, scores, characters, banners, covers, airing schedules, external provider links and
                episode lists are fetched live from AniList in your browser, answered from a short-lived local cache when
                possible, and come from the bundled snapshot when the API is unavailable. All of it belongs to the
                respective rights holders.
              </p>
              <a
                href="https://anilist.co"
                target="_blank"
                rel="noreferrer noopener"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-iris-300 transition-colors hover:text-white"
              >
                Visit AniList
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>

          <article className="flex gap-4 rounded-lg border border-white/[0.08] bg-ink-900 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-iris-400/15 text-iris-300">
              <Clapperboard aria-hidden="true" className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h3 className="text-[15px] font-semibold text-mist-50">What live data includes — and doesn’t</h3>
              <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-[13px] leading-relaxed text-mist-400 marker:text-iris-400">
                <li>AniList allows 30 requests per minute per IP, so Akari queues and paces requests and caches recent answers for 5–30 minutes.</li>
                <li>Browse results are capped at AniList’s 5,000-entry pagination limit; titles past that depth aren’t reachable through filters alone.</li>
                <li>Long-running titles list their first 60 episodes; totals always show the full count.</li>
                <li>AniList has no dub-track field, so the Dubbed filter and badges use a small curated list of well-known English dubs.</li>
                <li>If AniList is unreachable or rate-limited, the bundled 59-title snapshot fills in with a visible “offline snapshot” note.</li>
                <li>Official streaming links point to licensed providers — Akari never embeds or mirrors them. Trailers load from YouTube’s privacy-enhanced domain only after you press play.</li>
              </ul>
            </div>
          </article>
        </div>
      </section>

      {/* Privacy / local data */}
      <section aria-labelledby="about-privacy-heading" className="overflow-hidden rounded-lg border border-white/10 bg-ink-900">
        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
          <div className="p-5 sm:p-6">
            <p className={cn(eyebrowClass, 'text-mint-300')}>
              <Lock aria-hidden="true" className="h-3.5 w-3.5" />
              Privacy by architecture
            </p>
            <h2 id="about-privacy-heading" className="text-xl font-bold tracking-tight text-mist-50 sm:text-2xl">
              Your data never leaves this browser
            </h2>
            <p className="mt-2.5 max-w-2xl text-[13px] leading-relaxed text-mist-400">
              Akari has no accounts, analytics or backend of its own. Your list, history, recent searches and player preferences
              are stored in <code className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[12px] text-iris-200">localStorage</code>{' '}
              under the key <code className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[12px] text-iris-200">akari-library-v1</code>,
              and short-lived API answers sit under <code className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[12px] text-iris-200">akari-anilist-v1:*</code>.
              Loading a page sends requests directly from your browser to AniList and its artwork CDN. Clearing your browser
              storage or using the control on the right wipes everything Akari stored locally.
            </p>
            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {STORED_ITEMS.map(({ icon: Icon, label, detail }) => (
                <li key={label} className="flex gap-3 rounded-lg border border-white/[0.07] bg-ink-800/50 p-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-iris-300">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-mist-100">{label}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-mist-400">{detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col justify-center gap-4 border-t border-white/[0.07] bg-ink-950/50 p-5 sm:p-6 lg:border-t-0 lg:border-l">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-iris-400/15 text-iris-300">
              <HardDrive aria-hidden="true" className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h3 className="text-[16px] font-semibold text-mist-50">Local data on this device</h3>
              <p className="mt-1.5 text-[13px] text-mist-400">
                {watchlistCount} saved {watchlistCount === 1 ? 'title' : 'titles'} · {historyCount} history{' '}
                {historyCount === 1 ? 'entry' : 'entries'}
              </p>
            </div>

            {!confirming ? (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={!hasLocalData}
                className={buttonClasses({ variant: 'danger', size: 'md', className: 'w-full' })}
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
                Clear local library & preferences
              </button>
            ) : (
              <div
                role="group"
                aria-label="Confirm clearing local data"
                className="rounded-lg border border-rose-400/25 bg-rose-500/10 p-3.5"
              >
                <p className="text-xs leading-relaxed font-medium text-rose-100">
                  This removes your list, watch history, recent searches and player preferences from this browser. It cannot be
                  undone.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleClear}
                    className={buttonClasses({ variant: 'danger', size: 'sm', className: 'bg-rose-500 text-white hover:bg-rose-400' })}
                  >
                    Yes, clear everything
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                  >
                    <X aria-hidden="true" className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                </div>
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-mist-500">
              {hasLocalData
                ? 'Your data is stored only on this device and is not synced anywhere.'
                : 'There is nothing stored on this device yet.'}
            </p>
          </div>
        </div>
      </section>

      {/* Independence + accessibility + stack */}
      <section aria-labelledby="about-independence-heading" className="grid gap-3 lg:grid-cols-3">
        <article className="flex flex-col gap-3 rounded-lg border border-white/[0.08] bg-ink-900 p-5 sm:p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-ember-400/12 text-ember-300">
            <ShieldCheck aria-hidden="true" className="h-[18px] w-[18px]" />
          </span>
          <h2 id="about-independence-heading" className="text-[16px] font-semibold text-mist-50">
            Independent & original
          </h2>
          <p className="text-[13px] leading-relaxed text-mist-400">
            Akari is not affiliated with, endorsed by or connected to Miruro, AniList, YouTube, the Blender Foundation or any
            anime studio or streaming platform. The Akari name, lantern-spark logo and demo film selection are its own; the
            interface is a separate demo build. All series titles, artwork and trademarks remain the property of their respective
            owners.
          </p>
        </article>

        <article className="flex flex-col gap-3 rounded-lg border border-white/[0.08] bg-ink-900 p-5 sm:p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint-400/12 text-mint-300">
            <Accessibility aria-hidden="true" className="h-[18px] w-[18px]" />
          </span>
          <h2 className="text-[16px] font-semibold text-mist-50">Built for everyone</h2>
          <ul className="list-disc space-y-1.5 pl-4 text-[13px] leading-relaxed text-mist-400 marker:text-mint-400">
            <li>Skip link, semantic landmarks and visible focus rings.</li>
            <li>Keyboard-operable menus, carousels, tabs, dialog and player shortcuts.</li>
            <li>Live regions for toasts, toasts for list/history changes and descriptive ARIA labels.</li>
            <li>Reduced-motion support and flat colour fallbacks when remote artwork fails.</li>
          </ul>
        </article>

        <article className="flex flex-col gap-3 rounded-lg border border-white/[0.08] bg-ink-900 p-5 sm:p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-iris-400/15 text-iris-300">
            <Info aria-hidden="true" className="h-[18px] w-[18px]" />
          </span>
          <h2 className="text-[16px] font-semibold text-mist-50">Under the hood</h2>
          <p className="text-[13px] leading-relaxed text-mist-400">
            A typed data layer keeps the UI separate from a queued, cached AniList GraphQL client with an offline snapshot
            fallback. TanStack Query manages async reads and refreshes, and every route is code-split behind a suspense loader
            with an error boundary.
          </p>
          <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
            {STACK.map((item) => (
              <span
                key={item}
                className="rounded-md border border-white/[0.08] bg-ink-800 px-2.5 py-1 text-[11px] font-medium text-mist-200"
              >
                {item}
              </span>
            ))}
          </div>
        </article>
      </section>

      {/* Closing CTA */}
      <section className="flex flex-col items-center rounded-lg border border-white/10 bg-ink-900 px-6 py-8 text-center sm:py-10">
        <LogoMark className="h-10 w-10" />
        <h2 className="mt-4 text-xl font-bold tracking-tight text-white sm:text-2xl">Ready to find your next story?</h2>
        <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-mist-400">
          Search thousands of titles from AniList, follow the weekly schedule and start building a list that stays with you.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Link to="/search" className={buttonClasses({ variant: 'primary', size: 'md', className: 'h-10' })}>
            <Search aria-hidden="true" className="h-4 w-4" />
            Start browsing
          </Link>
          <Link to="/schedule" className={buttonClasses({ variant: 'secondary', size: 'md', className: 'h-10' })}>
            <CalendarDays aria-hidden="true" className="h-4 w-4" />
            Weekly schedule
          </Link>
        </div>
      </section>
    </div>
  );
}
