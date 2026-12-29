import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type HeadingAccent = 'iris' | 'ember' | 'mint';

const accents: Record<HeadingAccent, string> = {
  iris: 'bg-iris-400',
  ember: 'bg-ember-400',
  mint: 'bg-mint-400',
};

interface SectionHeadingProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  accent?: HeadingAccent;
  action?: ReactNode;
  className?: string;
  id?: string;
  as?: 'h1' | 'h2' | 'h3';
  size?: 'md' | 'lg' | 'xl';
}

/** Flat section header: thin accent bar, optional eyebrow, title, supporting copy and an action slot. */
export function SectionHeading({
  title,
  subtitle,
  eyebrow,
  accent = 'iris',
  action,
  className,
  id,
  as: Tag = 'h2',
  size = 'md',
}: SectionHeadingProps) {
  const sizes = {
    md: 'text-lg sm:text-xl',
    lg: 'text-xl sm:text-2xl',
    xl: 'text-2xl sm:text-3xl',
  } as const;

  return (
    <div className={cn('mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-[11px] font-medium tracking-[0.16em] text-mist-500 uppercase">{eyebrow}</p>}
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className={cn('h-5 w-1 shrink-0 rounded-full', accents[accent])} />
          <Tag id={id} className={cn('font-semibold text-mist-50', sizes[size])}>
            {title}
          </Tag>
        </div>
        {subtitle && <p className="mt-1 max-w-2xl pl-3.5 text-[13px] leading-relaxed text-mist-400">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}
