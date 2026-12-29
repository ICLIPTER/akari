import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'amber' | 'iris' | 'mint' | 'solid' | 'glass' | 'outline' | 'danger';
export type BadgeSize = 'sm' | 'md';

const tones: Record<BadgeTone, string> = {
  neutral: 'border-white/10 bg-white/[0.06] text-mist-200',
  amber: 'border-ember-400/25 bg-ember-400/[0.12] text-ember-300',
  iris: 'border-iris-400/25 bg-iris-400/[0.14] text-iris-300',
  mint: 'border-mint-400/25 bg-mint-400/[0.12] text-mint-300',
  solid: 'border-transparent bg-iris-400 text-ink-950 font-bold',
  glass: 'border-white/12 bg-black/60 text-white backdrop-blur-md',
  outline: 'border-white/15 bg-transparent text-mist-200',
  danger: 'border-rose-400/25 bg-rose-500/15 text-rose-200',
};

const sizes: Record<BadgeSize, string> = {
  sm: 'px-1.5 py-0.5 text-[10px] gap-1',
  md: 'px-2 py-1 text-[11px] gap-1.5',
};

export function badgeClasses(tone: BadgeTone = 'neutral', size: BadgeSize = 'md', className?: string) {
  return cn(
    'inline-flex shrink-0 items-center rounded-md border font-medium leading-none tracking-wide whitespace-nowrap',
    tones[tone],
    sizes[size],
    className,
  );
}

export function Badge({
  children,
  tone = 'neutral',
  size = 'md',
  className,
  title,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  size?: BadgeSize;
  className?: string;
  title?: string;
}) {
  return (
    <span title={title} className={badgeClasses(tone, size, className)}>
      {children}
    </span>
  );
}
