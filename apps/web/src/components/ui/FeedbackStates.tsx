import type { ReactNode } from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 text-sm text-[var(--text-secondary)] shadow-xs"
    >
      <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-primary)] shrink-0" />
      <span>{label}</span>
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading content" className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-4 rounded-lg bg-[var(--bg-surface-muted)]/70 p-3 animate-pulse"
        >
          <div className="flex items-center gap-3 flex-1">
            <div className="h-8 w-8 rounded-full bg-[var(--border-subtle)]" />
            <div className="space-y-1.5 flex-1 max-w-xs">
              <div className="h-3.5 w-3/4 rounded bg-[var(--border-subtle)]" />
              <div className="h-3 w-1/2 rounded bg-[var(--border-subtle)]" />
            </div>
          </div>
          <div className="h-5 w-16 rounded-md bg-[var(--border-subtle)]" />
        </div>
      ))}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--bg-surface)] p-5 shadow-xs"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]">
          <AlertCircle className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{message}</p>
          {onRetry ? (
            <Button variant="outline" size="sm" onClick={onRetry} className="mt-3">
              Try again
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-10 text-center shadow-xs">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-muted)]">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">{title}</h2>
      <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
