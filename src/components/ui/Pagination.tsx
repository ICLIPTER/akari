import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  className?: string;
  ariaLabel?: string;
  compact?: boolean;
}

type PageToken = number | 'start-ellipsis' | 'end-ellipsis';

export function getPageTokens(page: number, totalPages: number): PageToken[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const tokens: PageToken[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) tokens.push('start-ellipsis');
  for (let p = start; p <= end; p++) tokens.push(p);
  if (end < totalPages - 1) tokens.push('end-ellipsis');
  tokens.push(totalPages);
  return tokens;
}

export function Pagination({ page, totalPages, onChange, className, ariaLabel = 'Pagination', compact = false }: PaginationProps) {
  if (totalPages <= 1) return null;
  const tokens = getPageTokens(page, totalPages);
  const btn =
    'inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-30';

  return (
    <nav aria-label={ariaLabel} className={cn('flex flex-wrap items-center justify-center gap-1.5', className)}>
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className={cn(btn, 'border border-white/10 bg-ink-800 text-mist-200 hover:border-white/15 hover:bg-ink-700 hover:text-white')}
      >
        <ChevronLeft aria-hidden="true" className="h-4 w-4" />
        {!compact && <span className="ml-0.5 hidden sm:inline">Prev</span>}
      </button>

      {!compact &&
        tokens.map((token) =>
          typeof token === 'number' ? (
            <button
              key={token}
              type="button"
              onClick={() => onChange(token)}
              aria-label={`Page ${token}`}
              aria-current={token === page ? 'page' : undefined}
              className={cn(
                btn,
                token === page
                  ? 'bg-iris-400 font-semibold text-ink-950'
                  : 'text-mist-300 hover:bg-white/[0.06] hover:text-white',
              )}
            >
              {token}
            </button>
          ) : (
            <span key={token} aria-hidden="true" className="px-1 text-sm text-mist-500">
              …
            </span>
          ),
        )}

      {compact && (
        <span className="px-2 text-[13px] font-medium text-mist-300 tabular-nums">
          <span className="font-semibold text-mist-50">{page}</span>
          <span className="mx-1 text-mist-500">/</span>
          {totalPages}
        </span>
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
        className={cn(btn, 'border border-white/10 bg-ink-800 text-mist-200 hover:border-white/15 hover:bg-ink-700 hover:text-white')}
      >
        {!compact && <span className="mr-0.5 hidden sm:inline">Next</span>}
        <ChevronRight aria-hidden="true" className="h-4 w-4" />
      </button>
    </nav>
  );
}
