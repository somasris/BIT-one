import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type BadgeVariant = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  neutral:
    'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
  brand: 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] border-transparent',
  success:
    'bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]',
  warning:
    'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]',
  danger:
    'bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border-[var(--status-danger-border)]',
  info: 'bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]',
};

export interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}

export function Badge({ variant = 'neutral', className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap',
        BADGE_VARIANTS[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_VARIANT_MAP: Record<string, BadgeVariant> = {
  active: 'success',
  accepted: 'success',
  public: 'info',
  private: 'warning',
  pending: 'warning',
  inactive: 'neutral',
  archived: 'neutral',
  suspended: 'warning',
  left: 'neutral',
  removed: 'danger',
  revoked: 'danger',
  expired: 'danger',
  leader: 'brand',
  'in-charge': 'info',
};

export interface StatusBadgeProps {
  status: string;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const normalized = status.toLowerCase();
  const variant = STATUS_VARIANT_MAP[normalized] ?? 'neutral';
  const display = label ?? status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <Badge variant={variant} className={className}>
      {display}
    </Badge>
  );
}
