import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  WEEK_MS,
  addDays,
  airingState,
  formatWeekRange,
  getUtcOffsetLabel,
  getWeekDays,
  nextOccurrence,
  projectWeeklySlot,
  startOfSundayWeek,
  startOfWeek,
} from '@/lib/schedule';

describe('nextOccurrence', () => {
  const baseSeconds = Math.floor(Date.UTC(2026, 5, 1, 12, 0, 0) / 1000);

  it('keeps a future broadcast in place', () => {
    const next = nextOccurrence({ episode: 5, airingAt: baseSeconds + 3600 }, baseSeconds * 1000, 24);
    expect(next.episode).toBe(5);
    expect(next.weeksAhead).toBe(0);
    expect(next.startsAt).toBe((baseSeconds + 3600) * 1000);
    expect(next.endsAt).toBe(next.startsAt + 24 * 60_000);
  });

  it('does not roll forward while the broadcast is still airing', () => {
    const start = (baseSeconds + 3600) * 1000;
    const midBroadcast = start + 23 * 60_000;
    const next = nextOccurrence({ episode: 5, airingAt: baseSeconds + 3600 }, midBroadcast, 24);
    expect(next.episode).toBe(5);
    expect(next.weeksAhead).toBe(0);
    expect(airingState(next, midBroadcast)).toBe('airing');
  });

  it('rolls forward week by week once the broadcast has ended', () => {
    const start = (baseSeconds + 3600) * 1000;
    const justAfter = start + 24 * 60_000 + 1;
    const next = nextOccurrence({ episode: 5, airingAt: baseSeconds + 3600 }, justAfter, 24);
    expect(next.episode).toBe(6);
    expect(next.weeksAhead).toBe(1);
    expect(next.startsAt).toBe(start + WEEK_MS);
    expect(next.startsAt).toBeGreaterThan(justAfter);
  });

  it('advances the episode number for each skipped week', () => {
    const airingAt = baseSeconds - Math.floor((3 * WEEK_MS) / 1000) - 3600;
    const now = baseSeconds * 1000;
    const next = nextOccurrence({ episode: 12, airingAt }, now, 24);
    expect(next.weeksAhead).toBe(4);
    expect(next.episode).toBe(16);
    expect(next.startsAt).toBeGreaterThan(now);
    expect(next.startsAt - now).toBeLessThanOrEqual(WEEK_MS);
  });
});

describe('airingState', () => {
  const occurrence = { startsAt: 1_000_000, endsAt: 1_000_000 + 24 * 60_000 };

  it('reports upcoming, airing and aired around the boundaries', () => {
    expect(airingState(occurrence, occurrence.startsAt - 1)).toBe('upcoming');
    expect(airingState(occurrence, occurrence.startsAt)).toBe('airing');
    expect(airingState(occurrence, occurrence.endsAt)).toBe('airing');
    expect(airingState(occurrence, occurrence.endsAt + 1)).toBe('aired');
  });
});

describe('week helpers', () => {
  it('startOfWeek returns Monday at local midnight', () => {
    // Wednesday, Jan 7 2026 15:30 local -> Monday, Jan 5 2026 00:00 local
    const start = startOfWeek(new Date(2026, 0, 7, 15, 30, 45, 123));
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(0);
    expect(start.getDate()).toBe(5);
    expect(start.getDay()).toBe(1);
    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
    expect(start.getSeconds()).toBe(0);
    expect(start.getMilliseconds()).toBe(0);
  });

  it('startOfWeek on a Monday returns the same day and on a Sunday returns the previous Monday', () => {
    const monday = startOfWeek(new Date(2026, 11, 28, 8, 0));
    expect(monday.getDate()).toBe(28);
    expect(monday.getDay()).toBe(1);

    const sunday = startOfWeek(new Date(2027, 0, 3, 23, 59));
    expect(sunday.getMonth()).toBe(11);
    expect(sunday.getFullYear()).toBe(2026);
    expect(sunday.getDate()).toBe(28);
    expect(sunday.getDay()).toBe(1);
  });

  it('addDays does not mutate the original date and crosses month boundaries', () => {
    const original = new Date(2026, 11, 30, 12, 0);
    const next = addDays(original, 3);
    expect(original.getDate()).toBe(30);
    expect(next.getFullYear()).toBe(2027);
    expect(next.getMonth()).toBe(0);
    expect(next.getDate()).toBe(2);
  });

  it('getWeekDays builds a seven-day Monday-first rail with today flagged', () => {
    const today = new Date(2026, 11, 30, 18, 0);
    const weekStart = startOfWeek(today);
    const days = getWeekDays(weekStart, today);

    expect(days).toHaveLength(7);
    expect(days.map((day) => day.index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(days.map((day) => day.short)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(days.map((day) => day.long)).toEqual([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]);
    expect(days[0].date.getDate()).toBe(28);
    expect(days[6].date.getDate()).toBe(3);
    expect(days[6].date.getMonth()).toBe(0);
    expect(days.filter((day) => day.isToday).map((day) => day.index)).toEqual([2]);
    expect(days[2].dateLabel).toBe(new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(today));
  });

  it('startOfSundayWeek returns Sunday at local midnight and getWeekDays supports a Sunday-first rail', () => {
    // Tuesday, Dec 29 2026 -> Sunday, Dec 27 2026 00:00 local
    const today = new Date(2026, 11, 29, 18, 0);
    const weekStart = startOfSundayWeek(today);
    expect(weekStart.getDay()).toBe(0);
    expect(weekStart.getDate()).toBe(27);
    expect(weekStart.getHours()).toBe(0);

    const days = getWeekDays(weekStart, today, 'sunday');
    expect(days.map((day) => day.short)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(days.map((day) => day.long)).toEqual([
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ]);
    expect(days[0].date.getDate()).toBe(27);
    expect(days[6].date.getMonth()).toBe(0);
    expect(days[6].date.getDate()).toBe(2);
    // Tuesday is position 2 in a Sunday-first week.
    expect(days.filter((day) => day.isToday).map((day) => day.index)).toEqual([2]);
  });

  it('formatWeekRange gives compact ranges within and across months', () => {
    expect(formatWeekRange(new Date(2026, 11, 7))).toBe('Dec 7 – 13');
    expect(formatWeekRange(new Date(2026, 11, 28))).toBe('Dec 28 – Jan 3');
  });

  it('getUtcOffsetLabel matches the runtime timezone offset', () => {
    const date = new Date(2026, 5, 15, 12, 0);
    const offsetMinutes = -date.getTimezoneOffset();
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMinutes);
    const expected = `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
    expect(getUtcOffsetLabel(date)).toBe(expected);
    expect(getUtcOffsetLabel(date)).toMatch(/^UTC[+-]\d{2}:\d{2}$/);
  });
});

describe('projectWeeklySlot', () => {
  const wednesdayAiring = new Date(2026, 11, 30, 21, 30, 0, 0);
  const nextAiring = { episode: 12, airingAt: Math.floor(wednesdayAiring.getTime() / 1000) };
  const weekStart = startOfWeek(new Date(2026, 11, 28, 10, 0));
  const expectedLabel = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(wednesdayAiring);

  it('projects the slot into the requested week with the right weekday, time and episode', () => {
    const before = new Date(2026, 11, 29, 8, 0).getTime();
    const slot = projectWeeklySlot(nextAiring, weekStart, 0, before, 24);

    expect(slot.weekdayIndex).toBe(2);
    expect(slot.episode).toBe(12);
    expect(slot.startsAt).toBe(wednesdayAiring.getTime());
    expect(slot.endsAt).toBe(wednesdayAiring.getTime() + 24 * 60_000);
    expect(slot.timeLabel).toBe(expectedLabel);
    expect(slot.state).toBe('upcoming');
  });

  it('steps episodes and dates for adjacent weeks', () => {
    const now = new Date(2026, 11, 29, 8, 0).getTime();
    const previous = projectWeeklySlot(nextAiring, addDays(weekStart, -7), -1, now, 24);
    expect(previous.episode).toBe(11);
    expect(previous.startsAt).toBe(wednesdayAiring.getTime() - WEEK_MS);
    expect(previous.state).toBe('aired');

    const nextWeek = projectWeeklySlot(nextAiring, addDays(weekStart, 7), 1, now, 24);
    expect(nextWeek.episode).toBe(13);
    expect(nextWeek.startsAt).toBe(wednesdayAiring.getTime() + WEEK_MS);
    expect(nextWeek.startsAt - previous.startsAt).toBe(2 * WEEK_MS);
    expect(nextWeek.state).toBe('upcoming');
  });

  it('reports airing while inside the broadcast window', () => {
    const during = wednesdayAiring.getTime() + 10 * 60_000;
    const slot = projectWeeklySlot(nextAiring, weekStart, 0, during, 24);
    expect(slot.state).toBe('airing');
  });

  it('projects into a Sunday-first week using Sunday-based weekday indices', () => {
    const sundayAiring = new Date(2026, 11, 27, 9, 15, 0, 0); // Sunday
    const sundayStart = startOfSundayWeek(new Date(2026, 11, 29, 8, 0));
    const sundaySlot = projectWeeklySlot(
      { episode: 3, airingAt: Math.floor(sundayAiring.getTime() / 1000) },
      sundayStart,
      0,
      0,
      24,
      'sunday',
    );
    expect(sundaySlot.weekdayIndex).toBe(0);
    expect(sundaySlot.startsAt).toBe(sundayAiring.getTime());

    // The same Wednesday airing used above lands on index 3 (Sun = 0).
    const wednesdaySlot = projectWeeklySlot(nextAiring, sundayStart, 0, 0, 24, 'sunday');
    expect(wednesdaySlot.weekdayIndex).toBe(3);
    expect(new Date(wednesdaySlot.startsAt).getDay()).toBe(3);
  });

  it('uses the supplied duration for the end time', () => {
    const slot = projectWeeklySlot(nextAiring, weekStart, 0, 0, 60);
    expect(slot.endsAt - slot.startsAt).toBe(60 * 60_000);
    expect(DAY_MS).toBe(86_400_000);
  });
});
