import type { ReactNode } from 'react';
import { WifiOff } from 'lucide-react';
import type { DataSource } from '@/lib/api';
import { cn } from '@/lib/utils';

interface SourceNoteProps {
  source: DataSource | undefined;
  className?: string;
  children?: ReactNode;
}

/**
 * Honest disclosure shown whenever a view had to fall back to the bundled offline snapshot because
 * live AniList data was unavailable (offline, rate-limited, timed out, or a partial-token mismatch).
 */
export function SourceNote({ source, className, children }: SourceNoteProps) {
  if (source !== 'snapshot') return null;
  return (
    <p
      role="note"
      className={cn(
        'flex items-start gap-2 rounded-lg border border-ember-400/25 bg-ember-400/10 px-3 py-2 text-[12px] leading-relaxed text-ember-200',
        className,
      )}
    >
      <WifiOff aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        {children ??
          'Offline snapshot — live AniList data is unavailable right now, so these results come from the bundled 59-title catalogue.'}
      </span>
    </p>
  );
}
