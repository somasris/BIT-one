import type { ReactNode } from 'react';
import type { PermissionKey, PermissionScopeType } from '@bitone/types';
import { ShieldAlert } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { useHasAnyPermission, useHasPermission } from '../hooks';

export interface CanProps {
  permission?: PermissionKey | string;
  anyOf?: readonly (PermissionKey | string)[];
  scopeType?: PermissionScopeType;
  scopeId?: string | null;
  fallback?: ReactNode;
  children: ReactNode;
}

export function Can({
  permission,
  anyOf,
  scopeType = 'platform',
  scopeId,
  fallback = null,
  children,
}: CanProps) {
  const hasSingle = useHasPermission(permission ?? '', scopeType, scopeId);
  const hasAny = useHasAnyPermission(anyOf ?? [], scopeType, scopeId);

  const allowed = permission ? hasSingle : anyOf ? hasAny : false;
  return allowed ? <>{children}</> : <>{fallback}</>;
}

export function ForbiddenState({
  title = 'Access Forbidden',
  description = 'You do not have the required permissions to view or perform this action.',
  onBack,
}: {
  title?: string;
  description?: string;
  onBack?: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-[var(--text-primary)]">
      <div
        role="alert"
        className="w-full max-w-md rounded-xl border border-[var(--status-danger-border)] bg-[var(--bg-surface)] p-7 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <span className="inline-block rounded-md bg-[var(--status-danger-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--status-danger-fg)]">
            403 Forbidden
          </span>
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">{title}</h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{description}</p>
        {onBack && (
          <Button size="sm" onClick={onBack} className="mt-5">
            Return Home
          </Button>
        )}
      </div>
    </div>
  );
}
