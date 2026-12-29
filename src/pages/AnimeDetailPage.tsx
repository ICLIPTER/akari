import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BookmarkCheck,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Globe2,
  Info,
  Play,
  Plus,
  Radio,
  SearchX,
  Star,
  Tag,
  Users,
} from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { Tabs, type TabOption } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { DetailSkeleton } from '@/components/ui/LoadingSkeleton';
import { SourceNote } from '@/components/ui/SourceNote';
import { AnimeCarousel } from '@/components/anime/AnimeCarousel';
import { EpisodeList } from '@/components/watch/EpisodeList';
import { useAnimeDetail } from '@/hooks/useCatalog';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useNow } from '@/hooks/useNow';
import { useLibraryStore } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { ATTRIBUTION, type DetailData } from '@/lib/api';
import {
  audioLabel,
  episodeCountLabel,
  formatCompact,
  formatCountdown,
  formatDate,
  formatLabel,
  formatRuntimeLabel,
  formatScore,
  formatYear,
  seasonLabel,
  statusLabel,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime } from '@/types/anime';

type DetailTab = 'overview' | 'characters' | 'artwork' | 'episodes';

const TAB_VALUES: DetailTab[] = ['overview', 'characters', 'artwork', 'episodes'];

const RELATION_LABELS: Record<string, string> = {
  SEQUEL: 'Sequel',
  PREQUEL: 'Prequel',
  SIDE_STORY: 'Side story',
  ALTERNATIVE: 'Alternative',
  PARENT: 'Parent story',
  SPIN_OFF: 'Spin-off',
  SUMMARY: 'Summary',
  CHARACTER: 'Character',
};

const SOURCE_LABELS: Record<string, string> = {
  ORIGINAL: 'Original',
  MANGA: 'Manga',
  LIGHT_NOVEL: 'Light novel',
  VISUAL_NOVEL: 'Visual novel',
  VIDEO_GAME: 'Video game',
  NOVEL: 'Novel',
  DOUJINSHI: 'Doujinshi',
  ANIME: 'Anime',
  WEB_NOVEL: 'Web novel',
  LIVE_ACTION: 'Live action',
  GAME: 'Game',
  COMIC: 'Comic',
  MULTIMEDIA_PROJECT: 'Multimedia project',
  PICTURE_BOOK: 'Picture book',
  OTHER: 'Other',
};

/** Extracts a clean 11-character YouTube video id from the raw provider field (which may contain whitespace). */
function extractYouTubeId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/(?:v=|\/embed\/|youtu\.be\/|\/shorts\/|\/watch\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

function relationLabel(type: string): string {
  const cleaned = type.replace(/_/g, ' ').toLowerCase();
  return RELATION_LABELS[type] ?? cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function isHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export default function AnimeDetailPage() {
  const { id, slug } = useParams<{ id: string; slug?: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, isPending, isError, refetch } = useAnimeDetail(id);

  const anime = data?.anime ?? null;

  const tabParam = searchParams.get('tab');
  const tab: DetailTab = TAB_VALUES.includes(tabParam as DetailTab) ? (tabParam as DetailTab) : 'overview';
  const setTab = (next: DetailTab) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'overview') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true, preventScrollReset: true });
  };

  useDocumentTitle(anime ? anime.title : isPending ? 'Title' : 'Title not found');

  // Canonical URL: always include the slug once the title resolves.
  useEffect(() => {
    if (!anime) return;
    if (slug !== anime.slug) {
      const query = searchParams.toString();
      navigate(`/anime/${anime.id}/${anime.slug}${query ? `?${query}` : ''}`, { replace: true });
    }
  }, [anime, slug, navigate, searchParams]);

  if (isPending) {
    return (
      <div className="px-2.5 pt-3">
        <div className="mx-auto w-full max-w-[1440px]">
          <DetailSkeleton />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <ErrorMessage
          title="This title could not be loaded"
          message="We couldn't load this title from AniList. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  if (!data || !anime) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={SearchX}
          title="We couldn't find that title"
          description="AniList has no anime with that id. The link may be mistyped, or the title may have been removed from the database."
          action={
            <>
              <Link to="/search" className={buttonClasses({ variant: 'primary', size: 'md' })}>
                Search the catalogue
              </Link>
              <Link to="/" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
                Back home
              </Link>
            </>
          }
        />
      </div>
    );
  }

  return <DetailView anime={anime} data={data} tab={tab} setTab={setTab} />;
}

function DetailView({
  anime,
  data,
  tab,
  setTab,
}: {
  anime: Anime;
  data: DetailData;
  tab: DetailTab;
  setTab: (tab: DetailTab) => void;
}) {
  const [trailerPlaying, setTrailerPlaying] = useState(false);
  const [factsExpanded, setFactsExpanded] = useState(false);
  const now = useNow(30_000);

  const inList = useLibraryStore((state) => state.watchlist.some((entry) => entry.animeId === anime.id));
  const toggleWatchlist = useLibraryStore((state) => state.toggleWatchlist);
  const preferredAudio = useLibraryStore((state) => state.preferences.preferredAudio);
  const preferredTrack = anime.audio.includes(preferredAudio) ? preferredAudio : (anime.audio[0] ?? 'sub');

  const trailerId = useMemo(() => extractYouTubeId(anime.trailer), [anime.trailer]);
  const firstEpisode = anime.episodes.find((episode) => episode.number === 1) ?? anime.episodes[0] ?? null;
  const watchHref = firstEpisode
    ? `/watch/${anime.id}/${anime.slug}?ep=${firstEpisode.number}&audio=${preferredTrack}`
    : `/watch/${anime.id}/${anime.slug}?audio=${preferredTrack}`;
  const hasEpisodes = anime.episodes.length > 0;

  const streamingLinks = anime.externalLinks.filter((link) => link.type === 'STREAMING' && isHttpUrl(link.url));
  const infoLinks = anime.externalLinks.filter((link) => link.type === 'INFO' && isHttpUrl(link.url));
  const socialLinks = anime.externalLinks.filter((link) => link.type === 'SOCIAL' && isHttpUrl(link.url));

  const nextAiring = anime.nextAiring;
  const nextAiringTime = nextAiring ? nextAiring.airingAt * 1000 : null;
  const airingNow =
    nextAiringTime != null && nextAiringTime <= now && now - nextAiringTime < (anime.duration || 24) * 60000;

  const tabs: TabOption<DetailTab>[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'characters', label: 'Characters' },
    { value: 'artwork', label: 'Artwork' },
    { value: 'episodes', label: 'Episodes' },
  ];

  const handleBookmark = () => {
    const added = toggleWatchlist(anime.id);
    toast(added ? `Added “${anime.title}” to My List` : `Removed “${anime.title}” from My List`, added ? 'success' : 'info');
  };

  const bannerSrc = anime.banner || anime.cover;
  const malUrl = `https://myanimelist.net/search/all?q=${encodeURIComponent(anime.title)}`;

  const chipClass =
    'inline-flex h-[26px] items-center gap-1.5 rounded-full border border-ember-400/30 bg-ember-400/[0.14] px-3 text-[11.5px] leading-none font-semibold text-ember-300';

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-2.5 pt-3 pb-6">
      <SourceNote source={data.source} />

      {/* Wide banner */}
      <section aria-label={`${anime.title} banner`} className="relative h-[170px] w-full overflow-hidden rounded-lg bg-ink-900 sm:h-[220px] lg:h-[250px]">
        <LazyImage
          src={bannerSrc}
          alt=""
          fallbackColor={anime.coverColor}
          eager
          sizes="(max-width: 1440px) 100vw, 1421px"
          className={cn('h-full w-full object-cover', !anime.banner && 'object-[center_28%]')}
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/30 to-ink-950/10" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-ink-950/60 via-transparent to-transparent" />
        <nav aria-label="Breadcrumb" className="sr-only">
          <ol>
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Link to="/search">Browse</Link>
            </li>
            <li aria-current="page">{anime.title}</li>
          </ol>
        </nav>
      </section>

      {/* Overlapping content grid: main column first on mobile, cover rail on the left at desktop */}
      <div className="relative z-10 -mt-[56px] grid gap-6 px-1 sm:-mt-[98px] sm:px-5 lg:-mt-[116px] lg:grid-cols-[230px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-7">
        <div className="order-2 flex min-w-0 flex-col gap-4 lg:order-1 lg:col-start-1 lg:row-start-1">
          <div className="relative aspect-[220/320] w-[142px] overflow-hidden rounded-lg border border-white/10 bg-ink-800 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.95)] sm:w-[190px] lg:w-full">
            <LazyImage
              src={anime.cover}
              alt={`${anime.title} cover art`}
              fallbackColor={anime.coverColor}
              fallbackLabel={anime.title.slice(0, 2).toUpperCase()}
              eager
              sizes="(max-width: 1024px) 190px, 230px"
            />
          </div>

          {/* Primary actions: wide WATCH NOW + square bookmark, then equal AL / MAL buttons */}
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              {hasEpisodes ? (
                <Link
                  to={watchHref}
                  className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-md border border-white/10 bg-ink-800 px-4 text-[13px] font-bold tracking-[0.04em] text-mist-50 uppercase transition-colors hover:border-white/20 hover:bg-ink-700"
                >
                  <Play aria-hidden="true" className="h-3.5 w-3.5 shrink-0 fill-current" />
                  <span className="truncate">Watch Now</span>
                </Link>
              ) : (
                <Link
                  to="/schedule"
                  className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-md border border-white/10 bg-ink-800 px-3 text-[12px] font-bold tracking-[0.04em] text-mist-50 uppercase transition-colors hover:border-white/20 hover:bg-ink-700"
                >
                  <CalendarClock aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span className="truncate">TBA · Schedule</span>
                </Link>
              )}
              <button
                type="button"
                onClick={handleBookmark}
                aria-pressed={inList}
                aria-label={inList ? `Remove ${anime.title} from My List` : `Add ${anime.title} to My List`}
                title={inList ? 'Remove from My List' : 'Add to My List'}
                className={cn(
                  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border transition-colors active:scale-[0.98]',
                  inList
                    ? 'border-iris-400/60 bg-iris-400/25 text-iris-200'
                    : 'border-white/10 bg-ink-800 text-mist-100 hover:border-white/20 hover:bg-ink-700',
                )}
              >
                {inList ? <BookmarkCheck aria-hidden="true" className="h-4 w-4" /> : <Plus aria-hidden="true" className="h-4 w-4" />}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={`https://anilist.co/anime/${anime.id}`}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`Open ${anime.title} on AniList`}
                title="Open on AniList"
                className="inline-flex h-11 items-center justify-center rounded-md border border-white/10 bg-ink-800 px-2 text-[13px] font-extrabold tracking-wide text-mist-50 transition-colors hover:border-iris-400/50 hover:bg-iris-400/20 hover:text-iris-200"
              >
                AL
              </a>
              <a
                href={malUrl}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`Search ${anime.title} on MyAnimeList`}
                title="Search on MyAnimeList"
                className="inline-flex h-11 items-center justify-center rounded-md border border-white/10 bg-ink-800 px-2 text-[13px] font-extrabold tracking-wide text-mist-50 transition-colors hover:border-iris-400/50 hover:bg-iris-400/20 hover:text-iris-200"
              >
                MAL
              </a>
            </div>
          </div>

          {/* Next airing */}
          {nextAiring && (
            <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-ink-900 p-3">
              <span
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-md',
                  airingNow ? 'bg-mint-400/15 text-mint-300' : 'bg-ember-400/12 text-ember-300',
                )}
              >
                <Radio aria-hidden="true" className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold tracking-[0.12em] text-mist-500 uppercase">
                  {airingNow ? 'Airing now' : 'Next episode'}
                </p>
                <p className="mt-0.5 truncate text-[12px] font-semibold text-mist-100">
                  Episode {nextAiring.episode}
                  {nextAiringTime != null && !airingNow && (
                    <span className="font-normal text-mist-400"> · in {formatCountdown(nextAiringTime, now)}</span>
                  )}
                </p>
              </div>
              <Link
                to="/schedule"
                className="shrink-0 rounded-md border border-white/10 bg-ink-800 px-2.5 py-1.5 text-[11px] font-semibold text-mist-200 transition-colors hover:border-white/20 hover:text-white"
              >
                Schedule
              </Link>
            </div>
          )}

          {/* Fact card */}
          <div className="rounded-lg border border-white/10 bg-ink-900 p-3.5">
            <dl className="flex flex-col">
              <FactRow label="Episodes" value={episodeCountLabel(anime)} />
              <FactRow label="Start Date" value={formatDate(anime.startDate)} />
              <FactRow label="End Date" value={anime.endDate ? formatDate(anime.endDate) : anime.status === 'RELEASING' ? 'Airing' : 'TBA'} />
              <FactRow label="Country" value={anime.country || 'JP'} />

              {factsExpanded && (
                <>
                  <FactRow label="Format" value={formatLabel(anime.format)} />
                  <FactRow label="Runtime" value={formatRuntimeLabel(anime)} />
                  <FactRow label="Status" value={statusLabel(anime.status)} />
                  <FactRow
                    label="Season"
                    value={anime.season ? `${seasonLabel(anime.season)} ${anime.seasonYear ?? ''}`.trim() : '—'}
                  />
                  <FactRow label="Studio" value={anime.studios.length > 0 ? anime.studios.join(', ') : '—'} />
                  <FactRow
                    label="Source"
                    value={anime.source ? (SOURCE_LABELS[anime.source] ?? anime.source.replace(/_/g, ' ').toLowerCase()) : '—'}
                  />
                  <FactRow label="Audio" value={audioLabel(anime.audio)} />
                  <FactRow label="Popularity" value={`#${formatCompact(anime.popularity)}`} />
                  <FactRow label="Favourites" value={formatCompact(anime.favourites)} />
                </>
              )}
            </dl>

            <button
              type="button"
              onClick={() => setFactsExpanded((value) => !value)}
              aria-expanded={factsExpanded}
              className="mt-2 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-ink-800 text-[12px] font-medium text-mist-200 transition-colors hover:border-white/20 hover:bg-ink-700 hover:text-white"
            >
              {factsExpanded ? (
                <>
                  Show less <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Show more <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>

          {/* Official links */}
          {(streamingLinks.length > 0 || infoLinks.length > 0 || socialLinks.length > 0) && (
            <div className="rounded-lg border border-white/10 bg-ink-900 p-3.5">
              <h2 className="text-[11px] font-bold tracking-[0.14em] text-mist-300 uppercase">Official &amp; legal links</h2>
              <p className="mt-1.5 text-[11px] leading-relaxed text-mist-500">
                Akari does not host or link to unauthorized streams. Follow these provider links to watch through official
                services.
              </p>
              <div className="mt-3 flex flex-col gap-2.5">
                {streamingLinks.length > 0 && <LinkGroup label="Streaming" links={streamingLinks} />}
                {infoLinks.length > 0 && <LinkGroup label="Information" links={infoLinks} />}
                {socialLinks.length > 0 && <LinkGroup label="Social" links={socialLinks} />}
              </div>
            </div>
          )}
        </div>

        {/* Main column — nudged up so the tabs sit on the banner's lower edge like the reference */}
        <div className="order-1 min-w-0 lg:order-2 lg:col-start-2 lg:row-start-1 lg:-mt-4">
          <div className="-mx-1 rounded-t-lg bg-gradient-to-b from-ink-950/55 via-ink-950/75 to-ink-950 px-1 pt-1 pb-1 sm:px-2">
            <h1
              id="detail-title"
              className="text-[24px] leading-[1.15] font-bold tracking-[-0.02em] text-mist-50 sm:text-[28px]"
            >
              {anime.title}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className={chipClass}>{formatLabel(anime.format)}</span>
              <span className={chipClass}>{formatYear(anime.startDate)}</span>
              <span className={chipClass}>
                {anime.status === 'RELEASING' && <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-mint-400" />}
                {statusLabel(anime.status)}
              </span>
              <span className={chipClass}>{formatScore(anime.score)}</span>
              {anime.season && <span className={chipClass}>{seasonLabel(anime.season)}</span>}
              {anime.audio.includes('dub') && <span className={chipClass}>Sub · Dub</span>}
            </div>
          </div>

          <Tabs
            ariaLabel="Title sections"
            options={tabs}
            value={tab}
            onChange={setTab}
            size="md"
            uppercase={false}
            idPrefix="detail"
            fullWidth
            className="mt-3"
          />

          <div
            id={`detail-panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`detail-tab-${tab}`}
            className="mt-3 animate-fade-in"
          >
            {tab === 'overview' && (
              <div className="flex flex-col gap-4">
                <section className="rounded-lg border border-white/10 bg-ink-900 p-4 sm:p-5">
                  <h2 className="sr-only">Synopsis</h2>
                  <p className="text-[13.5px] leading-[1.7] whitespace-pre-line text-mist-300 sm:text-[14px]">
                    {anime.description || 'No synopsis has been published for this title yet.'}
                  </p>

                  {anime.genres.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-1.5">
                      {anime.genres.map((genre) => (
                        <Link
                          key={genre}
                          to={`/search?genre=${encodeURIComponent(genre)}&sort=popularity`}
                          className="rounded-md border border-white/10 bg-ink-800 px-2.5 py-1 text-[11.5px] font-medium text-mist-300 transition-colors hover:border-iris-400/50 hover:text-white"
                        >
                          {genre}
                        </Link>
                      ))}
                    </div>
                  )}

                  {anime.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-3">
                      <Tag aria-hidden="true" className="mr-1 h-3.5 w-3.5 text-mist-500" />
                      {anime.tags.map((tag) => (
                        <span key={tag} className="rounded-md bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-mist-400">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                {/* Trailer */}
                {trailerId && (
                  <section className="overflow-hidden rounded-lg border border-white/10 bg-ink-900">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5 pb-3 sm:px-5">
                      <div>
                        <h2 className="text-[15px] font-bold text-mist-50">Official trailer</h2>
                        <p className="mt-0.5 text-[11.5px] text-mist-500">Loaded from YouTube only when you press play.</p>
                      </div>
                      <a
                        href={`https://www.youtube.com/watch?v=${trailerId}`}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-ink-800 px-2.5 py-1.5 text-[11px] font-semibold text-mist-200 transition-colors hover:border-white/20 hover:text-white"
                      >
                        Open on YouTube
                        <ExternalLink aria-hidden="true" className="h-3 w-3" />
                      </a>
                    </div>
                    <div className="relative aspect-video w-full overflow-hidden border-t border-white/[0.07] bg-black">
                      {trailerPlaying ? (
                        <iframe
                          key={trailerId}
                          src={`https://www.youtube-nocookie.com/embed/${trailerId}?autoplay=1&rel=0&modestbranding=1`}
                          title={`${anime.title} — official trailer`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          referrerPolicy="strict-origin-when-cross-origin"
                          allowFullScreen
                          loading="lazy"
                          className="absolute inset-0 h-full w-full border-0"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setTrailerPlaying(true)}
                          aria-label={`Play the official trailer for ${anime.title}`}
                          className="group absolute inset-0 block h-full w-full cursor-pointer"
                        >
                          <LazyImage
                            src={`https://i.ytimg.com/vi/${trailerId}/hqdefault.jpg`}
                            alt=""
                            fallbackColor={anime.coverColor}
                            fallbackLabel="Trailer"
                            sizes="(max-width: 1024px) 100vw, 1000px"
                            className="transition-transform duration-700 group-hover:scale-[1.03]"
                          />
                          <span aria-hidden="true" className="absolute inset-0 bg-black/25 transition-colors group-hover:bg-black/15" />
                          <span className="absolute top-1/2 left-1/2 inline-flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-iris-400 text-ink-950 shadow-xl transition-transform duration-200 group-hover:scale-105 sm:h-[68px] sm:w-[68px]">
                            <Play aria-hidden="true" className="ml-1 h-7 w-7 fill-current" />
                          </span>
                          <span className="absolute bottom-3 left-3 rounded-md border border-white/10 bg-black/65 px-2.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md">
                            Play trailer · {anime.title}
                          </span>
                        </button>
                      )}
                    </div>
                  </section>
                )}

                {/* Seasons & related */}
                {data.related.length > 0 && <RelatedSection related={data.related} />}

                {/* Where to watch (official) */}
                {streamingLinks.length > 0 && (
                  <section className="rounded-lg border border-white/10 bg-ink-900 p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-iris-400/15 text-iris-300">
                        <Globe2 aria-hidden="true" className="h-4.5 w-4.5" />
                      </span>
                      <div>
                        <h2 className="text-[15px] font-bold text-mist-50">Where to watch officially</h2>
                        <p className="mt-1 text-[12px] leading-relaxed text-mist-400">
                          Availability varies by region. These links open the title on licensed platforms in a new tab — Akari
                          is not affiliated with them.
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {streamingLinks.map((link) => (
                        <a
                          key={`${link.site}-${link.url}`}
                          href={link.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-ink-800 px-3 py-1.5 text-[12px] font-semibold text-mist-100 transition-colors hover:border-iris-400/50 hover:text-white"
                        >
                          {link.site}
                          <ExternalLink aria-hidden="true" className="h-3 w-3 text-mist-400" />
                        </a>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {tab === 'characters' && (
              <div className="rounded-lg border border-white/10 bg-ink-900 p-4 sm:p-5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-[16px] font-bold text-mist-50">Characters &amp; voice cast</h2>
                    <p className="mt-1 text-[12px] text-mist-400">Character artwork and names from AniList.</p>
                  </div>
                  <Badge tone="iris">{anime.characters.length} characters</Badge>
                </div>
                {anime.characters.length === 0 ? (
                  <EmptyState
                    compact
                    icon={Users}
                    title="No characters listed"
                    description="The metadata provider has not published character details for this title yet."
                    className="mt-5"
                  />
                ) : (
                  <ul className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                    {anime.characters.map((character) => (
                      <li key={character.id}>
                        <article className="group flex flex-col items-center rounded-lg border border-white/[0.07] bg-ink-800/50 p-2.5 text-center transition-colors hover:border-iris-400/40">
                          <span className="relative aspect-[3/4] w-full overflow-hidden rounded-md bg-ink-800">
                            <LazyImage
                              src={character.image}
                              alt={`${character.name} character art`}
                              fallbackColor={anime.coverColor}
                              fallbackLabel={character.name.slice(0, 2).toUpperCase()}
                              sizes="(max-width: 640px) 45vw, 200px"
                              className="transition-transform duration-500 group-hover:scale-105"
                            />
                          </span>
                          <h3 className="mt-2.5 line-clamp-2 text-[13px] leading-snug font-semibold text-mist-50">
                            {character.name}
                          </h3>
                        </article>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {tab === 'artwork' && (
              <div className="rounded-lg border border-white/10 bg-ink-900 p-4 sm:p-5">
                <h2 className="text-[16px] font-bold text-mist-50">Artwork</h2>
                <p className="mt-1 text-[12px] text-mist-400">
                  Cover and banner art supplied by AniList contributors. All artwork belongs to its respective rights holders.
                </p>
                <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
                  <figure className="overflow-hidden rounded-lg border border-white/10 bg-ink-800/50">
                    <div className="relative aspect-[2/3] w-full">
                      <LazyImage
                        src={anime.cover}
                        alt={`${anime.title} cover art`}
                        fallbackColor={anime.coverColor}
                        fallbackLabel={anime.title.slice(0, 2).toUpperCase()}
                        sizes="240px"
                      />
                    </div>
                    <figcaption className="flex items-center justify-between px-3 py-2.5 text-[11px] font-semibold text-mist-300">
                      <span>Cover art</span>
                      <span className="text-mist-500">Portrait · 2:3</span>
                    </figcaption>
                  </figure>
                  <figure className="flex flex-col overflow-hidden rounded-lg border border-white/10 bg-ink-800/50">
                    <div className="relative aspect-video w-full flex-1">
                      <LazyImage
                        src={anime.banner}
                        alt={anime.banner ? `${anime.title} banner art` : `${anime.title} banner placeholder`}
                        fallbackColor={anime.coverColor}
                        fallbackLabel={anime.banner ? anime.title.slice(0, 2).toUpperCase() : `${anime.title.slice(0, 2).toUpperCase()} · no banner`}
                        sizes="(max-width: 768px) 100vw, 700px"
                      />
                    </div>
                    <figcaption className="flex items-center justify-between px-3 py-2.5 text-[11px] font-semibold text-mist-300">
                      <span>{anime.banner ? 'Banner art' : 'Banner art · not provided, showing cover colour'}</span>
                      <span className="text-mist-500">Landscape · 16:9</span>
                    </figcaption>
                  </figure>
                </div>
              </div>
            )}

            {tab === 'episodes' && (
              <div className="rounded-lg border border-white/10 bg-ink-900 p-2 sm:p-3">
                <EpisodeList
                  anime={anime}
                  audio={preferredTrack}
                  basePath={`/watch/${anime.id}/${anime.slug}`}
                  headingLevel="h2"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recommendations */}
      {data.recommendations.length > 0 && (
        <AnimeCarousel title="Recommendations" items={data.recommendations} viewAllTo="/search?sort=trending" viewAllLabel="Browse more" />
      )}

      {data.similar.length > 0 && (
        <AnimeCarousel
          title="Similar Titles"
          items={data.similar}
          viewAllTo={`/search?genre=${encodeURIComponent(anime.genres[0] ?? '')}&sort=popularity`}
          viewAllLabel="View genre"
        />
      )}

      {/* Attribution */}
      <p className="rounded-lg border border-white/[0.07] bg-ink-900/50 px-4 py-3 text-[11px] leading-relaxed text-mist-500">
        <Info aria-hidden="true" className="mr-1.5 inline h-3.5 w-3.5 -translate-y-0.5 text-mist-400" />
        {ATTRIBUTION}. Akari is an independent demo and is not affiliated with AniList, YouTube or any streaming provider.
        Playback on Akari uses clearly labelled open sample films, never licensed anime streams.
      </p>
    </div>
  );
}

function FactRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 py-[7px]">
      <dt className="text-[12.5px] leading-tight font-semibold text-mist-100">{label}</dt>
      <dd className="text-[12px] leading-snug text-mist-400">{value}</dd>
    </div>
  );
}

function LinkGroup({ label, links }: { label: string; links: Anime['externalLinks'] }) {
  return (
    <div>
      <p className="mb-1.5 text-[10px] font-semibold tracking-[0.12em] text-mist-500 uppercase">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {links.map((link) => (
          <a
            key={`${link.site}-${link.url}`}
            href={link.url}
            target="_blank"
            rel="noreferrer noopener"
            title={`${link.site} · ${hostLabel(link.url)}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-ink-800 px-2.5 py-1.5 text-[11px] font-medium text-mist-200 transition-colors hover:border-iris-400/50 hover:text-white"
          >
            {link.site}
            <ExternalLink aria-hidden="true" className="h-3 w-3 text-mist-500" />
          </a>
        ))}
      </div>
    </div>
  );
}

function RelatedSection({ related }: { related: { anime: Anime; relationType: string }[] }) {
  return (
    <section className="rounded-lg border border-white/10 bg-ink-900 p-4 sm:p-5" aria-labelledby="related-heading">
      <div className="mb-3 flex items-center gap-1.5">
        <ChevronRight aria-hidden="true" className="h-4 w-4 text-mist-300" />
        <h2 id="related-heading" className="text-[13px] font-bold tracking-[0.06em] text-mist-50 uppercase">
          Seasons &amp; Related
        </h2>
      </div>
      <div className="grid gap-2.5 md:grid-cols-2">
        {related.map(({ anime, relationType }) => (
          <Link
            key={`${anime.id}-${relationType}`}
            to={`/anime/${anime.id}/${anime.slug}`}
            className="group flex items-center gap-3 rounded-lg border border-white/[0.07] bg-ink-800/40 p-2 transition-colors hover:border-iris-400/40 hover:bg-ink-800"
          >
            <span className="relative aspect-[2/3] w-[48px] shrink-0 overflow-hidden rounded-md bg-ink-800">
              <LazyImage
                src={anime.cover}
                alt=""
                fallbackColor={anime.coverColor}
                fallbackLabel={anime.title.slice(0, 1)}
                sizes="48px"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold tracking-[0.1em] text-iris-300 uppercase">
                {relationLabel(relationType)}
              </span>
              <span className="mt-0.5 block truncate text-[13px] font-semibold text-mist-50 transition-colors group-hover:text-iris-200">
                {anime.title}
              </span>
              <span className="mt-0.5 flex items-center gap-2 text-[11px] font-medium text-mist-400">
                <span>{formatLabel(anime.format)}</span>
                <span aria-hidden="true">·</span>
                <span>{formatYear(anime.startDate)}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-ember-300">
                  <Star aria-hidden="true" className="h-3 w-3 fill-ember-400 text-ember-400" />
                  {formatScore(anime.score).replace('%', '')}
                </span>
              </span>
            </span>
            <ChevronRight aria-hidden="true" className="mr-1 h-4 w-4 shrink-0 text-mist-500 transition-transform group-hover:translate-x-0.5 group-hover:text-iris-300" />
          </Link>
        ))}
      </div>
    </section>
  );
}
