import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  Check,
  CheckCircle2,
  CircleAlert,
  Clapperboard,
  History,
  Keyboard,
  Lightbulb,
  LightbulbOff,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { useLibraryStore } from '@/store/useLibraryStore';
import { formatClock } from '@/lib/format';
import type { SampleStream } from '@/lib/sampleStreams';
import { cn } from '@/lib/utils';
import type { Anime, AudioTrack, Episode } from '@/types/anime';

interface VideoPlayerProps {
  anime: Anime;
  episode: Episode;
  audio: AudioTrack;
  stream: SampleStream;
  /** Seconds to resume from (0 or omitted starts at the beginning). */
  initialTime?: number;
  hasNext: boolean;
  hasPrev: boolean;
  onNext?: () => void;
  onPrev?: () => void;
  /** Called throttled during playback and immediately on pause/seek/end/unmount. */
  onProgress: (progressSeconds: number, durationSeconds: number) => void;
  lightsOff: boolean;
  onToggleLightsOff: () => void;
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];
const REPORT_INTERVAL_SECONDS = 3;
const AUTO_NEXT_SECONDS = 6;
const HIDE_CONTROLS_MS = 2800;

interface ShortcutRow {
  keys: string[];
  label: string;
}

const SHORTCUTS: ShortcutRow[] = [
  { keys: ['Space', 'K'], label: 'Play or pause' },
  { keys: ['←', 'J'], label: 'Back 10 seconds' },
  { keys: ['→', 'L'], label: 'Forward 10 seconds' },
  { keys: ['↑', '↓'], label: 'Volume up / down' },
  { keys: ['M'], label: 'Mute or unmute' },
  { keys: ['F'], label: 'Enter or exit fullscreen' },
  { keys: ['N'], label: 'Next episode' },
  { keys: ['P'], label: 'Previous episode' },
  { keys: ['0–9'], label: 'Jump to 0%–90%' },
  { keys: ['Esc'], label: 'Exit lights off / close dialog' },
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable || target.getAttribute('role') === 'combobox') return true;
  return false;
}

function describeMediaError(video: HTMLVideoElement | null): string {
  const code = video?.error?.code;
  if (code === 1) return 'Playback was interrupted before the sample could start. Press retry to try again.';
  if (code === 2) return 'A network error stopped the sample from downloading. Check your connection and retry.';
  if (code === 3) return 'The browser could not decode this sample video. Retry, or open the source file in a new tab.';
  if (code === 4) return 'This sample video is unreachable or its format is not supported by your browser. Retry, or open the source file directly.';
  return 'The sample video did not load. This can happen when an external host is slow or unreachable.';
}

export function VideoPlayer({
  anime,
  episode,
  audio,
  stream,
  initialTime = 0,
  hasNext,
  hasPrev,
  onNext,
  onPrev,
  onProgress,
  lightsOff,
  onToggleLightsOff,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const shortcutsCloseRef = useRef<HTMLButtonElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const didInitRef = useRef(false);
  const pendingResumeRef = useRef<number | null>(null);
  const latestRef = useRef({ time: 0, duration: 0 });
  const lastReportRef = useRef(0);
  const onProgressRef = useRef(onProgress);
  const onNextRef = useRef(onNext);
  const onPrevRef = useRef(onPrev);

  useEffect(() => {
    onProgressRef.current = onProgress;
    onNextRef.current = onNext;
    onPrevRef.current = onPrev;
  }, [onProgress, onNext, onPrev]);

  const autoplay = useLibraryStore((state) => state.preferences.autoplay);
  const autoNext = useLibraryStore((state) => state.preferences.autoNext);
  const setPreference = useLibraryStore((state) => state.setPreference);

  const [playing, setPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ended, setEnded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(() => clamp01(useLibraryStore.getState().preferences.volume));
  const [muted, setMuted] = useState(() => useLibraryStore.getState().preferences.muted);
  const [rate, setRate] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [showControls, setShowControls] = useState(true);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [resumedFrom, setResumedFrom] = useState<number | null>(null);
  const [autoNextSeconds, setAutoNextSeconds] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------

  const pokeControls = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    const video = videoRef.current;
    if (video && !video.paused && !video.ended) {
      hideTimerRef.current = window.setTimeout(() => {
        if (videoRef.current && !videoRef.current.paused && !videoRef.current.ended) setShowControls(false);
      }, HIDE_CONTROLS_MS);
    }
  }, []);

  const reportNow = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const time = video.currentTime;
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    if (time > 0 && total > 0) {
      lastReportRef.current = time;
      onProgressRef.current(time, total);
    }
  }, []);

  const attemptPlay = useCallback(async (silent = false) => {
    const video = videoRef.current;
    if (!video) return;
    setLoading(true);
    try {
      await video.play();
    } catch (playError) {
      setLoading(false);
      const name = (playError as DOMException | undefined)?.name;
      if (name === 'NotAllowedError') {
        setAutoplayBlocked(true);
      } else if (name !== 'AbortError' && !silent) {
        setAutoplayBlocked(true);
      }
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Video element events
  // ---------------------------------------------------------------------------

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    const firstInit = !didInitRef.current;
    didInitRef.current = true;

    setDuration(total);
    latestRef.current.duration = total;

    // Restore stored volume/mute and playback rate (load() resets both to their defaults).
    const prefs = useLibraryStore.getState().preferences;
    video.volume = clamp01(prefs.volume);
    video.muted = prefs.muted;
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;

    if (firstInit) {
      const canResume = initialTime > 4 && total > 0 && initialTime < total - 10;
      const resumeAt = canResume ? initialTime : 0;
      if (resumeAt > 0) {
        video.currentTime = resumeAt;
        setCurrentTime(resumeAt);
        latestRef.current.time = resumeAt;
        lastReportRef.current = resumeAt;
        setResumedFrom(resumeAt);
      } else {
        setCurrentTime(0);
        latestRef.current.time = 0;
        lastReportRef.current = 0;
      }
      if (prefs.autoplay) void attemptPlay(true);
    } else if (pendingResumeRef.current != null) {
      const resumeAt = pendingResumeRef.current;
      pendingResumeRef.current = null;
      if (resumeAt > 0 && total > 0 && resumeAt < total - 2) {
        video.currentTime = resumeAt;
        setCurrentTime(resumeAt);
        latestRef.current.time = resumeAt;
        lastReportRef.current = resumeAt;
      }
    }
  };

  const handleDurationChange = () => {
    const video = videoRef.current;
    if (!video) return;
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    if (total > 0) {
      setDuration(total);
      latestRef.current.duration = total;
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const time = video.currentTime;
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    setCurrentTime(time);
    latestRef.current.time = time;
    latestRef.current.duration = total;
    if (
      time > 0 &&
      total > 0 &&
      (time - lastReportRef.current >= REPORT_INTERVAL_SECONDS || time < lastReportRef.current)
    ) {
      lastReportRef.current = time;
      onProgressRef.current(time, total);
    }
  };

  const handleProgressEvent = () => {
    const video = videoRef.current;
    if (!video || video.buffered.length === 0) return;
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    if (total <= 0) return;
    const end = video.buffered.end(video.buffered.length - 1);
    setBuffered(Math.min(1, Math.max(0, end / total)));
  };

  const handlePlay = () => {
    setPlaying(true);
    setHasStarted(true);
    setEnded(false);
    setLoading(false);
    setAutoplayBlocked(false);
    setError(null);
    pokeControls();
  };

  const handlePlaying = () => {
    setLoading(false);
    setHasStarted(true);
    pokeControls();
  };

  const handlePause = () => {
    const video = videoRef.current;
    setPlaying(false);
    setShowControls(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (video && !video.ended) reportNow();
  };

  const handleWaiting = () => {
    if (videoRef.current && !videoRef.current.ended) {
      setLoading(true);
      setShowControls(true);
    }
  };

  const handleCanPlay = () => {
    setLoading(false);
  };

  const handleEnded = () => {
    const video = videoRef.current;
    const total = Number.isFinite(video?.duration) ? (video?.duration as number) : latestRef.current.duration;
    setPlaying(false);
    setEnded(true);
    setLoading(false);
    setShowControls(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    const endTime = total || latestRef.current.time;
    setCurrentTime(endTime);
    latestRef.current.time = endTime;
    latestRef.current.duration = endTime;
    lastReportRef.current = endTime;
    if (endTime > 0) onProgressRef.current(endTime, endTime);
    setAutoNextSeconds(hasNext && autoNext ? AUTO_NEXT_SECONDS : null);
  };

  const handleVideoError = () => {
    setLoading(false);
    setPlaying(false);
    setError(describeMediaError(videoRef.current));
  };

  const handleSeeked = () => {
    const video = videoRef.current;
    if (!video) return;
    const time = video.currentTime;
    setCurrentTime(time);
    latestRef.current.time = time;
    if (!video.ended) {
      lastReportRef.current = time;
      const total = Number.isFinite(video.duration) ? video.duration : 0;
      if (total > 0 && time > 0) onProgressRef.current(time, total);
    }
  };

  // ---------------------------------------------------------------------------
  // Player controls
  // ---------------------------------------------------------------------------

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || error) return;
    if (video.paused || video.ended) {
      if (ended || video.ended) {
        video.currentTime = 0;
        setCurrentTime(0);
        latestRef.current.time = 0;
        lastReportRef.current = 0;
        setEnded(false);
        setAutoNextSeconds(null);
      }
      void attemptPlay();
    } else {
      video.pause();
    }
    pokeControls();
  }, [attemptPlay, ended, error, pokeControls]);

  const seekTo = useCallback(
    (value: number) => {
      const video = videoRef.current;
      if (!video) return;
      const total = Number.isFinite(video.duration) ? video.duration : 0;
      const next = Math.min(Math.max(0, value), total || value);
      video.currentTime = next;
      setCurrentTime(next);
      latestRef.current.time = next;
      lastReportRef.current = next;
      if (total > 0 && next > 0) onProgressRef.current(next, total);
      if (ended && next < (total || Infinity) - 0.5) {
        setEnded(false);
        setAutoNextSeconds(null);
        void attemptPlay();
      }
      pokeControls();
    },
    [attemptPlay, ended, pokeControls],
  );

  const skipBy = useCallback(
    (seconds: number) => {
      const video = videoRef.current;
      if (!video) return;
      seekTo(video.currentTime + seconds);
    },
    [seekTo],
  );

  const applyVolume = useCallback(
    (nextVolume: number, nextMuted: boolean) => {
      const safeVolume = clamp01(nextVolume);
      const video = videoRef.current;
      if (video) {
        video.volume = safeVolume;
        video.muted = nextMuted;
      }
      setVolume(safeVolume);
      setMuted(nextMuted);
      setPreference('volume', safeVolume);
      setPreference('muted', nextMuted);
      pokeControls();
    },
    [pokeControls, setPreference],
  );

  const toggleMute = useCallback(() => {
    if (muted || volume === 0) applyVolume(volume === 0 ? 0.6 : Math.max(volume, 0.1), false);
    else applyVolume(volume, true);
  }, [applyVolume, muted, volume]);

  const cycleRate = () => {
    const index = PLAYBACK_RATES.indexOf(rate);
    const next = PLAYBACK_RATES[(index + 1) % PLAYBACK_RATES.length];
    setRate(next);
    const video = videoRef.current;
    if (video) {
      video.defaultPlaybackRate = next;
      video.playbackRate = next;
    }
    pokeControls();
  };

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (container.requestFullscreen) {
      void container.requestFullscreen().catch(() => undefined);
    }
  }, []);

  const handleSurfaceClick = () => {
    containerRef.current?.focus({ preventScroll: true });
    togglePlay();
  };

  const handleRetry = () => {
    const video = videoRef.current;
    if (!video) return;
    pendingResumeRef.current = latestRef.current.time > 2 ? latestRef.current.time : null;
    setError(null);
    setAutoplayBlocked(false);
    setLoading(true);
    video.load();
    void video.play().catch((playError: DOMException) => {
      setLoading(false);
      if (playError?.name === 'NotAllowedError') setAutoplayBlocked(true);
    });
  };

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    setAutoNextSeconds(null);
    setEnded(false);
    setCurrentTime(0);
    latestRef.current.time = 0;
    lastReportRef.current = 0;
    setShowControls(true);
    void attemptPlay();
    pokeControls();
  };

  const handleToggleAutoplay = () => setPreference('autoplay', !autoplay);

  const handleToggleAutoNext = () => {
    const next = !autoNext;
    setPreference('autoNext', next);
    if (ended && hasNext) {
      if (next) {
        setAutoNextSeconds(AUTO_NEXT_SECONDS);
      } else {
        setAutoNextSeconds(null);
      }
    }
  };

  const handleToggleShortcuts = () => setShowShortcuts((open) => !open);

  const handleGoNext = useCallback(() => {
    if (hasNext) onNextRef.current?.();
  }, [hasNext]);

  const handleGoPrev = useCallback(() => {
    if (hasPrev) onPrevRef.current?.();
  }, [hasPrev]);

  // ---------------------------------------------------------------------------
  // Effects
  // ---------------------------------------------------------------------------

  // Report the latest position when the player unmounts (episode switch / navigation).
  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      const { time, duration: total } = latestRef.current;
      if (time > 0 && total > 0) onProgressRef.current(time, total);
    };
  }, []);

  // Track native fullscreen state.
  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Fade the "resumed" hint after a few seconds.
  useEffect(() => {
    if (resumedFrom == null) return;
    const timer = window.setTimeout(() => setResumedFrom(null), 4500);
    return () => window.clearTimeout(timer);
  }, [resumedFrom]);

  // Auto-next countdown once an episode finishes.
  useEffect(() => {
    if (!ended || !autoNext || autoNextSeconds == null) return;
    if (!hasNext) {
      setAutoNextSeconds(null);
      return;
    }
    if (autoNextSeconds <= 0) {
      if (onNextRef.current) onNextRef.current();
      else setAutoNextSeconds(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoNextSeconds((seconds) => (seconds == null ? null : seconds - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [ended, autoNext, autoNextSeconds, hasNext]);

  // Focus the close button when the shortcuts dialog opens.
  useEffect(() => {
    if (!showShortcuts) return;
    const timer = window.setTimeout(() => shortcutsCloseRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [showShortcuts]);

  // Global keyboard shortcuts (ignored while typing in fields or while the dialog is open).
  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented) return;

      if (showShortcuts) {
        if (event.key === 'Escape') {
          event.preventDefault();
          setShowShortcuts(false);
        }
        return;
      }

      const target = event.target as HTMLElement | null;
      if (isTypingTarget(target)) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      const key = event.key;
      const lower = key.toLowerCase();
      const activationTarget = target?.closest(
        'button, a, [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"]',
      );
      // Let focused buttons and links handle Space/Enter natively so nothing toggles twice.
      if ((key === ' ' || key === 'Enter') && activationTarget) return;

      let handled = true;
      if (key === ' ' || lower === 'k') {
        togglePlay();
      } else if (key === 'ArrowRight' || lower === 'l') {
        skipBy(10);
      } else if (key === 'ArrowLeft' || lower === 'j') {
        skipBy(-10);
      } else if (key === 'ArrowUp') {
        applyVolume(volume + 0.05, false);
      } else if (key === 'ArrowDown') {
        const next = volume - 0.05;
        applyVolume(next, next <= 0);
      } else if (lower === 'm') {
        toggleMute();
      } else if (lower === 'f') {
        toggleFullscreen();
      } else if (lower === 'n') {
        if (hasNext && onNextRef.current) onNextRef.current();
        else handled = false;
      } else if (lower === 'p') {
        if (hasPrev && onPrevRef.current) onPrevRef.current();
        else handled = false;
      } else if (/^[0-9]$/.test(key)) {
        const video = videoRef.current;
        const total = Number.isFinite(video?.duration) ? (video?.duration as number) : 0;
        if (total > 0) seekTo((total * Number(key)) / 10);
        else handled = false;
      } else if (key === 'Escape') {
        if (lightsOff) onToggleLightsOff();
        else handled = false;
      } else {
        handled = false;
      }

      if (handled) {
        event.preventDefault();
        pokeControls();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    applyVolume,
    hasNext,
    hasPrev,
    lightsOff,
    onToggleLightsOff,
    pokeControls,
    seekTo,
    showShortcuts,
    skipBy,
    toggleFullscreen,
    toggleMute,
    togglePlay,
    volume,
  ]);

  // ---------------------------------------------------------------------------
  // Derived display values
  // ---------------------------------------------------------------------------

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const volumePct = muted ? 0 : Math.round(volume * 100);
  const countdownActive = ended && hasNext && autoNext && autoNextSeconds != null;
  const controlsVisible = showControls && hasStarted && !ended && !error;
  const showStartOverlay = !hasStarted && !error && !ended;
  const showPausedOverlay = hasStarted && !playing && !ended && !error && !loading;

  const rangeStyle = (pct: number) => ({ '--range-progress': `${pct}%` }) as CSSProperties;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {/* Player shell */}
      <div
        ref={containerRef}
        tabIndex={-1}
        className="player-shell group relative aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-black outline-none select-none"
        onMouseMove={pokeControls}
        onMouseLeave={() => {
          if (playing && showControls) {
            if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
            hideTimerRef.current = window.setTimeout(() => {
              if (videoRef.current && !videoRef.current.paused) setShowControls(false);
            }, 900);
          }
        }}
        onTouchStart={pokeControls}
        onFocusCapture={() => setShowControls(true)}
      >
        <video
          ref={videoRef}
          src={stream.src}
          poster={stream.poster ?? undefined}
          preload="metadata"
          playsInline
          className="h-full w-full bg-black object-contain"
          aria-label={`${anime.title} — ${episode.number === 1 && anime.format === 'MOVIE' ? 'feature film' : `episode ${episode.number}`}, demo sample: ${stream.title}`}
          onClick={handleSurfaceClick}
          onLoadedMetadata={handleLoadedMetadata}
          onDurationChange={handleDurationChange}
          onTimeUpdate={handleTimeUpdate}
          onProgress={handleProgressEvent}
          onPlay={handlePlay}
          onPlaying={handlePlaying}
          onPause={handlePause}
          onWaiting={handleWaiting}
          onCanPlay={handleCanPlay}
          onEnded={handleEnded}
          onError={handleVideoError}
          onSeeked={handleSeeked}
        />

        {/* Permanent demo-sample label — always visible, even when controls hide */}
        <div className="pointer-events-none absolute top-3 left-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2">
          <Badge tone="glass" size="sm" className="gap-1.5 tracking-[0.14em] text-white uppercase">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ember-400" />
            Demo sample
          </Badge>
          <span className="max-w-[220px] truncate rounded-full border border-white/10 bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-mist-200 backdrop-blur-md sm:max-w-[360px] sm:text-[11px]">
            {stream.title} · {stream.license}
          </span>
        </div>

        {/* Audio track tag */}
        <div className="pointer-events-none absolute top-3 right-3 z-20 flex items-center gap-1.5">
          <span className="rounded-full border border-iris-400/30 bg-black/55 px-2.5 py-1 text-[10px] font-extrabold tracking-[0.14em] text-iris-200 uppercase backdrop-blur-md">
            {audio === 'dub' ? 'Dub audio' : 'Sub audio'}
          </span>
        </div>

        {/* Resumed-from hint */}
        {resumedFrom != null && !ended && !error && (
          <div className="pointer-events-none absolute top-14 left-1/2 z-20 flex -translate-x-1/2 animate-fade-in items-center gap-1.5 rounded-full border border-mint-400/25 bg-ink-950/85 px-3 py-1.5 text-[11px] font-bold text-mint-200 shadow-lg backdrop-blur-md">
            <History aria-hidden="true" className="h-3.5 w-3.5" />
            Resumed from {formatClock(resumedFrom)}
          </div>
        )}

        {/* Start / autoplay overlay */}
        {showStartOverlay && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-gradient-to-t from-ink-950/95 via-ink-950/60 to-ink-950/45 px-5 text-center sm:gap-4">
            <span className="hidden items-center gap-1.5 rounded-full border border-ember-400/25 bg-ember-400/10 px-3 py-1 text-[10px] font-bold tracking-[0.16em] text-ember-300 uppercase sm:inline-flex">
              Demo playback · open sample film
            </span>
            <h3 className="max-w-xl text-[15px] leading-tight font-bold text-white drop-shadow-lg sm:text-2xl">
              {stream.title}
            </h3>
            <p className="hidden max-w-lg text-xs leading-relaxed text-mist-300 sm:block">{stream.blurb}</p>

            <button
              type="button"
              onClick={togglePlay}
              disabled={loading && !autoplayBlocked}
              aria-label={loading ? 'Starting sample film' : 'Play sample film'}
              className="pointer-events-auto mt-0.5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-iris-400 text-ink-950 transition-colors hover:bg-iris-300 active:scale-95 disabled:cursor-wait sm:mt-1 sm:h-[72px] sm:w-[72px]"
            >
              {loading ? (
                <LoaderCircle aria-hidden="true" className="h-6 w-6 animate-spin sm:h-8 sm:w-8" />
              ) : (
                <Play aria-hidden="true" className="ml-1 h-6 w-6 fill-current sm:h-8 sm:w-8" />
              )}
            </button>

            <p
              className={cn(
                'max-w-md text-[11px] leading-relaxed text-mist-300 sm:text-xs',
                !loading && !autoplayBlocked && 'hidden sm:block',
              )}
            >
              {loading && !autoplayBlocked ? (
                'Buffering the open sample film…'
              ) : autoplayBlocked ? (
                'Your browser blocked autoplay — press play to start the sample film.'
              ) : (
                <>
                  {stream.studio} · {stream.license}. Akari remembers which episode you were on; no licensed anime
                  footage is played here.
                </>
              )}
            </p>
          </div>
        )}

        {/* Buffering spinner after playback has begun */}
        {hasStarted && loading && !error && !ended && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-black/60 text-iris-200 backdrop-blur-md">
              <LoaderCircle aria-hidden="true" className="h-6 w-6 animate-spin" />
            </span>
          </div>
        )}

        {/* Paused overlay */}
        {showPausedOverlay && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Resume playback"
            className="absolute top-1/2 left-1/2 z-10 inline-flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-iris-400/95 text-ink-950 backdrop-blur-md transition-colors hover:bg-iris-300 active:scale-95"
          >
            <Play aria-hidden="true" className="ml-1 h-7 w-7 fill-current" />
          </button>
        )}

        {/* Error overlay */}
        {error && (
          <div role="alert" className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-ink-950/95 px-5 py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-300">
              <CircleAlert aria-hidden="true" className="h-6 w-6" />
            </span>
            <div className="max-w-md">
              <h3 className="font-display text-base font-bold text-mist-50 sm:text-lg">The sample stream could not load</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-mist-400 sm:text-sm">{error}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-mist-500">
                Your place on “{anime.title}” is still saved. This is an external open-licensed sample file, not the anime
                itself.
              </p>
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              <Button variant="primary" size="sm" onClick={handleRetry}>
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                Retry stream
              </Button>
              <a
                href={stream.src}
                target="_blank"
                rel="noreferrer noopener"
                className={buttonClasses({ variant: 'secondary', size: 'sm' })}
              >
                Open source file
              </a>
            </div>
          </div>
        )}

        {/* Ended overlay + auto-next countdown */}
        {ended && !error && (
          <div
            role="dialog"
            aria-label="Playback finished"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-ink-950/92 px-5 py-6 text-center backdrop-blur-sm"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-mint-400/15 text-mint-300">
              <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
            </span>
            <div className="max-w-md">
              <h3 className="font-display text-lg font-extrabold text-white sm:text-xl">
                {episode.number === 1 && anime.format === 'MOVIE' ? 'Sample film finished' : `Episode ${episode.number} finished`}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-mist-300 sm:text-sm">
                {countdownActive ? (
                  <>
                    Next up: <span className="font-semibold text-mist-100">Episode {episode.number + 1}</span> starts in{' '}
                    <span className="font-display inline-block min-w-4 text-base font-extrabold text-ember-300 tabular-nums">
                      {autoNextSeconds}
                    </span>{' '}
                    {autoNextSeconds === 1 ? 'second' : 'seconds'}.
                  </>
                ) : hasNext ? (
                  'Ready for the next episode whenever you are.'
                ) : (
                  "You've reached the latest episode listed for this title."
                )}
              </p>
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              {hasNext && (
                <Button variant="primary" size="md" onClick={handleGoNext}>
                  <SkipForward aria-hidden="true" className="h-4 w-4" />
                  Next episode
                </Button>
              )}
              <Button variant="secondary" size="md" onClick={handleReplay}>
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                Replay
              </Button>
            </div>
            {countdownActive && (
              <button
                type="button"
                onClick={() => setAutoNextSeconds(null)}
                className="rounded-full px-3 py-1 text-[11px] font-semibold text-mist-400 transition hover:bg-white/10 hover:text-white"
              >
                Cancel auto-next
              </button>
            )}
          </div>
        )}

        {/* Controls overlay */}
        <div
          className={cn(
            'pointer-events-none absolute inset-0 z-20 flex flex-col justify-end transition-opacity duration-300',
            controlsVisible ? 'opacity-100' : 'opacity-0',
          )}
        >
          <div
            className={cn(
              'bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pt-12 pb-2.5 sm:px-4 sm:pb-3',
              controlsVisible && 'pointer-events-auto',
            )}
          >
            {/* Seek bar */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="w-11 shrink-0 text-right text-[11px] font-bold text-white tabular-nums sm:w-12 sm:text-xs">
                {formatClock(currentTime)}
              </span>
              <div className="relative flex-1">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-white/20"
                >
                  <div className="h-full bg-white/30" style={{ width: `${(buffered * 100).toFixed(1)}%` }} />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration > 0 ? duration : 0}
                  step={0.1}
                  value={duration > 0 ? Math.min(currentTime, duration) : 0}
                  onChange={(event) => seekTo(Number(event.target.value))}
                  aria-label="Seek through sample video"
                  aria-valuetext={`${formatClock(currentTime)} of ${formatClock(duration)}`}
                  className="range-akari range-akari--sm relative z-10 w-full"
                  style={rangeStyle(progressPct)}
                />
              </div>
              <span className="w-11 shrink-0 text-[11px] font-bold text-mist-200 tabular-nums sm:w-12 sm:text-xs">
                {formatClock(duration)}
              </span>
            </div>

            {/* Buttons row */}
            <div className="mt-1.5 flex items-center gap-0.5 sm:gap-1">
              <button
                type="button"
                onClick={handleGoPrev}
                disabled={!hasPrev}
                aria-label="Previous episode"
                title={hasPrev ? 'Previous episode (P)' : 'No previous episode'}
                className="hidden h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:scale-90 disabled:pointer-events-none disabled:opacity-35 sm:inline-flex"
              >
                <SkipBack aria-hidden="true" className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? 'Pause (Space)' : 'Play (Space)'}
                title={playing ? 'Pause (Space)' : 'Play (Space)'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:scale-90"
              >
                {playing ? <Pause aria-hidden="true" className="h-5 w-5 fill-current" /> : <Play aria-hidden="true" className="ml-0.5 h-5 w-5 fill-current" />}
              </button>

              <button
                type="button"
                onClick={handleGoNext}
                disabled={!hasNext}
                aria-label="Next episode"
                title={hasNext ? 'Next episode (N)' : 'No next episode'}
                className="hidden h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:scale-90 disabled:pointer-events-none disabled:opacity-35 sm:inline-flex"
              >
                <SkipForward aria-hidden="true" className="h-4 w-4" />
              </button>

              <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px bg-white/15 sm:block" />

              <button
                type="button"
                onClick={() => skipBy(-10)}
                aria-label="Back 10 seconds"
                title="Back 10 seconds (J or ←)"
                className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-white transition hover:bg-white/15 active:scale-90"
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                <span className="text-[10px] font-bold">10</span>
              </button>

              <button
                type="button"
                onClick={() => skipBy(10)}
                aria-label="Forward 10 seconds"
                title="Forward 10 seconds (L or →)"
                className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-white transition hover:bg-white/15 active:scale-90"
              >
                <RotateCw aria-hidden="true" className="h-4 w-4" />
                <span className="text-[10px] font-bold">10</span>
              </button>

              <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px bg-white/15 sm:block" />

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted || volume === 0 ? 'Unmute (M)' : 'Mute (M)'}
                title={muted || volume === 0 ? 'Unmute (M)' : 'Mute (M)'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:scale-90"
              >
                {muted || volume === 0 ? <VolumeX aria-hidden="true" className="h-4 w-4" /> : <Volume2 aria-hidden="true" className="h-4 w-4" />}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(event) => {
                  const next = clamp01(Number(event.target.value));
                  applyVolume(next, next === 0);
                }}
                aria-label="Volume"
                aria-valuetext={`${volumePct}%`}
                className="range-akari range-akari--sm hidden w-20 md:block"
                style={rangeStyle(volumePct)}
              />

              <span className="flex-1" />

              <button
                type="button"
                onClick={cycleRate}
                aria-label={`Playback speed: ${rate} times. Click to change.`}
                title="Playback speed"
                className="inline-flex h-8 min-w-11 items-center justify-center rounded-full px-2 text-[11px] font-bold text-white transition hover:bg-white/15 active:scale-90"
              >
                {rate}×
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen (F)' : 'Enter fullscreen (F)'}
                title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:scale-90"
              >
                {isFullscreen ? <Minimize aria-hidden="true" className="h-4 w-4" /> : <Maximize aria-hidden="true" className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Player toolbar (kept outside the fullscreen shell) */}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5 rounded-lg border border-white/10 bg-ink-900 px-2 py-1.5">
        <ToolbarToggle
          label="Autoplay"
          active={autoplay}
          onClick={handleToggleAutoplay}
          title="Automatically try to start the episode when the player loads"
        />
        <ToolbarToggle
          label="Auto Next"
          active={autoNext}
          onClick={handleToggleAutoNext}
          title="Start the next episode automatically when this one finishes"
        />
        <button
          type="button"
          onClick={handleToggleShortcuts}
          aria-haspopup="dialog"
          title="Keyboard shortcuts"
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium text-mist-300 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <Keyboard aria-hidden="true" className="h-4 w-4" />
          Shortcuts
        </button>
        <button
          type="button"
          onClick={onToggleLightsOff}
          aria-pressed={lightsOff}
          title="Dim everything except the player (Esc exits)"
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors hover:bg-white/[0.06] hover:text-white',
            lightsOff ? 'text-iris-300' : 'text-mist-300',
          )}
        >
          {lightsOff ? (
            <Lightbulb aria-hidden="true" className="h-4 w-4" />
          ) : (
            <LightbulbOff aria-hidden="true" className="h-4 w-4" />
          )}
          Lights Off
        </button>
        <span
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium text-mist-400"
          title="Akari's built-in player, playing open sample films only"
        >
          <Clapperboard aria-hidden="true" className="h-4 w-4" />
          Akari
        </span>

        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleGoPrev}
            disabled={!hasPrev}
            aria-label="Previous episode"
            title={hasPrev ? 'Previous episode (P)' : 'No previous episode'}
            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[12px] font-medium text-mist-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-35"
          >
            <SkipBack aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Prev</span>
          </button>
          <span className="px-1.5 text-[12px] font-medium text-mist-300 tabular-nums">
            {episode.number === 1 && anime.format === 'MOVIE' ? 'Film' : `Episode ${episode.number}`}
            <span className="text-mist-500"> / {anime.totalEpisodes || anime.episodes.length}</span>
          </span>
          <button
            type="button"
            onClick={handleGoNext}
            disabled={!hasNext}
            aria-label="Next episode"
            title={hasNext ? 'Next episode (N)' : 'No next episode'}
            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[12px] font-medium text-mist-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-35"
          >
            <span className="hidden sm:inline">Next</span>
            <SkipForward aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Shortcuts dialog */}
      {showShortcuts && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="player-shortcuts-title"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close keyboard shortcuts"
            onClick={() => setShowShortcuts(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm"
            tabIndex={-1}
          />
          <div className="animate-scale-in relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-ink-850 shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/8 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-iris-500/15 text-iris-300">
                  <Keyboard aria-hidden="true" className="h-4 w-4" />
                </span>
                <div>
                  <h3 id="player-shortcuts-title" className="font-display text-base font-extrabold text-mist-50">
                    Keyboard shortcuts
                  </h3>
                  <p className="text-[11px] text-mist-500">Ignored while typing in a field</p>
                </div>
              </div>
              <button
                ref={shortcutsCloseRef}
                type="button"
                onClick={() => setShowShortcuts(false)}
                aria-label="Close keyboard shortcuts"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-mist-300 transition hover:bg-white/10 hover:text-white"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            <ul className="grid gap-1 p-3 sm:grid-cols-2">
              {SHORTCUTS.map((row) => (
                <li
                  key={row.label}
                  className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 odd:bg-white/[0.025]"
                >
                  <span className="text-xs font-medium text-mist-200">{row.label}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {row.keys.map((key) => (
                      <kbd
                        key={key}
                        className="rounded-md border border-white/12 bg-ink-900 px-1.5 py-0.5 font-sans text-[10px] font-bold text-mist-100 shadow-sm"
                      >
                        {key}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
            <div className="border-t border-white/8 px-5 py-3 text-[11px] leading-relaxed text-mist-500">
              Shortcuts also work when focus is outside a text field. When a button has focus, Space activates that button
              as usual.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToolbarToggle({
  label,
  active,
  onClick,
  title,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-md px-2.5 text-[12px] font-medium transition-colors hover:bg-white/[0.06] hover:text-white',
        active ? 'text-white' : 'text-mist-300',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-[11px] w-[11px] items-center justify-center rounded-[2px] border transition-colors',
          active ? 'border-iris-400 bg-iris-400 text-ink-950' : 'border-mist-500 bg-transparent',
        )}
      >
        {active && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
      </span>
      {label}
    </button>
  );
}
