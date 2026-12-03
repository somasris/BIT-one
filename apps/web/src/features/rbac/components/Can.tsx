import type { ReactNode } from 'react';
import type { PermissionKey, PermissionScopeType } from '@bitone/types';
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
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-slate-900">
      <div
        role="alert"
        className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-8 shadow-sm"
      >
        <span className="inline-block rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
          403 Forbidden
        </span>
        <h1 className="mt-3 text-xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mt-5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            Return Home
          </button>
        )}
      </div>
    </main>
  );
}
