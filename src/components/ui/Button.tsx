import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'ember' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

const base =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-iris-400 text-ink-950 hover:bg-iris-300',
  secondary: 'border border-white/10 bg-ink-800 text-mist-100 hover:border-white/15 hover:bg-ink-700',
  ghost: 'text-mist-300 hover:bg-white/[0.06] hover:text-white',
  outline: 'border border-white/12 bg-transparent text-mist-100 hover:border-iris-400/50 hover:bg-iris-400/10 hover:text-white',
  ember: 'bg-ember-400 text-ink-950 hover:bg-ember-300',
  danger: 'border border-rose-400/25 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-sm',
  icon: 'h-10 w-10 p-0',
  'icon-sm': 'h-9 w-9 p-0',
};

export function buttonClasses(opts: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  const { variant = 'primary', size = 'md', className } = opts;
  return cn(base, variants[variant], sizes[size], className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: ReactNode;
}

export function Button({ variant = 'primary', size = 'md', className, type = 'button', children, ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClasses({ variant, size, className })} {...rest}>
      {children}
    </button>
  );
}
