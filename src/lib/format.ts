import type { Anime, AnimeFormat, AnimeSeason, AnimeStatus, AudioTrack } from '@/types/anime';

const nfCompact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

export function formatCompact(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n < 1000) return String(n);
  return nfCompact.format(n).replace(/[KMBT]/g, (unit) => unit.toLowerCase());
}

export function formatScore(score: number | null | undefined): string {
  return typeof score === 'number' && score > 0 ? `${score}%` : 'NR';
}

export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '—';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function formatRuntimeLabel(anime: Pick<Anime, 'duration' | 'format'>): string {
  if (anime.format === 'MOVIE') return formatDuration(anime.duration);
  return `${anime.duration} min`;
}

/** 1970-01-01 ISO date string -> e.g. "Apr 07, 2013" (UTC-safe, no timezone drift). */
export function formatDate(iso: string | null | undefined, opts: { year?: boolean } = {}): string {
  if (!iso) return 'TBA';
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return 'TBA';
  const includeYear = opts.year ?? true;
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    ...(includeYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(d);
  return formatted;
}

export function formatYear(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 4) : 'TBA';
}

export function formatLongDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(date);
}

export function formatTimeOfDay(unixSeconds: number): string {
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(unixSeconds * 1000));
}

/** Seconds -> m:ss or h:mm:ss */
export function formatClock(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const s = Math.floor(totalSeconds % 60);
  const m = Math.floor((totalSeconds / 60) % 60);
  const h = Math.floor(totalSeconds / 3600);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Compact countdown between two epoch-ms values, e.g. "3d 4h", "4h 12m", "12m 05s", "Airing now". */
export function formatCountdown(targetMs: number, nowMs: number): string {
  const diff = Math.max(0, targetMs - nowMs);
  if (diff <= 0) return 'Airing now';
  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const seconds = Math.floor((diff % 60000) / 1000);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  return `${seconds}s`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** 0–100 completion percentage, tolerant of missing duration metadata. */
export function progressPercent(progress: number, duration: number): number {
  if (!Number.isFinite(progress) || progress <= 0) return 0;
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((progress / duration) * 100)));
}

export function formatMinutesLeft(progress: number, duration: number): string {
  const remaining = Math.max(0, (duration || 0) - (progress || 0));
  if (remaining < 60) return 'less than a minute left';
  return `${Math.ceil(remaining / 60)} min left`;
}

const STATUS_LABELS: Record<AnimeStatus, string> = {
  FINISHED: 'Finished',
  RELEASING: 'Airing',
  NOT_YET_RELEASED: 'Upcoming',
  CANCELLED: 'Cancelled',
  HIATUS: 'On hiatus',
};

export function statusLabel(status: AnimeStatus): string {
  return STATUS_LABELS[status] ?? status;
}

const SEASON_LABELS: Record<AnimeSeason, string> = {
  WINTER: 'Winter',
  SPRING: 'Spring',
  SUMMER: 'Summer',
  FALL: 'Fall',
};

export function seasonLabel(season: AnimeSeason | null | undefined): string {
  return season ? SEASON_LABELS[season] : '—';
}

const FORMAT_LABELS: Record<AnimeFormat, string> = {
  TV: 'TV',
  TV_SHORT: 'TV Short',
  MOVIE: 'Movie',
  SPECIAL: 'Special',
  OVA: 'OVA',
  ONA: 'ONA',
  MUSIC: 'Music',
};

export function formatLabel(format: AnimeFormat): string {
  return FORMAT_LABELS[format] ?? format;
}

export function audioLabel(audio: AudioTrack[]): string {
  if (audio.includes('dub') && audio.includes('sub')) return 'Sub & Dub';
  if (audio.includes('dub')) return 'Dub';
  return 'Sub';
}

export function episodeCountLabel(anime: Pick<Anime, 'episodes' | 'totalEpisodes' | 'status' | 'format'>): string {
  const available = anime.episodes.length;
  if (available === 0) return anime.status === 'RELEASING' ? 'Episodes TBA' : 'No episodes listed';
  const total = anime.totalEpisodes;
  if (total > available) return `${available} of ${total} episodes`;
  return pluralize(available, 'episode');
}

/** "25m" -> compact runtime text used on cards. */
export function runtimeShort(minutes: number): string {
  return `${minutes}m`;
}

export const SEASON_ORDER: AnimeSeason[] = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];

/** Season for a given date (northern-hemisphere anime convention). */
export function seasonForDate(date: Date): AnimeSeason {
  const m = date.getMonth();
  if (m <= 1 || m === 11) return 'WINTER';
  if (m <= 4) return 'SPRING';
  if (m <= 7) return 'SUMMER';
  return 'FALL';
}
