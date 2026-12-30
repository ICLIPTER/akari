import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  Captions,
  ChevronDown,
  CirclePlay,
  Clapperboard,
  Download,
  ExternalLink,
  Info,
  Languages,
  Mic,
  Play,
  SearchX,
  Server,
  Share2,
  Star,
} from 'lucide-react';
import { VideoPlayer } from '@/components/watch/VideoPlayer';
import { EpisodeList } from '@/components/watch/EpisodeList';
import { AnimeCarousel } from '@/components/anime/AnimeCarousel';
import { LazyImage } from '@/components/ui/LazyImage';
import { buttonClasses } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { SourceNote } from '@/components/ui/SourceNote';
import { useAnimeDetail } from '@/hooks/useCatalog';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useLibraryStore } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { formatCompact, formatDate, formatLabel, formatScore, formatYear, statusLabel } from '@/lib/format';
import { pickStream, SAMPLE_STREAMS, type SampleStream } from '@/lib/sampleStreams';
import { cn } from '@/lib/utils';
import type { Anime, AudioTrack, Episode } from '@/types/anime';

const FEATURE_FILM_TITLE = 'Feature Film';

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

function relationLabel(type: string): string {
  const cleaned = type.replace(/_/g, ' ').toLowerCase();
  return RELATION_LABELS[type] ?? cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function episodeHeading(anime: Anime, episode: Episode): string {
  return episode.number === 1 && anime.format === 'MOVIE' ? FEATURE_FILM_TITLE : `Episode ${episode.number}`;
}

function WatchSkeleton() {
  return (
    <div role="status" aria-label="Loading watch page" className="mx-auto w-full max-w-[1440px] px-2.5 pt-3 pb-6">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_378px] xl:gap-6">
        <div className="min-w-0">
          <Skeleton className="aspect-video w-full rounded-lg" />
          <Skeleton className="mt-3 h-[46px] w-full rounded-lg" />
          <Skeleton className="mt-3 h-56 w-full rounded-lg" />
        </div>
        <div className="min-w-0">
          <Skeleton className="h-[520px] w-full rounded-lg" />
          <Skeleton className="mt-3 h-44 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export default function WatchPage() {
  const { id, slug } = useParams<{ id: string; slug?: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const playerRef = useRef<HTMLDivElement>(null);
  const previousKeyRef = useRef<string | null>(null);

  const { data, isPending, isError, refetch } = useAnimeDetail(id);
  const anime = data?.anime;

  const inList = useLibraryStore((state) => (anime ? state.watchlist.some((entry) => entry.animeId === anime.id) : false));
  const toggleWatchlist = useLibraryStore((state) => state.toggleWatchlist);
  const preferredAudio = useLibraryStore((state) => state.preferences.preferredAudio);
  const setPreference = useLibraryStore((state) => state.setPreference);
  const history = useLibraryStore((state) => state.history);
  const recordProgress = useLibraryStore((state) => state.recordProgress);

  const [lightsOff, setLightsOff] = useState(false);
  // Optional demo-film override, scoped to the current anime + episode so it resets when either changes.
  const [streamPick, setStreamPick] = useState<{ key: string; id: string } | null>(null);

  const episodes = anime?.episodes ?? [];

  const requestedEp = useMemo(() => {
    const raw = searchParams.get('ep');
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }, [searchParams]);

  const audioParam = searchParams.get('audio');

  const audio: AudioTrack = useMemo(() => {
    if (!anime) return 'sub';
    const supported = anime.audio;
    if ((audioParam === 'sub' || audioParam === 'dub') && supported.includes(audioParam)) return audioParam;
    if (supported.includes(preferredAudio)) return preferredAudio;
    return supported[0] ?? 'sub';
  }, [anime, audioParam, preferredAudio]);

  const episode: Episode | null = useMemo(() => {
    if (!anime || episodes.length === 0) return null;
    const first = episodes.find((item) => item.number === 1) ?? episodes[0];
    if (requestedEp == null) return first;
    const exact = episodes.find((item) => item.number === requestedEp);
    if (exact) return exact;
    const last = episodes[episodes.length - 1];
    return requestedEp > last.number ? last : first;
  }, [anime, episodes, requestedEp]);

  const currentIndex = episode ? episodes.findIndex((item) => item.number === episode.number) : -1;
  const prevEpisode = currentIndex > 0 ? episodes[currentIndex - 1] : null;
  const nextEpisode = currentIndex >= 0 && currentIndex < episodes.length - 1 ? episodes[currentIndex + 1] : null;

  const initialTime = useMemo(() => {
    if (!anime || !episode) return 0;
    const entry = history.find(
      (item) => item.animeId === anime.id && item.episodeNumber === episode.number && item.audio === audio,
    );
    if (!entry || entry.completed) return 0;
    return entry.progress > 4 && entry.duration > 0 && entry.progress < entry.duration - 10 ? entry.progress : 0;
  }, [history, anime, episode, audio]);

  const streamKey = anime && episode ? `${anime.id}-${episode.number}` : '';
  const stream: SampleStream | null = useMemo(() => {
    if (!anime || !episode) return null;
    if (streamPick && streamPick.key === streamKey) {
      const picked = SAMPLE_STREAMS.find((item) => item.id === streamPick.id);
      if (picked) return picked;
    }
    return pickStream(anime.id, episode.number);
  }, [anime, episode, streamPick, streamKey]);

  const moreLikeThis = useMemo<Anime[]>(() => {
    if (!data) return [];
    const seen = new Set<number>([data.anime.id]);
    const out: Anime[] = [];
    for (const rec of data.recommendations) {
      if (!seen.has(rec.id)) {
        seen.add(rec.id);
        out.push(rec);
      }
    }
    for (const rel of data.related) {
      if (!seen.has(rel.anime.id) && out.length < 12) {
        seen.add(rel.anime.id);
        out.push(rel.anime);
      }
    }
    return out.slice(0, 12);
  }, [data]);

  // Current title + related entries (prequels / sequels / side stories) for the SEASONS panel.
  const seasonEntries = useMemo(() => {
    if (!data) return [] as { anime: Anime; label: string; current: boolean }[];
    const out: { anime: Anime; label: string; current: boolean }[] = [
      { anime: data.anime, label: 'Current', current: true },
    ];
    const seen = new Set<number>([data.anime.id]);
    for (const rel of data.related) {
      if (seen.has(rel.anime.id)) continue;
      seen.add(rel.anime.id);
      out.push({ anime: rel.anime, label: relationLabel(rel.relationType), current: false });
    }
    return out.slice(0, 6);
  }, [data]);

  const titleSuffix = anime
    ? episode
      ? `${anime.title} — ${episodeHeading(anime, episode)}`
      : `Watch ${anime.title}`
    : 'Watch';
  useDocumentTitle(anime ? titleSuffix : isPending ? 'Watch' : 'Title not found');

  // Canonicalise the URL: always include the slug, a valid episode (when episodes exist) and a playable audio track.
  useEffect(() => {
    if (!anime) return;
    const params = new URLSearchParams();
    if (episode) params.set('ep', String(episode.number));
    params.set('audio', audio);
    const wrongSlug = slug !== anime.slug;
    const wrongEpisode = episode != null && requestedEp !== episode.number;
    const wrongAudio = audioParam !== audio;
    if (wrongSlug || wrongEpisode || wrongAudio) {
      navigate(`/watch/${anime.id}/${anime.slug}?${params.toString()}`, { replace: true });
    }
  }, [anime, slug, episode, requestedEp, audio, audioParam, navigate]);

  // Dim the page around the player when lights are off; clean up when leaving the page.
  useEffect(() => {
    document.body.classList.toggle('lights-off', lightsOff);
    return () => {
      document.body.classList.remove('lights-off');
    };
  }, [lightsOff]);

  // When the episode or audio changes, bring the player back into view.
  useEffect(() => {
    if (!anime || !episode) return;
    const key = `${anime.id}-${episode.number}-${audio}`;
    if (previousKeyRef.current && previousKeyRef.current !== key) {
      playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    previousKeyRef.current = key;
  }, [anime, episode, audio]);

  const buildUrl = useCallback(
    (episodeNumber: number, audioTrack: AudioTrack = audio) =>
      `/watch/${anime?.id}/${anime?.slug}?ep=${episodeNumber}&audio=${audioTrack}`,
    [anime?.id, anime?.slug, audio],
  );

  const handleProgress = useCallback(
    (progress: number, duration: number) => {
      if (!anime || !episode) return;
      recordProgress({
        animeId: anime.id,
        episodeNumber: episode.number,
        progress,
        duration,
        audio,
      });
    },
    [anime, episode, audio, recordProgress],
  );

  const handleNext = useCallback(() => {
    if (nextEpisode) navigate(buildUrl(nextEpisode.number));
  }, [nextEpisode, navigate, buildUrl]);

  const handlePrev = useCallback(() => {
    if (prevEpisode) navigate(buildUrl(prevEpisode.number));
  }, [prevEpisode, navigate, buildUrl]);

  const handleAudioChange = (nextAudio: AudioTrack) => {
    if (!anime || !anime.audio.includes(nextAudio) || nextAudio === audio) return;
    setPreference('preferredAudio', nextAudio);
    const params = new URLSearchParams(searchParams);
    params.set('audio', nextAudio);
    if (episode) params.set('ep', String(episode.number));
    setSearchParams(params, { replace: true });
  };

  const handleToggleWatchlist = () => {
    if (!anime) return;
    const added = toggleWatchlist(anime.id);
    toast(added ? `Added “${anime.title}” to My List` : `Removed “${anime.title}” from My List`, added ? 'success' : 'info');
  };

  const handleShare = async () => {
    if (!anime || !episode) return;
    const url = window.location.href;
    const shareData = {
      title: `${anime.title} — ${episodeHeading(anime, episode)} · Akari`,
      text: `Watching ${anime.title} on Akari`,
      url,
    };
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share(shareData);
        return;
      }
      await navigator.clipboard.writeText(url);
      toast('Link copied to clipboard', 'success');
    } catch (shareError) {
      if ((shareError as DOMException | undefined)?.name === 'AbortError') return;
      try {
        const area = document.createElement('textarea');
        area.value = url;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(area);
        if (copied) {
          toast('Link copied to clipboard', 'success');
          return;
        }
      } catch {
        // Fall through to the prompt below.
      }
      window.prompt('Copy this link', url);
    }
  };

  // ---------------------------------------------------------------------------
  // Non-ready states
  // ---------------------------------------------------------------------------

  if (isPending) return <WatchSkeleton />;

  if (isError) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <ErrorMessage
          title="The watch page could not be loaded"
          message="We couldn't load this title from AniList. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  if (!anime || !data) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={SearchX}
          title="We couldn't find that title"
          description="AniList has no anime with that id. The link may be mistyped, or the title may have been removed from the database."
          action={
            <>
              <Link to="/search" className={buttonClasses({ variant: 'primary', size: 'md' })}>
                Browse the catalogue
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

  const detailHref = `/anime/${anime.id}/${anime.slug}`;

  const audioSwitch = (
    <div className="flex items-center gap-2">
      <span className="hidden items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-mist-500 uppercase sm:inline-flex">
        <Languages aria-hidden="true" className="h-3.5 w-3.5" />
        Audio
      </span>
      <div
        role="group"
        aria-label="Audio preference"
        className="inline-flex h-10 items-center rounded-lg border border-white/10 bg-ink-900 p-0.5"
      >
        {(['sub', 'dub'] as const).map((track) => {
          const supported = anime.audio.includes(track);
          const active = audio === track;
          return (
            <button
              key={track}
              type="button"
              onClick={() => handleAudioChange(track)}
              disabled={!supported}
              aria-pressed={active}
              title={
                supported
                  ? track === 'dub'
                    ? 'Prefer dubbed audio for this title'
                    : 'Prefer subtitled audio for this title'
                  : `No ${track === 'dub' ? 'dub' : 'subtitled'} track is listed for ${anime.title}`
              }
              className={cn(
                'inline-flex h-9 min-w-[62px] items-center justify-center gap-1.5 rounded-md px-3 text-[11px] font-bold tracking-wider uppercase transition-colors',
                active
                  ? 'bg-iris-400 text-ink-950'
                  : supported
                    ? 'text-mist-300 hover:bg-white/[0.06] hover:text-white'
                    : 'cursor-not-allowed text-mist-500 opacity-45',
              )}
            >
              {track}
            </button>
          );
        })}
      </div>
    </div>
  );

  const headerActions = (
    <div className="lights-dim flex flex-wrap items-center gap-2">
      {audioSwitch}
      <button
        type="button"
        onClick={handleToggleWatchlist}
        aria-pressed={inList}
        className={buttonClasses({
          variant: 'secondary',
          size: 'md',
          className: cn('h-10', inList && 'border-iris-400/50 bg-iris-400/15 text-iris-200'),
        })}
      >
        {inList ? <BookmarkCheck aria-hidden="true" className="h-4 w-4" /> : <Bookmark aria-hidden="true" className="h-4 w-4" />}
        {inList ? 'In My List' : 'Add to My List'}
      </button>
      <Link to={detailHref} className={buttonClasses({ variant: 'secondary', size: 'md', className: 'h-10' })}>
        <Info aria-hidden="true" className="h-4 w-4" />
        Details
      </Link>
    </div>
  );

  // Title exists, but no episodes are published for it yet (e.g. a brand-new airing show).
  if (!episode || !stream) {
    return (
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-2.5 pt-3 pb-6">
        <div className="lights-dim flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-iris-300 uppercase">Watch</p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-mist-50 sm:text-4xl">{anime.title}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium text-mist-400">
              <span className="rounded-md border border-ember-400/25 bg-ember-400/10 px-2 py-1 text-[11px] font-semibold text-ember-300">
                {formatLabel(anime.format)}
              </span>
              <span className="rounded-md border border-white/10 bg-ink-800 px-2 py-1 text-[11px] font-semibold text-mist-200">
                {statusLabel(anime.status)}
              </span>
              <span>{formatYear(anime.startDate)}</span>
              <span aria-hidden="true">·</span>
              <span>{anime.studios[0] ?? 'Studio TBA'}</span>
            </p>
          </div>
          {headerActions}
        </div>

        <SourceNote source={data.source} />

        <EmptyState
          icon={Clapperboard}
          title="Episodes aren't listed yet"
          description={`${anime.title} is listed on AniList, but no episode details have been published for it yet. Add it to My List or check the broadcast schedule for updates.`}
          action={
            <>
              <Link to={detailHref} className={buttonClasses({ variant: 'primary', size: 'md' })}>
                <Info aria-hidden="true" className="h-4 w-4" />
                View title details
              </Link>
              <Link to="/schedule" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
                Check the schedule
              </Link>
            </>
          }
        />

        {moreLikeThis.length > 0 && (
          <AnimeCarousel title="More Like This" subtitle="Recommendations and related titles from the same genres." items={moreLikeThis} />
        )}
      </div>
    );
  }

  const heading = episodeHeading(anime, episode);
  const episodeTotal = anime.totalEpisodes || episodes.length;
  const scoreText = formatScore(anime.score).replace('%', '');
  const hasDub = anime.audio.includes('dub');
  const hasSub = anime.audio.includes('sub');

  // Official licensed streaming links published on AniList (one entry per provider).
  const seenProviders = new Set<string>();
  const streamingProviders = anime.externalLinks.filter((link) => {
    if (link.type !== 'STREAMING' || !link.site || !/^https?:\/\//i.test(link.url)) return false;
    const key = link.site.toLowerCase();
    if (seenProviders.has(key)) return false;
    seenProviders.add(key);
    return true;
  });

  const selectChevron =
    'pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-mist-400';

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-2.5 pt-3 pb-6">
      <nav aria-label="Breadcrumb" className="sr-only">
        <ol>
          <li>
            <Link to="/">Home</Link>
          </li>
          <li>
            <Link to={detailHref}>{anime.title}</Link>
          </li>
          <li aria-current="page">{heading}</li>
        </ol>
      </nav>

      <SourceNote source={data.source} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start xl:gap-x-2 xl:gap-y-4">
        {/* Player column */}
        <div ref={playerRef} className="flex min-w-0 scroll-mt-[72px] flex-col gap-3">
          <VideoPlayer
            key={`${anime.id}-${episode.number}-${audio}-${stream.id}`}
            anime={anime}
            episode={episode}
            audio={audio}
            stream={stream}
            initialTime={initialTime}
            hasNext={nextEpisode != null}
            hasPrev={prevEpisode != null}
            onNext={handleNext}
            onPrev={handlePrev}
            onProgress={handleProgress}
            lightsOff={lightsOff}
            onToggleLightsOff={() => setLightsOff((value) => !value)}
          />

          {/* Episode information card */}
          <section
            aria-labelledby="episode-info-heading"
            className="lights-dim rounded-lg border border-white/10 bg-ink-900 p-4 sm:p-5"
          >
            <div className="flex flex-col gap-3.5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <h1
                  id="episode-info-heading"
                  className="text-[17px] leading-snug font-bold tracking-[-0.01em] text-mist-50 sm:text-[19px]"
                >
                  {episode.number}. {episode.title}
                  {!episode.title.trimEnd().endsWith(`(${episode.number})`) && (
                    <span className="text-mist-300"> ({episode.number})</span>
                  )}
                </h1>
              </div>

              {/* Audio + demo source pickers */}
              <div className="flex flex-wrap items-start gap-2.5 lg:shrink-0 lg:justify-end">
                <div className="flex flex-col gap-1.5">
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-mist-500 uppercase lg:justify-end">
                    <Languages aria-hidden="true" className="h-3 w-3" />
                    Audio
                  </span>
                  <div className="relative">
                    <Captions
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-mist-400"
                    />
                    <select
                      aria-label="Audio track"
                      value={audio}
                      onChange={(event) => handleAudioChange(event.target.value as AudioTrack)}
                      className="h-10 w-[116px] cursor-pointer appearance-none rounded-lg border border-white/10 bg-ink-800 pr-8 pl-9 text-[12.5px] font-semibold tracking-wide text-mist-100 uppercase transition-colors hover:border-white/15 focus:border-iris-400/70 focus:outline-none"
                    >
                      <option value="sub" disabled={!hasSub} className="bg-ink-800">
                        Sub
                      </option>
                      <option value="dub" disabled={!hasDub} className="bg-ink-800">
                        Dub
                      </option>
                    </select>
                    <ChevronDown aria-hidden="true" className={selectChevron} />
                  </div>
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-none">
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-mist-500 uppercase lg:justify-end">
                    <Server aria-hidden="true" className="h-3 w-3" />
                    Demo Source
                  </span>
                  <div className="relative">
                    <Clapperboard
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-mist-400"
                    />
                    <select
                      aria-label="Demo sample source"
                      title="The video is always a clearly labelled open sample film, never licensed anime footage"
                      value={stream.id}
                      onChange={(event) => setStreamPick({ key: streamKey, id: event.target.value })}
                      className="h-10 w-full cursor-pointer appearance-none truncate rounded-lg border border-white/10 bg-ink-800 pr-8 pl-9 text-[12.5px] font-semibold text-mist-100 transition-colors hover:border-white/15 focus:border-iris-400/70 focus:outline-none sm:w-[200px] lg:w-[216px]"
                    >
                      {SAMPLE_STREAMS.map((sample) => (
                        <option key={sample.id} value={sample.id} className="bg-ink-800">
                          {sample.title}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden="true" className={selectChevron} />
                  </div>
                </div>
              </div>
            </div>

            {/* Fact chips + actions, laid out like the reference: chips and list/details on the left, Download + Share on the right */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium text-mist-200">
                {episode.airedAt && (
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-ink-800 px-2.5 tabular-nums">
                    <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 text-mist-400" />
                    {formatDate(episode.airedAt)}
                  </span>
                )}
                <span
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-ink-800 px-2.5"
                  title={`${hasSub ? 'Subtitled' : 'No subtitles'}${hasDub ? ' · English dub available' : ''} · ${episodeTotal} episodes in total`}
                >
                  {hasSub && <Captions aria-hidden="true" className="h-4 w-4 text-mist-300" />}
                  {hasDub && <Mic aria-hidden="true" className="h-4 w-4 text-mist-300" />}
                  <span className="font-semibold tabular-nums">{episodeTotal}</span>
                </span>
                <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-ink-800 px-2.5 tabular-nums">
                  <Star aria-hidden="true" className="h-3.5 w-3.5 fill-ember-400 text-ember-400" />
                  {scoreText}
                </span>
              </div>

              <Link to={detailHref} className={buttonClasses({ variant: 'ghost', size: 'sm', className: 'h-8' })}>
                <Info aria-hidden="true" className="h-3.5 w-3.5" />
                Series details
              </Link>
              <button
                type="button"
                onClick={handleToggleWatchlist}
                aria-pressed={inList}
                className={buttonClasses({
                  variant: 'secondary',
                  size: 'sm',
                  className: cn('h-8', inList && 'border-iris-400/50 bg-iris-400/15 text-iris-200'),
                })}
              >
                {inList ? (
                  <BookmarkCheck aria-hidden="true" className="h-3.5 w-3.5" />
                ) : (
                  <Bookmark aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                {inList ? 'In My List' : 'Add to My List'}
              </button>
              <span className="hidden items-center gap-1.5 px-1 text-[11.5px] font-medium text-mist-500 xl:inline-flex">
                <Play aria-hidden="true" className="h-3 w-3 fill-current" />
                {formatLabel(anime.format)} · {formatYear(anime.startDate)} · {formatCompact(anime.popularity)} members
              </span>

              <div className="ml-auto flex items-center gap-2">
                <a
                  href={stream.src}
                  download
                  target="_blank"
                  rel="noreferrer noopener"
                  title={`Download the open sample film (${stream.license})`}
                  className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'h-9' })}
                >
                  <Download aria-hidden="true" className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  title="Share this episode link"
                  className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'h-9' })}
                >
                  <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
            </div>

            {/* Description */}
            <p className="mt-4 text-[13.5px] leading-[1.7] text-mist-400">
              {anime.description || 'No synopsis has been published for this title yet.'}
            </p>

            {/* Demo sample notice */}
            <p className="mt-3 flex items-start gap-2 rounded-lg border border-white/[0.07] bg-ink-800/60 px-3 py-2.5 text-[11.5px] leading-relaxed text-mist-400">
              <CirclePlay aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ember-400" />
              <span>
                <span className="font-semibold text-mist-100">Demo playback.</span> The video above is the open sample film{' '}
                <a
                  href={stream.src}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-semibold text-iris-300 underline decoration-iris-400/40 underline-offset-2 hover:text-white"
                >
                  {stream.title}
                </a>{' '}
                by {stream.studio}, licensed under{' '}
                <a
                  href={stream.licenseUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-semibold text-iris-300 underline decoration-iris-400/40 underline-offset-2 hover:text-white"
                >
                  {stream.license}
                </a>{' '}
                — not {anime.title}. Akari saves episode {episode.number}, your audio choice ({audio}) and your timestamp in this
                browser so you can pick up later; the sample film’s own soundtrack is unchanged.
              </span>
            </p>

            {streamingProviders.length > 0 && (
              <div className="mt-3 rounded-lg border border-white/[0.07] bg-ink-800/60 px-3 py-2.5">
                <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-mist-400 uppercase">
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                  Watch officially
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-mist-500">
                  Akari does not host or mirror anime episodes. Stream {anime.title} on a licensed provider:
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {streamingProviders.map((link) => (
                    <a
                      key={`${link.site}-${link.url}`}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-iris-400/30 bg-iris-400/10 px-2.5 text-[12px] font-semibold text-iris-200 transition-colors hover:border-iris-400/60 hover:bg-iris-400 hover:text-ink-950"
                    >
                      {link.site}
                      <ExternalLink aria-hidden="true" className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Episode rail */}
        <aside aria-label="Episodes" className="lights-dim flex min-w-0 flex-col gap-3">
          <div className="rounded-lg border border-white/10 bg-ink-900 p-2.5">
            <EpisodeList
              anime={anime}
              currentEpisode={episode.number}
              audio={audio}
              basePath={`/watch/${anime.id}/${anime.slug}`}
              scrollable
              className="max-h-[500px] xl:max-h-[520px]"
            />
          </div>

          {/* Seasons / related */}
          <section aria-labelledby="seasons-heading" className="rounded-lg border border-white/10 bg-ink-900 p-2.5">
            <div className="flex items-center gap-2 px-1 pt-1 pb-2.5">
              <Clapperboard aria-hidden="true" className="h-4 w-4 text-mist-300" />
              <h2 id="seasons-heading" className="text-[13px] leading-none font-bold tracking-[0.06em] text-mist-50 uppercase">
                Seasons
              </h2>
              <span className="ml-auto text-[11px] font-medium text-mist-500">
                {seasonEntries.length} {seasonEntries.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            <div className={cn('grid gap-2', seasonEntries.length > 1 && 'grid-cols-2')}>
              {seasonEntries.map(({ anime: item, label, current }) => (
                <Link
                  key={item.id}
                  to={`/anime/${item.id}/${item.slug}`}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'group relative flex aspect-[16/9] min-h-[96px] flex-col justify-end overflow-hidden rounded-lg border bg-ink-800 p-2.5 transition-colors',
                    current ? 'border-iris-400/40' : 'border-white/10 hover:border-iris-400/40',
                  )}
                >
                  <LazyImage
                    src={item.banner || item.cover}
                    alt=""
                    fallbackColor={item.coverColor}
                    sizes="(max-width: 640px) 45vw, 180px"
                    className={cn('transition-transform duration-500 group-hover:scale-105', !item.banner && 'object-[center_30%]')}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/15"
                  />
                  <span className="relative">
                    <span
                      className={cn(
                        'inline-flex items-center rounded px-1.5 py-0.5 text-[9px] leading-none font-bold tracking-[0.1em] uppercase',
                        current ? 'bg-iris-400 text-ink-950' : 'bg-black/60 text-mist-100 backdrop-blur-sm',
                      )}
                    >
                      {current ? 'Current' : label}
                    </span>
                  </span>
                  <span className="relative mt-1 line-clamp-2 text-[12.5px] leading-tight font-bold text-white">
                    {item.title}
                  </span>
                  <span className="relative mt-0.5 text-[10.5px] font-medium text-mist-300">
                    {formatYear(item.startDate)}
                    {typeof item.score === 'number' && item.score > 0 ? ` · ${formatScore(item.score).replace('%', '')}` : ''}
                  </span>
                </Link>
              ))}
            </div>

            {seasonEntries.length === 1 && (
              <p className="px-1 pt-2.5 pb-1 text-[11px] leading-relaxed text-mist-500">
                No sequels or prequels are catalogued for this title yet.
              </p>
            )}
          </section>
        </aside>
      </div>

      {/* Recommendations */}
      {moreLikeThis.length > 0 && (
        <div className="lights-dim mt-2">
          <AnimeCarousel
            title="More Like This"
            subtitle="Recommendations and related titles from the same universe or genres."
            items={moreLikeThis}
          />
        </div>
      )}
    </div>
  );
}
