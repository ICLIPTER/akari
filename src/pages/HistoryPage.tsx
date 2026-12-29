import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CirclePlay,
  History as HistoryIcon,
  ListVideo,
  Play,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnimeRowCard } from '@/components/anime/AnimeRowCard';
import { Tabs, type TabOption } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { buttonClasses } from '@/components/ui/Button';
import { useLibraryStore, type HistoryEntry } from '@/store/useLibraryStore';
import { toast } from '@/store/useToastStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useNow } from '@/hooks/useNow';
import { useAnimeByIds } from '@/hooks/useCatalog';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { resolveMany } from '@/lib/api';
import { formatClock, formatMinutesLeft, progressPercent } from '@/lib/format';
import type { Anime } from '@/types/anime';

type HistoryFilter = 'all' | 'in-progress' | 'completed';

interface HistoryRow {
  entry: HistoryEntry;
  anime: Anime;
}

function startOfDay(ts: number): number {
  const date = new Date(ts);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function dayHeading(ts: number, now: number): string {
  const day = startOfDay(ts);
  const today = startOfDay(now);
  const diffDays = Math.round((today - day) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  const date = new Date(ts);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

function relativeTime(ts: number, now: number): string {
  const diff = Math.max(0, now - ts);
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 172_800_000) return 'Yesterday';
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function HistoryPage() {
  useDocumentTitle('Watch History');
  const now = useNow(60_000);
  const history = useLibraryStore((state) => state.history);
  const removeHistoryEntry = useLibraryStore((state) => state.removeHistoryEntry);
  const markCompleted = useLibraryStore((state) => state.markCompleted);
  const clearHistory = useLibraryStore((state) => state.clearHistory);

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [confirmingClear, setConfirmingClear] = useState(false);

  const historyIds = useMemo(() => [...new Set(history.map((entry) => entry.animeId))], [history]);
  const { data: hydrated } = useAnimeByIds(historyIds);

  const rows = useMemo<HistoryRow[]>(() => {
    const byId = new Map((hydrated?.items ?? resolveMany(historyIds)).map((anime) => [anime.id, anime]));
    return history
      .map((entry) => {
        const anime = byId.get(entry.animeId);
        return anime ? { entry, anime } : null;
      })
      .filter((row): row is HistoryRow => row !== null)
      .sort((a, b) => b.entry.updatedAt - a.entry.updatedAt);
  }, [history, historyIds, hydrated]);

  const inProgressCount = rows.filter((row) => !row.entry.completed).length;
  const completedCount = rows.filter((row) => row.entry.completed).length;
  const orphanCount = hydrated && hydrated.resolvedAll ? history.filter((entry) => !rows.some((row) => row.entry === entry)).length : 0;
  const hydrating = history.length > 0 && !hydrated && rows.length === 0;

  const tabs: TabOption<HistoryFilter>[] = [
    { value: 'all', label: 'All', icon: ListVideo, count: rows.length },
    { value: 'in-progress', label: 'In progress', icon: CirclePlay, count: inProgressCount },
    { value: 'completed', label: 'Completed', icon: CheckCircle2, count: completedCount },
  ];

  const filtered = useMemo(() => {
    if (filter === 'in-progress') return rows.filter((row) => !row.entry.completed);
    if (filter === 'completed') return rows.filter((row) => row.entry.completed);
    return rows;
  }, [rows, filter]);

  const grouped = useMemo(() => {
    const groups: { heading: string; rows: HistoryRow[] }[] = [];
    for (const row of filtered) {
      const heading = dayHeading(row.entry.updatedAt, now);
      const last = groups[groups.length - 1];
      if (last && last.heading === heading) last.rows.push(row);
      else groups.push({ heading, rows: [row] });
    }
    return groups;
  }, [filtered, now]);

  const latestResume = rows.find((row) => !row.entry.completed) ?? rows[0] ?? null;
  const totalSecondsWatched = rows.reduce((sum, row) => sum + Math.min(row.entry.progress, row.entry.duration || row.entry.progress), 0);

  const handleClear = () => {
    clearHistory();
    setConfirmingClear(false);
    toast('Watch history cleared', 'info');
  };

  const handleRemove = (row: HistoryRow) => {
    removeHistoryEntry(row.anime.id, row.entry.episodeNumber);
    toast(`Removed Episode ${row.entry.episodeNumber} of “${row.anime.title}” from history`, 'info');
  };

  const handleMarkCompleted = (row: HistoryRow) => {
    markCompleted(row.anime.id, row.entry.episodeNumber, row.entry.audio);
    toast(`Marked Episode ${row.entry.episodeNumber} as completed`, 'success');
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-2.5 pt-3 pb-6">
      {/* Header */}
      <section className="flex flex-col gap-5 rounded-lg border border-white/10 bg-ink-900 px-5 py-6 sm:px-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-mint-300 uppercase">
            <HistoryIcon aria-hidden="true" className="h-3.5 w-3.5" />
            Pick up where you left off
          </p>
          <h1 className="mt-2 text-[28px] leading-tight font-bold tracking-tight text-mist-50 sm:text-[32px]">
            Watch <span className="text-gradient">History</span>
          </h1>
          <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-mist-400">
            Every episode you’ve sampled on Akari, newest first. Resume from your saved timestamp, tidy up individual
            entries, or start fresh.
          </p>
          {rows.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="iris">{rows.length} {rows.length === 1 ? 'entry' : 'entries'}</Badge>
              <Badge tone="mint">{completedCount} completed</Badge>
              <Badge tone="amber">{inProgressCount} in progress</Badge>
              {totalSecondsWatched > 0 && (
                <Badge tone="neutral">{formatClock(totalSecondsWatched)} watched in samples</Badge>
              )}
            </div>
          )}
        </div>

        {rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {latestResume && (
              <Link
                to={`/watch/${latestResume.anime.id}/${latestResume.anime.slug}?ep=${latestResume.entry.episodeNumber}&audio=${latestResume.entry.audio}`}
                className={buttonClasses({ variant: 'primary', size: 'md', className: 'h-10' })}
              >
                <Play aria-hidden="true" className="h-4 w-4 fill-current" />
                {latestResume.entry.completed ? 'Rewatch latest' : 'Continue watching'}
              </Link>
            )}
            {!confirmingClear ? (
              <button
                type="button"
                onClick={() => setConfirmingClear(true)}
                className={buttonClasses({ variant: 'secondary', size: 'md', className: 'h-10' })}
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
                Clear history
              </button>
            ) : (
              <div
                role="group"
                aria-label="Confirm clearing watch history"
                className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-400/25 bg-rose-500/10 py-1 pr-1 pl-3.5"
              >
                <span className="text-xs font-semibold text-rose-100">Clear all {rows.length} entries?</span>
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex h-8 items-center rounded-md bg-rose-500 px-3 text-xs font-semibold text-white transition-colors hover:bg-rose-400"
                >
                  Yes, clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingClear(false)}
                  className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-mist-200 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {hydrating ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading watch history">
          {Array.from({ length: Math.min(history.length, 3) }, (_, index) => (
            <Skeleton key={index} className="h-[168px] w-full rounded-lg" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="Nothing in your history yet"
          description="Once you start watching an episode — even the open demo sample — Akari remembers the episode, audio preference and timestamp right here in your browser."
          action={
            <>
              <Link to="/search" className={buttonClasses({ variant: 'primary', size: 'md' })}>
                <Search aria-hidden="true" className="h-4 w-4" />
                Find something to watch
              </Link>
              <Link to="/" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
                Back home
              </Link>
            </>
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              ariaLabel="Filter watch history"
              options={tabs}
              value={filter}
              onChange={setFilter}
              size="md"
              idPrefix="history-filter"
            />
            <p className="text-xs font-medium text-mist-500">
              Stored locally · timestamps update as you watch
              {orphanCount > 0 ? ` · ${orphanCount} entr${orphanCount === 1 ? 'y' : 'ies'} for titles AniList could not return hidden` : ''}
            </p>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              compact
              icon={filter === 'completed' ? CheckCircle2 : CirclePlay}
              title={filter === 'completed' ? 'No completed episodes yet' : 'No episodes in progress'}
              description={
                filter === 'completed'
                  ? 'Finish a demo sample to the end and it will be marked as completed here.'
                  : 'Every episode in your history is currently marked as completed. Switch to “All” to see them.'
              }
              action={
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                >
                  Show all history
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              }
            />
          ) : (
            <div className="flex flex-col gap-7">
              {grouped.map((group) => (
                <section key={group.heading} aria-label={group.heading}>
                  <div className="mb-3 flex items-center gap-2.5">
                    <ChevronRight aria-hidden="true" className="h-4 w-4 text-mist-300" />
                    <h2 className="text-[13px] font-bold tracking-[0.06em] text-mist-50 uppercase">{group.heading}</h2>
                    <span className="rounded-md border border-white/10 bg-ink-800 px-2 py-0.5 text-[11px] font-semibold text-mist-300">
                      {group.rows.length}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/[0.07]" />
                  </div>

                  <ul className="flex flex-col gap-3">
                    {group.rows.map(({ entry, anime }) => {
                      const pct = entry.completed ? 100 : progressPercent(entry.progress, entry.duration);
                      const resumeHref = `/watch/${anime.id}/${anime.slug}?ep=${entry.episodeNumber}&audio=${entry.audio}`;
                      const isFeatureFilm = anime.format === 'MOVIE' && entry.episodeNumber === 1;

                      return (
                        <li key={`${entry.animeId}-${entry.episodeNumber}`}>
                          <AnimeRowCard
                            anime={anime}
                            active={!entry.completed}
                            footer={
                              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-mist-300">
                                    <span className="font-bold text-mist-100">
                                      {isFeatureFilm ? 'Feature film' : `Episode ${entry.episodeNumber}`}
                                    </span>
                                    <span aria-hidden="true" className="text-mist-500">•</span>
                                    <span className="rounded-md border border-iris-400/25 bg-iris-400/15 px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] text-iris-200 uppercase">
                                      {entry.audio}
                                    </span>
                                    {entry.completed ? (
                                      <span className="inline-flex items-center gap-1 font-semibold text-mint-300">
                                        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                                        Completed
                                      </span>
                                    ) : (
                                      <span>
                                        {entry.duration > 0
                                          ? `${pct}% watched · ${formatMinutesLeft(entry.progress, entry.duration)}`
                                          : 'In progress'}
                                      </span>
                                    )}
                                    <span aria-hidden="true" className="text-mist-500">•</span>
                                    <span className="text-mist-400">{relativeTime(entry.updatedAt, now)}</span>
                                  </div>

                                  <div className="mt-2 flex items-center gap-3">
                                    <div
                                      role="progressbar"
                                      aria-label={`Watch progress for ${anime.title} episode ${entry.episodeNumber}`}
                                      aria-valuemin={0}
                                      aria-valuemax={100}
                                      aria-valuenow={pct}
                                      className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-white/10"
                                    >
                                      <div
                                        className={
                                          entry.completed
                                            ? 'h-full rounded-full bg-mint-400'
                                            : 'h-full rounded-full bg-iris-400'
                                        }
                                        style={{ width: `${Math.max(pct, entry.progress > 0 ? 3 : 0)}%` }}
                                      />
                                    </div>
                                    {entry.duration > 0 && (
                                      <span className="hidden shrink-0 text-[11px] font-semibold text-mist-500 tabular-nums sm:inline">
                                        {formatClock(Math.min(entry.progress, entry.duration))} / {formatClock(entry.duration)}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-2">
                                  <Link
                                    to={resumeHref}
                                    className={buttonClasses({
                                      variant: entry.completed ? 'secondary' : 'primary',
                                      size: 'sm',
                                      className: 'h-9',
                                    })}
                                  >
                                    <Play aria-hidden="true" className="h-3 w-3 fill-current" />
                                    {entry.completed ? 'Watch again' : 'Resume'}
                                  </Link>
                                  {!entry.completed && (
                                    <button
                                      type="button"
                                      onClick={() => handleMarkCompleted({ entry, anime })}
                                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-ink-800 px-3 text-xs font-medium text-mist-200 transition-colors hover:border-mint-400/40 hover:bg-mint-400/10 hover:text-mint-200"
                                    >
                                      <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                                      Mark completed
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleRemove({ entry, anime })}
                                    aria-label={`Remove Episode ${entry.episodeNumber} of ${anime.title} from history`}
                                    title="Remove from history"
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-mist-400 transition-colors hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-200"
                                  >
                                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            }
                          />
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
