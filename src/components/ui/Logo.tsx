import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="Akari lantern-spark logo" className={cn('h-9 w-9 shrink-0', className)}>
      <defs>
        <linearGradient id="akari-mark-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d5ccff" />
          <stop offset="0.55" stopColor="#b5a8ff" />
          <stop offset="1" stopColor="#f5b942" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="12" fill="#141414" />
      <rect x="0.5" y="0.5" width="63" height="63" rx="11.5" fill="none" stroke="#f5f5f5" strokeOpacity="0.12" />
      <path d="M32 7l6.2 18.8L57 32l-18.8 6.2L32 57l-6.2-18.8L7 32l18.8-6.2z" fill="url(#akari-mark-gradient)" />
      <path d="M28.2 23.6L44 32l-15.8 8.4z" fill="#0e0e0e" />
    </svg>
  );
}

export function Logo({
  className,
  onClick,
  showWordmark = true,
}: {
  className?: string;
  onClick?: () => void;
  showWordmark?: boolean;
}) {
  return (
    <Link
      to="/"
      onClick={onClick}
      aria-label="Akari — home"
      className={cn('group inline-flex shrink-0 items-center gap-2', className)}
    >
      <LogoMark className="h-8 w-8 transition-transform duration-200 group-hover:scale-105" />
      {showWordmark && (
        <span className="text-[20px] leading-none font-semibold tracking-[0.1em] text-mist-50">
          AKARI
          <span className="text-iris-400">.</span>
        </span>
      )}
    </Link>
  );
}
