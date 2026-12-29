import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({ icon: Icon, title, description, action, className, compact = false }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-white/10 bg-ink-900/60 px-6 text-center',
        compact ? 'py-8' : 'py-16',
        className,
      )}
    >
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-white/10 bg-ink-800 text-iris-400">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <h3 className="text-lg font-semibold text-mist-50 sm:text-xl">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm leading-relaxed text-mist-400">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
