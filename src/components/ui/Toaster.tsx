import { useEffect } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { useToastStore, type Toast } from '@/store/useToastStore';
import { cn } from '@/lib/utils';

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((state) => state.dismiss);

  useEffect(() => {
    const id = window.setTimeout(() => dismiss(toast.id), 3200);
    return () => window.clearTimeout(id);
  }, [toast.id, dismiss]);

  return (
    <div
      className={cn(
        'pointer-events-auto flex max-w-sm animate-fade-up items-center gap-3 rounded-lg border px-3.5 py-3 text-[13px] font-medium shadow-2xl',
        toast.tone === 'success'
          ? 'border-mint-400/25 bg-ink-800 text-mist-50'
          : 'border-white/10 bg-ink-800 text-mist-100',
      )}
    >
      {toast.tone === 'success' ? (
        <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-mint-400" />
      ) : (
        <Info aria-hidden="true" className="h-4 w-4 shrink-0 text-iris-400" />
      )}
      <span className="leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={() => dismiss(toast.id)}
        aria-label="Dismiss notification"
        className="ml-1 rounded-md p-1 text-mist-400 transition hover:bg-white/10 hover:text-white"
      >
        <X aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[95] flex flex-col items-center gap-2 px-4 sm:right-6 sm:bottom-6 sm:left-auto sm:items-end sm:px-0"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
