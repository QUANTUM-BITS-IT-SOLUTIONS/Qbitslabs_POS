import { AlertTriangle, CloudOff, Lock, RefreshCw, WifiOff } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

export type ErrorKind = 'generic' | 'network' | 'permission' | 'notfound';

const KIND_META: Record<ErrorKind, { icon: LucideIcon; title: string; description: string }> = {
  generic: {
    icon: AlertTriangle,
    title: 'Something went wrong',
    description: 'We could not load this data. Please try again.',
  },
  network: {
    icon: WifiOff,
    title: 'Network unavailable',
    description: 'Check your internet connection and try again. Qbitslabs POS is online-only.',
  },
  permission: {
    icon: Lock,
    title: 'Access denied',
    description: 'You do not have permission to view this section. Contact your administrator.',
  },
  notfound: {
    icon: CloudOff,
    title: 'Not found',
    description: 'The requested record or page does not exist.',
  },
};

export function ErrorState({
  kind = 'generic',
  title,
  description,
  onRetry,
  retrying,
  className,
}: {
  kind?: ErrorKind;
  title?: string;
  description?: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}) {
  const meta = KIND_META[kind];
  const Icon = meta.icon;
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed py-14 text-center',
        className,
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <Icon className="h-6 w-6" />
      </div>
      <p className="mt-3 text-sm font-medium">{title ?? meta.title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {description ?? meta.description}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry} loading={retrying}>
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </Button>
      )}
    </div>
  );
}

/** Classify an unknown thrown error into an ErrorKind for ErrorState. */
export function errorKindFromApi(err: unknown): ErrorKind {
  if (err instanceof ApiError) {
    if (err.status === 0) return 'network';
    if (err.status === 403) return 'permission';
    if (err.status === 404) return 'notfound';
    return 'generic';
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'network';
  return 'generic';
}
