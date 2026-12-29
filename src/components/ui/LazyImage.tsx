import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface LazyImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  /** Fallback tint colour (usually the cover's dominant colour). */
  fallbackColor?: string;
  /** Optional short text shown on the fallback tile, e.g. initials. */
  fallbackLabel?: string;
  eager?: boolean;
  sizes?: string;
}

/**
 * Lazy-loaded image with a flat placeholder, fade-in on load, and a dark tinted
 * fallback tile when the remote artwork is unavailable.
 */
export function LazyImage({
  src,
  alt,
  className,
  fallbackColor = '#b5a8ff',
  fallbackLabel,
  eager = false,
  sizes,
}: LazyImageProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(src ? 'loading' : 'error');

  useEffect(() => {
    setStatus(src ? 'loading' : 'error');
  }, [src]);

  if (!src || status === 'error') {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn('flex h-full w-full items-center justify-center overflow-hidden', className)}
        style={{
          background: `linear-gradient(155deg, ${fallbackColor}40 0%, #141414 68%)`,
        }}
      >
        {fallbackLabel ? (
          <span className="font-display text-2xl font-semibold tracking-tight text-white/55 select-none">
            {fallbackLabel}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <>
      {status === 'loading' && (
        <span aria-hidden="true" className="skeleton absolute inset-0 block" style={{ backgroundColor: `${fallbackColor}16` }} />
      )}
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : 'auto'}
        sizes={sizes}
        draggable={false}
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
        className={cn(
          'h-full w-full object-cover transition-opacity duration-300',
          status === 'loaded' ? 'opacity-100' : 'opacity-0',
          className,
        )}
      />
    </>
  );
}
