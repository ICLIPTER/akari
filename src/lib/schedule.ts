import type { NextAiring } from '@/types/anime';

export const DAY_MS = 86_400_000;
export const WEEK_MS = 7 * DAY_MS;

export interface NextOccurrence {
  episode: number;
  startsAt: number;
  endsAt: number;
  weeksAhead: number;
}

/**
 * Projects a weekly airing slot onto the next actual broadcast at or after `nowMs`.
 * If the provider's `airingAt` is already in the past (e.g. the catalogue snapshot is older than today),
 * the slot rolls forward week by week and the episode number advances accordingly.
 */
export function nextOccurrence(nextAiring: NextAiring, nowMs: number, durationMin = 24): NextOccurrence {
  let startsAt = nextAiring.airingAt * 1000;
  let episode = nextAiring.episode;
  let weeksAhead = 0;
  const durationMs = durationMin * 60_000;
  while (startsAt + durationMs < nowMs) {
    startsAt += WEEK_MS;
    episode += 1;
    weeksAhead += 1;
  }
  return { episode, startsAt, endsAt: startsAt + durationMs, weeksAhead };
}

export type AiringState = 'upcoming' | 'airing' | 'aired';

export function airingState(occurrence: Pick<NextOccurrence, 'startsAt' | 'endsAt'>, nowMs: number): AiringState {
  if (nowMs < occurrence.startsAt) return 'upcoming';
  if (nowMs <= occurrence.endsAt) return 'airing';
  return 'aired';
}

/** Monday-first start of the week at local midnight. */
export function startOfWeek(date: Date): Date {
  const result = new Date(date);
  const offset = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - offset);
  result.setHours(0, 0, 0, 0);
  return result;
}

/** Sunday-first start of the week at local midnight (used by the schedule rail, which reads Sunday → Saturday). */
export function startOfSundayWeek(date: Date): Date {
  const result = new Date(date);
  result.setDate(result.getDate() - result.getDay());
  result.setHours(0, 0, 0, 0);
  return result;
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export type WeekStartDay = 'monday' | 'sunday';

export interface WeekDay {
  /** Position in the week: 0 = Monday … 6 = Sunday (or 0 = Sunday … 6 = Saturday when the week starts on Sunday). */
  index: number;
  date: Date;
  short: string;
  long: string;
  dateLabel: string;
  isToday: boolean;
}

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LONG_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SHORT_DAYS_SUNDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_DAYS_SUNDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function getWeekDays(weekStart: Date, today: Date, weekStartsOn: WeekStartDay = 'monday'): WeekDay[] {
  const shortDays = weekStartsOn === 'sunday' ? SHORT_DAYS_SUNDAY : SHORT_DAYS;
  const longDays = weekStartsOn === 'sunday' ? LONG_DAYS_SUNDAY : LONG_DAYS;
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    return {
      index,
      date,
      short: shortDays[index],
      long: longDays[index],
      dateLabel: new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(date),
      isToday:
        date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === today.getDate(),
    };
  });
}

export interface ProjectedSlot {
  weekdayIndex: number;
  startsAt: number;
  endsAt: number;
  episode: number;
  state: AiringState;
  /** Start time formatted for the day rail: "10:00 PM" */
  timeLabel: string;
}

/**
 * Projects a weekly slot onto a specific week (weekOffset relative to the week containing today).
 * Episode numbers step by one per week so browsing previous/next weeks stays coherent.
 */
export function projectWeeklySlot(
  nextAiring: NextAiring,
  weekStart: Date,
  weekOffset: number,
  nowMs: number,
  durationMin = 24,
  weekStartsOn: WeekStartDay = 'monday',
): ProjectedSlot {
  const airing = new Date(nextAiring.airingAt * 1000);
  const weekdayIndex = weekStartsOn === 'sunday' ? airing.getDay() : (airing.getDay() + 6) % 7;
  const start = addDays(weekStart, weekdayIndex);
  start.setHours(airing.getHours(), airing.getMinutes(), 0, 0);
  const startsAt = start.getTime();
  const endsAt = startsAt + durationMin * 60_000;
  return {
    weekdayIndex,
    startsAt,
    endsAt,
    episode: nextAiring.episode + weekOffset,
    state: airingState({ startsAt, endsAt }, nowMs),
    timeLabel: new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(start),
  };
}

export function formatWeekRange(weekStart: Date): string {
  const end = addDays(weekStart, 6);
  const startLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(weekStart);
  const sameMonth = weekStart.getMonth() === end.getMonth() && weekStart.getFullYear() === end.getFullYear();
  const endLabel = new Intl.DateTimeFormat('en-US', {
    month: sameMonth ? undefined : 'short',
    day: 'numeric',
  }).format(end);
  return `${startLabel} – ${endLabel}`;
}

/** Local UTC offset, e.g. "UTC+08:00" */
export function getUtcOffsetLabel(date = new Date()): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}
