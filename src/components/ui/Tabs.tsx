import type { KeyboardEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TabOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md' | 'lg';
  /** Uppercase micro-label tabs (home shelves) vs. title-case section tabs (detail page). */
  uppercase?: boolean;
  className?: string;
  fullWidth?: boolean;
  idPrefix?: string;
}

const sizeClasses = {
  sm: 'h-8 px-3 text-[11px]',
  md: 'h-[42px] px-2.5 text-[11px] sm:px-5 sm:text-[12px]',
  mdTitle: 'h-[44px] px-2.5 text-[12.5px] sm:px-5 sm:text-[14px]',
  lg: 'h-11 px-6 text-[13px]',
} as const;

/** Flat segmented tabs with lavender active state and roving arrow-key support. */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  uppercase = true,
  className,
  fullWidth = false,
  idPrefix = 'tabs',
}: TabsProps<T>) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const currentIndex = options.findIndex((option) => option.value === value);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % options.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + options.length) % options.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = options.length - 1;
    const next = options[nextIndex];
    onChange(next.value);
    const container = event.currentTarget;
    window.requestAnimationFrame(() => {
      const node = container.querySelector<HTMLButtonElement>(`#${CSS.escape(`${idPrefix}-tab-${next.value}`)}`);
      node?.focus();
    });
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn(
        'inline-flex max-w-full items-center overflow-x-auto rounded-lg border border-white/10 bg-ink-900 p-0.5 no-scrollbar',
        fullWidth && 'flex w-full',
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            id={`${idPrefix}-tab-${option.value}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${option.value}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors duration-150',
              uppercase ? 'tracking-[0.04em] uppercase' : 'tracking-normal normal-case',
              size === 'md' && !uppercase ? sizeClasses.mdTitle : sizeClasses[size],
              fullWidth && 'flex-1',
              active
                ? uppercase
                  ? 'bg-iris-400/25 text-iris-400'
                  : 'bg-iris-400/25 text-mist-50'
                : 'text-mist-300 hover:bg-white/[0.05] hover:text-white',
            )}
          >
            {Icon && <Icon aria-hidden="true" className="h-3.5 w-3.5" />}
            {option.label}
            {typeof option.count === 'number' && (
              <span
                className={cn(
                  'rounded px-1.5 py-0.5 text-[10px] leading-none font-semibold',
                  active ? 'bg-iris-400/20 text-iris-200' : 'bg-white/[0.07] text-mist-300',
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
