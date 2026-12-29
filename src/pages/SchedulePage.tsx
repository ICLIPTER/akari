import { Link } from 'react-router-dom';
import { CalendarDays, Sparkles } from 'lucide-react';
import { ScheduleCalendar } from '@/components/schedule/ScheduleCalendar';
import { ScheduleSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { EmptyState } from '@/components/ui/EmptyState';
import { buttonClasses } from '@/components/ui/Button';
import { SourceNote } from '@/components/ui/SourceNote';
import { useScheduleData } from '@/hooks/useCatalog';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function SchedulePage() {
  useDocumentTitle('Schedule');
  const { data, isPending, isError, refetch } = useScheduleData();

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-2.5 pt-3 pb-6">
      <h1 className="sr-only">Airing schedule</h1>

      {isPending && <ScheduleSkeleton />}

      {isError && !data && (
        <ErrorMessage
          title="The schedule could not be loaded"
          message="AniList's broadcast schedule is unavailable right now. Please try again."
          onRetry={() => void refetch()}
        />
      )}

      <SourceNote source={data?.source}>
        Offline snapshot schedule — live AniList broadcast times are unavailable right now, so airing slots are projected
        from the bundled snapshot.
      </SourceNote>

      {data && data.releasing.length === 0 && (
        <EmptyState
          icon={CalendarDays}
          title="No upcoming broadcasts were found"
          description="AniList returned no airing slots for the coming week. Browse the full library in the meantime."
          action={
            <Link to="/search" className={buttonClasses({ variant: 'primary', size: 'md' })}>
              <Sparkles aria-hidden="true" className="h-4 w-4" />
              Browse all titles
            </Link>
          }
        />
      )}

      {data && data.releasing.length > 0 && <ScheduleCalendar releasing={data.releasing} />}
    </div>
  );
}
