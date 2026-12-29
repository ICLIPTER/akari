import { CircleAlert, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { cn } from '@/lib/utils';

interface ErrorMessageProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
  compact?: boolean;
}

export function ErrorMessage({
  title = 'Something went wrong',
  message = 'We could not load this content. Please try again in a moment.',
  onRetry,
  retryLabel = 'Try again',
  className,
  compact = false,
}: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-lg border border-rose-400/20 bg-rose-500/[0.06] px-6 text-center',
        compact ? 'py-6' : 'py-14',
        className,
      )}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-rose-500/15 text-rose-300">
        <CircleAlert aria-hidden="true" className="h-5 w-5" />
      </span>
      <div className="max-w-md">
        <h3 className="text-base font-semibold text-mist-50">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-mist-400">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
