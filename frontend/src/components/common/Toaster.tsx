import { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { cn } from '@/lib/utils';

const icons = {
  default: Info,
  info: Info,
  success: CheckCircle2,
  error: XCircle,
  warning: AlertCircle,
};

const styles = {
  default: 'border-border',
  info: 'border-info/40',
  success: 'border-success/40',
  error: 'border-destructive/40',
  warning: 'border-warning/40',
};

const iconColor = {
  default: 'text-muted-foreground',
  info: 'text-info',
  success: 'text-success',
  error: 'text-destructive',
  warning: 'text-warning',
};

export function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    toasts.forEach((t) => {
      if (!timers.current[t.id]) {
        timers.current[t.id] = setTimeout(() => dismiss(t.id), 4200);
      }
    });
  }, [toasts, dismiss]);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => {
        const Icon = icons[t.variant];
        return (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-lg border bg-card p-3.5 shadow-lg animate-in slide-in-from-bottom-2 fade-in',
              styles[t.variant],
            )}
            role="status"
          >
            <Icon className={cn('mt-0.5 h-4.5 w-4.5 shrink-0', iconColor[t.variant])} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
              )}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
