import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Disc3,
  Film,
  Globe,
  Mic2,
  MonitorPlay,
  Tv,
  type LucideIcon,
} from 'lucide-react';
import { LazyImage } from '@/components/ui/LazyImage';
import { buttonClasses } from '@/components/ui/Button';
import { useNow } from '@/hooks/useNow';
import {
  addDays,
  getUtcOffsetLabel,
  getWeekDays,
  nextOccurrence,
  projectWeeklySlot,
  startOfSundayWeek,
  type ProjectedSlot,
  type WeekDay,
} from '@/lib/schedule';
import { formatCountdown, formatLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Anime, AnimeFormat } from '@/types/anime';

type FormatFilter = 'ALL' | AnimeFormat;

interface ScheduledEntry {
  anime: Anime;
  slot: ProjectedSlot;
}

const MIN_WEEK_OFFSET = -1;
const MAX_WEEK_OFFSET = 1;

const FORMAT_ICONS: Record<AnimeFormat, LucideIcon> = {
  TV: Tv,
  TV_SHORT: MonitorPlay,
  MOVIE: Film,
  SPECIAL: Disc3,
  OVA: Disc3,
  ONA: Clapperboard,
  MUSIC: Mic2,
};

/** Formats a Sunday-first week span like "Dec 27 – Jan 2" for the week navigator. */
function formatRailRange(days: WeekDay[]): string {
  if (days.length === 0) return '';
  // The rail is displayed Sunday-first, so pick the chronological bounds rather than the rail order.
  const times = days.map((day) => day.date.getTime());
  const first = new Date(Math.min(...times));
  const last = new Date(Math.max(...times));
  const sameMonth = first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear();
  const startLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(first);
  const endLabel = new Intl.DateTimeFormat('en-US', {
    month: sameMonth ? undefined : 'short',
    day: 'numeric',
  }).format(last);
  return `${startLabel} – ${endLabel}`;
}

/** Miruro-style weekly schedule: next-up strip, icon toolbar + week nav, oversized day rail, time-grouped compact cards. */
export function ScheduleCalendar({ releasing }: { releasing: Anime[] }) {
  const now = useNow(30_000);
  const today = useMemo(() => new Date(now), [now]);
  // The schedule week runs Sunday → Saturday (index 0 = Sunday), matching the oversized day rail.
  const baseWeekStart = useMemo(() => startOfSundayWeek(today), [today]);
  const todayIndex = today.getDay();

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(todayIndex);
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('ALL');
  const railRef = useRef<HTMLDivElement>(null);
  const dayRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const weekStart = useMemo(() => addDays(baseWeekStart, weekOffset * 7), [baseWeekStart, weekOffset]);
  const weekDays = useMemo(() => getWeekDays(weekStart, today, 'sunday'), [weekStart, today]);
  const railDays = weekDays;
  const rangeLabel = useMemo(() => formatRailRange(railDays), [railDays]);

  const formatOptions = useMemo<FormatFilter[]>(() => {
    const formats = [...new Set(releasing.map((anime) => anime.format))];
    return ['ALL', ...formats];
  }, [releasing]);

  const filteredReleasing = useMemo(
    () => (formatFilter === 'ALL' ? releasing : releasing.filter((anime) => anime.format === formatFilter)),
    [releasing, formatFilter],
  );

  const nextUp = useMemo(
    () =>
      releasing
        .filter((anime) => anime.nextAiring != null)
        .map((anime) => ({ anime, occurrence: nextOccurrence(anime.nextAiring!, now, anime.duration || 24) }))
        .sort((a, b) => a.occurrence.startsAt - b.occurrence.startsAt)
        .slice(0, 3),
    [releasing, now],
  );

  const entries = useMemo<ScheduledEntry[]>(() => {
    const out: ScheduledEntry[] = [];
    for (const anime of filteredReleasing) {
      if (!anime.nextAiring) continue;
      const slot = projectWeeklySlot(anime.nextAiring, weekStart, weekOffset, now, anime.duration || 24, 'sunday');
      if (slot.episode < 1) continue;
      out.push({ anime, slot });
    }
    return out.sort((a, b) => a.slot.startsAt - b.slot.startsAt);
  }, [filteredReleasing, weekStart, weekOffset, now]);

  const countsByDay = useMemo(() => {
    const counts = Array.from({ length: 7 }, () => 0);
    for (const entry of entries) counts[entry.slot.weekdayIndex] += 1;
    return counts;
  }, [entries]);

  const dayEntries = useMemo(
    () => entries.filter((entry) => entry.slot.weekdayIndex === selectedDay),
    [entries, selectedDay],
  );

  const timeGroups = useMemo(() => {
    const groups = new Map<string, ScheduledEntry[]>();
    for (const entry of dayEntries) {
      const key = entry.slot.timeLabel;
      const existing = groups.get(key);
      if (existing) existing.push(entry);
      else groups.set(key, [entry]);
    }
    return [...groups.entries()];
  }, [dayEntries]);

  const selectedDayInfo = weekDays[selectedDay] ?? weekDays[0];
  const offsetLabel = useMemo(() => getUtcOffsetLabel(today), [today]);

  // Keep the active day visible in the horizontally scrolling rail.
  useEffect(() => {
    const rail = railRef.current;
    const button = dayRefs.current[selectedDay];
    if (!rail || !button) return;
    const target = button.offsetLeft - (rail.clientWidth - button.offsetWidth) / 2;
    rail.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [selectedDay, weekOffset]);

  const changeWeek = (nextOffset: number) => {
    const clamped = Math.min(MAX_WEEK_OFFSET, Math.max(MIN_WEEK_OFFSET, nextOffset));
    setWeekOffset(clamped);
    setSelectedDay(clamped === 0 ? todayIndex : 0);
  };

  const jumpToNextAvailableDay = () => {
    for (let step = 1; step <= 7; step++) {
      const candidate = (selectedDay + step) % 7;
      if (countsByDay[candidate] > 0) {
        setSelectedDay(candidate);
        return;
      }
    }
  };

  const totalOnScreen = entries.length;

  return (
    <div className="flex flex-col gap-5">
      {/* Next up strip */}
      {nextUp.length > 0 && (
        <section aria-labelledby="next-up-heading">
          <h2 id="next-up-heading" className="sr-only">
            Next up
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {nextUp.map(({ anime, occurrence }) => {
              const isAiringNow = now >= occurrence.startsAt && now <= occurrence.endsAt;
              const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(
                new Date(occurrence.startsAt),
              );
              return (
                <Link
                  key={anime.id}
                  to={`/anime/${anime.id}/${anime.slug}`}
                  className="group relative flex h-[132px] items-center justify-between gap-3 overflow-hidden rounded-lg border border-white/10 bg-ink-900 p-3.5 transition-colors hover:border-white/20 hover:bg-ink-800"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-3/4 opacity-20 transition-opacity group-hover:opacity-30"
                  >
                    <LazyImage
                      src={anime.banner || anime.cover}
                      alt=""
                      fallbackColor={anime.coverColor}
                      sizes="420px"
                      className="object-cover"
                    />
                    <span className="absolute inset-0 bg-gradient-to-r from-ink-900 via-ink-900/70 to-ink-900/20" />
                  </span>

                  <span className="absolute top-0 left-0 flex h-6 w-7 items-center justify-center rounded-br-lg bg-mist-50 text-ink-950">
                    <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
                  </span>

                  <span className="relative min-w-0 flex-1 pl-1">
                    <span className="line-clamp-1 pr-2 text-[15px] leading-tight font-bold text-mist-50 transition-colors group-hover:text-iris-200">
                      {anime.title}
                    </span>
                    <span className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex h-6 items-center rounded-md border border-white/10 bg-black/40 px-2 text-[11px] font-semibold text-mist-100">
                        EP {occurrence.episode}
                      </span>
                      <span className="inline-flex h-6 items-center rounded-md border border-ember-400/20 bg-ember-400/10 px-2 text-[11px] font-semibold tracking-wide text-ember-300 uppercase">
                        {anime.audio.includes('sub') ? 'Sub' : 'Dub'}
                      </span>
                      <span className="inline-flex h-6 items-center rounded-md border border-white/10 bg-black/40 px-2 text-[11px] font-semibold text-mist-100 tabular-nums">
                        {time}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'mt-2 block text-[11px] font-medium',
                        isAiringNow ? 'text-mint-300' : 'text-mist-500',
                      )}
                    >
                      {isAiringNow ? 'Airing now' : `Starts in ${formatCountdown(occurrence.startsAt, now)}`}
                    </span>
                  </span>

                  <span className="relative block h-[100px] w-[73px] shrink-0 overflow-hidden rounded-md border border-white/10 bg-ink-800">
                    <LazyImage
                      src={anime.cover}
                      alt={`${anime.title} cover art`}
                      fallbackColor={anime.coverColor}
                      fallbackLabel={anime.title.slice(0, 1)}
                      sizes="73px"
                      className="transition-transform duration-500 group-hover:scale-105"
                    />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Toolbar: segmented format control + week navigator */}
      <section aria-labelledby="schedule-toolbar-heading" className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="schedule-toolbar-heading" className="sr-only">
          Schedule controls
        </h2>
        <div
          className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-ink-900 p-0.5"
          role="group"
          aria-label="Filter schedule by format"
        >
          {formatOptions.map((option) => {
            const active = option === formatFilter;
            const Icon = option === 'ALL' ? null : FORMAT_ICONS[option];
            return (
              <button
                key={option}
                type="button"
                onClick={() => setFormatFilter(option)}
                aria-pressed={active}
                aria-label={option === 'ALL' ? 'All formats' : formatLabel(option)}
                title={option === 'ALL' ? 'All formats' : formatLabel(option)}
                className={cn(
                  'inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-md px-2.5 text-[11.5px] font-semibold transition-colors',
                  active
                    ? 'bg-iris-400/25 text-iris-300'
                    : 'text-mist-400 hover:bg-white/[0.05] hover:text-white',
                )}
              >
                {Icon ? <Icon aria-hidden="true" className="h-3.5 w-3.5" /> : 'ALL'}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-ink-900 p-1">
          <button
            type="button"
            onClick={() => changeWeek(weekOffset - 1)}
            disabled={weekOffset <= MIN_WEEK_OFFSET}
            aria-label="Previous week"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-mist-200 transition-colors hover:bg-white/[0.07] hover:text-white disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => changeWeek(0)}
            title="Jump to this week"
            aria-label={`${rangeLabel}. Jump to this week`}
            className="inline-flex h-7 min-w-[112px] items-center justify-center rounded-md px-2 text-[12px] font-semibold text-mist-200 tabular-nums transition-colors hover:bg-white/[0.07] hover:text-white"
          >
            {rangeLabel}
          </button>
          <button
            type="button"
            onClick={() => changeWeek(weekOffset + 1)}
            disabled={weekOffset >= MAX_WEEK_OFFSET}
            aria-label="Next week"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-mist-200 transition-colors hover:bg-white/[0.07] hover:text-white disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Oversized day rail */}
      <div className="relative -mx-2.5 border-y border-white/[0.07] py-1">
        <div
          ref={railRef}
          className="no-scrollbar flex items-start gap-0 overflow-x-auto scroll-smooth px-2.5 sm:px-3"
          role="group"
          aria-label="Choose a day"
        >
          {railDays.map((day, position) => {
            const active = selectedDay === day.index;
            return (
              <div key={day.index} className="flex shrink-0 items-start">
                <button
                  ref={(node) => {
                    dayRefs.current[day.index] = node;
                  }}
                  type="button"
                  onClick={() => setSelectedDay(day.index)}
                  aria-pressed={active}
                  aria-label={`${day.long}, ${day.dateLabel}${day.isToday ? ' (today)' : ''} — ${countsByDay[day.index]} ${countsByDay[day.index] === 1 ? 'release' : 'releases'}`}
                  className="group flex min-w-[128px] flex-col items-center px-2 py-2 sm:min-w-[170px] sm:px-3 xl:min-w-[190px]"
                >
                  <span
                    className={cn(
                      'schedule-day text-[32px] leading-none whitespace-nowrap transition-colors sm:text-[46px] xl:text-[52px]',
                      active ? 'text-mist-50' : 'text-mist-500 group-hover:text-mist-200',
                    )}
                  >
                    {day.long}
                  </span>
                  <span
                    className={cn(
                      'mt-1.5 h-4 text-[12px] font-medium transition-opacity',
                      active ? 'text-mist-300 opacity-100' : 'opacity-0',
                    )}
                  >
                    {day.dateLabel}
                    {day.isToday ? ' · Today' : ''}
                  </span>
                </button>
                {position < railDays.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="schedule-day pt-1.5 text-[30px] leading-none text-mist-500 select-none sm:pt-2 sm:text-[44px] xl:text-[50px]"
                  >
                    /
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Day detail */}
      <div
        role="region"
        aria-live="polite"
        aria-label={`Broadcasts on ${selectedDayInfo.long}, ${selectedDayInfo.dateLabel}`}
        className="min-h-[220px]"
      >
        {dayEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/10 bg-ink-900/50 px-5 py-10 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-mist-400">
              <CalendarDays aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-base font-bold text-mist-100">
              {formatFilter !== 'ALL'
                ? `No ${formatLabel(formatFilter)} broadcasts on ${selectedDayInfo.long}`
                : `No broadcasts on ${selectedDayInfo.long}`}
            </h3>
            <p className="mt-1.5 max-w-md text-[13px] text-mist-400">
              {formatFilter !== 'ALL'
                ? 'Try another format filter, or jump to the next day that has a release.'
                : 'A quiet day on the calendar. Jump to the next day with a scheduled release.'}
            </p>
            {totalOnScreen > 0 && (
              <button
                type="button"
                onClick={jumpToNextAvailableDay}
                className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'mt-4' })}
              >
                Next release day
                <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            )}
            {totalOnScreen === 0 && formatFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setFormatFilter('ALL')}
                className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'mt-4' })}
              >
                Show all formats
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {timeGroups.map(([timeLabel, group]) => (
              <div key={timeLabel}>
                <div className="mb-2 flex items-center gap-1.5">
                  <ChevronRight aria-hidden="true" className="h-4 w-4 text-iris-300" />
                  <h3 className="text-[14px] leading-none font-bold tracking-[0.02em] text-mist-100 uppercase">
                    {timeLabel.replace(/^(\d):/, '0$1:')}
                  </h3>
                  <span className="ml-1 text-[11px] font-medium text-mist-500">
                    {group.length} {group.length === 1 ? 'title' : 'titles'}
                  </span>
                </div>
                <div className="grid gap-2.5 border-l-2 border-iris-400/50 pl-2.5 sm:grid-cols-2 xl:grid-cols-4">
                  {group.map(({ anime, slot }) => (
                    <ScheduleCard key={anime.id} anime={anime} slot={slot} now={now} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-1.5 rounded-lg border border-white/[0.07] bg-ink-900/50 px-3.5 py-3 text-[11.5px] leading-relaxed text-mist-500 sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-start gap-2">
            <Clock aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mist-500" />
            Weekly slots repeat on the same local weekday and time. Episode numbers roll forward one per week from the
            latest AniList broadcast — weeks around today are the most reliable.
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-mist-400">
            <Globe aria-hidden="true" className="h-3.5 w-3.5 text-iris-300" />
            Times shown in your timezone: {offsetLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

function ScheduleCard({ anime, slot, now }: { anime: Anime; slot: ProjectedSlot; now: number }) {
  const detailHref = `/anime/${anime.id}/${anime.slug}`;
  const availableEpisode = anime.episodes.find((episode) => episode.number === slot.episode);
  const watchHref = availableEpisode
    ? `/watch/${anime.id}/${anime.slug}?ep=${availableEpisode.number}&audio=${anime.audio.includes('sub') ? 'sub' : 'dub'}`
    : null;
  const isAiring = slot.state === 'airing';
  const isAired = slot.state === 'aired';
  const audio = anime.audio.includes('sub') ? 'Sub' : 'Dub';

  return (
    <article
      className={cn(
        'group relative flex h-[88px] min-w-0 items-stretch gap-2.5 overflow-hidden rounded-lg border border-white/10 bg-ink-900 p-2.5 transition-colors hover:border-white/20 hover:bg-ink-800',
        isAiring && 'border-mint-400/40',
        isAired && 'opacity-70 hover:opacity-100',
      )}
    >
      {/* Faded key art fills the right side */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[62%] opacity-25 transition-opacity group-hover:opacity-35">
        <LazyImage
          src={anime.banner || anime.cover}
          alt=""
          fallbackColor={anime.coverColor}
          sizes="260px"
          className="object-cover"
        />
        <span className="absolute inset-0 bg-gradient-to-r from-ink-900 via-ink-900/55 to-ink-900/10" />
      </span>

      <Link
        to={detailHref}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block h-[66px] w-[66px] shrink-0 overflow-hidden rounded-md border border-white/10 bg-ink-800"
      >
        <LazyImage
          src={anime.cover}
          alt=""
          fallbackColor={anime.coverColor}
          fallbackLabel={anime.title.slice(0, 1)}
          sizes="66px"
          className="transition-transform duration-500 group-hover:scale-105"
        />
      </Link>

      <div className="relative flex min-w-0 flex-1 flex-col py-0.5">
        <h4 className="line-clamp-1 text-[13px] leading-snug font-bold text-mist-50 transition-colors group-hover:text-iris-100">
          <Link to={watchHref ?? detailHref} className="outline-none">
            {anime.title}
          </Link>
        </h4>
        <p className="mt-0.5 line-clamp-1 text-[10.5px] font-medium text-mist-500">
          {formatLabel(anime.format)} · {isAiring ? 'On air now' : isAired ? `Aired at ${slot.timeLabel}` : `in ${formatCountdown(slot.startsAt, now)}`}
        </p>

        <div className="mt-auto flex items-end justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1">
            <span
              className={cn(
                'inline-flex h-[22px] items-center gap-1 rounded-md border px-1.5 text-[10px] leading-none font-bold whitespace-nowrap',
                isAiring
                  ? 'border-mint-400/30 bg-mint-400/10 text-mint-200'
                  : 'border-white/10 bg-black/45 text-mist-100',
              )}
            >
              {isAiring && <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-mint-400" />}
              EP {slot.episode}
            </span>
            <span className="inline-flex h-[22px] items-center gap-1 rounded-md border border-ember-400/20 bg-ember-400/10 px-1.5 text-[9.5px] leading-none font-semibold tracking-wide text-ember-300 uppercase">
              {audio}
            </span>
            {anime.nextAiring && slot.episode > anime.nextAiring.episode && slot.state === 'upcoming' && (
              <span className="hidden h-[22px] items-center rounded-md border border-white/10 bg-black/35 px-1.5 text-[9.5px] leading-none font-medium text-mist-400 sm:inline-flex">
                est.
              </span>
            )}
          </div>
          <span
            className={cn(
              'inline-flex h-[22px] shrink-0 items-center rounded-md border px-1.5 text-[10px] leading-none font-semibold whitespace-nowrap tabular-nums',
              isAiring
                ? 'border-mint-400/30 bg-mint-400/15 text-mint-200'
                : 'border-white/10 bg-black/50 text-mist-100',
            )}
          >
            {slot.timeLabel}
          </span>
        </div>
      </div>
    </article>
  );
}
