import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface StatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon?: ReactNode;
  accent?: 'brand' | 'success' | 'warning' | 'info' | 'neutral';
  onClick?: () => void;
}

const ACCENT_ICON_BG: Record<NonNullable<StatCardProps['accent']>, string> = {
  brand: 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)]',
  success: 'bg-[var(--status-success-bg)] text-[var(--status-success-fg)]',
  warning: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]',
  info: 'bg-[var(--status-info-bg)] text-[var(--status-info-fg)]',
  neutral: 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]',
};

export function StatCard({
  label,
  value,
  helper,
  icon,
  accent = 'neutral',
  onClick,
}: StatCardProps) {
  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[var(--text-secondary)] truncate">{label}</p>
        <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
          {value}
        </p>
        {helper ? (
          <p className="mt-1 text-xs text-[var(--text-muted)] truncate">{helper}</p>
        ) : null}
      </div>
      {icon ? (
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
            ACCENT_ICON_BG[accent],
          )}
        >
          {icon}
        </div>
      ) : null}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left shadow-xs transition-colors',
          'hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]/40 cursor-pointer',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]',
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
      {content}
    </div>
  );
}
