import { describe, expect, it } from 'vitest';
import {
  audioLabel,
  episodeCountLabel,
  formatClock,
  formatCompact,
  formatCountdown,
  formatDate,
  formatDuration,
  formatLabel,
  formatMinutesLeft,
  formatRuntimeLabel,
  formatScore,
  formatYear,
  pluralize,
  progressPercent,
  runtimeShort,
  seasonForDate,
  seasonLabel,
  statusLabel,
} from '@/lib/format';
import type { Anime } from '@/types/anime';

describe('formatCompact', () => {
  it('keeps small numbers and abbreviates thousands with a lowercase k', () => {
    expect(formatCompact(0)).toBe('0');
    expect(formatCompact(999)).toBe('999');
    expect(formatCompact(1500)).toBe('1.5k');
    expect(formatCompact(1_234_567)).toBe('1.2m');
    expect(formatCompact(Number.NaN)).toBe('0');
  });
});

describe('formatScore', () => {
  it('renders a percentage or NR for missing scores', () => {
    expect(formatScore(86)).toBe('86%');
    expect(formatScore(0)).toBe('NR');
    expect(formatScore(null)).toBe('NR');
    expect(formatScore(undefined)).toBe('NR');
  });
});

describe('duration helpers', () => {
  it('formats minutes and hours', () => {
    expect(formatDuration(0)).toBe('—');
    expect(formatDuration(24)).toBe('24m');
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(95)).toBe('1h 35m');
  });

  it('uses compact runtime for movies and "min" for series', () => {
    expect(formatRuntimeLabel({ format: 'MOVIE', duration: 125 })).toBe('2h 5m');
    expect(formatRuntimeLabel({ format: 'TV', duration: 24 })).toBe('24 min');
    expect(runtimeShort(24)).toBe('24m');
  });
});

describe('formatDate and formatYear', () => {
  it('formats ISO dates in UTC without timezone drift', () => {
    expect(formatDate('2013-04-07')).toBe('Apr 07, 2013');
    expect(formatDate('2013-04-07', { year: false })).toBe('Apr 07');
    expect(formatYear('2013-04-07')).toBe('2013');
  });

  it('returns TBA for missing or invalid dates', () => {
    expect(formatDate(null)).toBe('TBA');
    expect(formatDate(undefined)).toBe('TBA');
    expect(formatDate('not-a-date')).toBe('TBA');
    expect(formatYear(null)).toBe('TBA');
  });
});

describe('formatClock', () => {
  it('formats m:ss and h:mm:ss', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(9)).toBe('0:09');
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(3599)).toBe('59:59');
    expect(formatClock(3661)).toBe('1:01:01');
  });

  it('guards against invalid input', () => {
    expect(formatClock(-5)).toBe('0:00');
    expect(formatClock(Number.NaN)).toBe('0:00');
  });
});

describe('formatCountdown', () => {
  const now = 1_700_000_000_000;
  it('returns "Airing now" at or after the target', () => {
    expect(formatCountdown(now, now)).toBe('Airing now');
    expect(formatCountdown(now - 5000, now)).toBe('Airing now');
  });

  it('formats days, hours, minutes and seconds', () => {
    expect(formatCountdown(now + (2 * 86400 + 3 * 3600) * 1000, now)).toBe('2d 3h');
    expect(formatCountdown(now + (4 * 3600 + 12 * 60) * 1000, now)).toBe('4h 12m');
    expect(formatCountdown(now + (12 * 60 + 5) * 1000, now)).toBe('12m 05s');
    expect(formatCountdown(now + 9000, now)).toBe('9s');
  });
});

describe('progress helpers', () => {
  it('computes a clamped whole-number percentage', () => {
    expect(progressPercent(30, 120)).toBe(25);
    expect(progressPercent(200, 100)).toBe(100);
    expect(progressPercent(-10, 100)).toBe(0);
    expect(progressPercent(10, 0)).toBe(0);
    expect(progressPercent(Number.NaN, 100)).toBe(0);
  });

  it('describes the remaining time naturally', () => {
    expect(formatMinutesLeft(30, 120)).toBe('2 min left');
    expect(formatMinutesLeft(100, 120)).toBe('less than a minute left');
    expect(formatMinutesLeft(130, 120)).toBe('less than a minute left');
  });
});

describe('label helpers', () => {
  it('pluralises', () => {
    expect(pluralize(1, 'episode')).toBe('1 episode');
    expect(pluralize(2, 'episode')).toBe('2 episodes');
    expect(pluralize(0, 'entry', 'entries')).toBe('0 entries');
  });

  it('maps status, season, format and audio values', () => {
    expect(statusLabel('FINISHED')).toBe('Finished');
    expect(statusLabel('RELEASING')).toBe('Airing');
    expect(statusLabel('NOT_YET_RELEASED')).toBe('Upcoming');
    expect(statusLabel('HIATUS')).toBe('On hiatus');
    expect(seasonLabel('SPRING')).toBe('Spring');
    expect(seasonLabel(null)).toBe('—');
    expect(formatLabel('TV_SHORT')).toBe('TV Short');
    expect(formatLabel('MOVIE')).toBe('Movie');
    expect(audioLabel(['sub'])).toBe('Sub');
    expect(audioLabel(['sub', 'dub'])).toBe('Sub & Dub');
    expect(audioLabel(['dub'])).toBe('Dub');
  });

  it('describes episode counts for partial snapshots and missing episodes', () => {
    const base = { episodes: [], totalEpisodes: 0, status: 'FINISHED', format: 'TV' } as unknown as Pick<
      Anime,
      'episodes' | 'totalEpisodes' | 'status' | 'format'
    >;
    const episodes = [{ number: 1 }, { number: 2 }] as Anime['episodes'];

    expect(episodeCountLabel({ ...base, episodes: [], status: 'RELEASING' })).toBe('Episodes TBA');
    expect(episodeCountLabel({ ...base, episodes: [] })).toBe('No episodes listed');
    expect(episodeCountLabel({ ...base, episodes, totalEpisodes: 2 })).toBe('2 episodes');
    expect(episodeCountLabel({ ...base, episodes, totalEpisodes: 24 })).toBe('2 of 24 episodes');
    expect(episodeCountLabel({ ...base, episodes: [episodes[0]], totalEpisodes: 1 })).toBe('1 episode');
  });
});

describe('seasonForDate', () => {
  it('maps months to anime seasons', () => {
    expect(seasonForDate(new Date(2026, 0, 15))).toBe('WINTER');
    expect(seasonForDate(new Date(2026, 1, 28))).toBe('WINTER');
    expect(seasonForDate(new Date(2026, 2, 1))).toBe('SPRING');
    expect(seasonForDate(new Date(2026, 4, 31))).toBe('SPRING');
    expect(seasonForDate(new Date(2026, 5, 1))).toBe('SUMMER');
    expect(seasonForDate(new Date(2026, 7, 31))).toBe('SUMMER');
    expect(seasonForDate(new Date(2026, 8, 1))).toBe('FALL');
    expect(seasonForDate(new Date(2026, 10, 30))).toBe('FALL');
    expect(seasonForDate(new Date(2026, 11, 1))).toBe('WINTER');
  });
});
