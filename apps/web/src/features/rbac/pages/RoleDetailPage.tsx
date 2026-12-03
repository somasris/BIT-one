import { useEffect, useState } from 'react';
import type { PermissionEffect } from '@bitone/types';
import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { ApiClientError } from '../../../lib/api-client';
import { Can, ForbiddenState } from '../components/Can';
import {
  useEffectivePermissionsQuery,
  useHasPermission,
  usePermissionsQuery,
  useRoleDetailQuery,
  useSetRolePermissionsMutation,
} from '../hooks';

export interface RoleDetailPageProps {
  roleId: string;
  onNavigate: (path: string) => void;
}

export function RoleDetailPage({ roleId, onNavigate }: RoleDetailPageProps) {
  const effectiveQuery = useEffectivePermissionsQuery();
  const canReadRoles = useHasPermission('role:read');
  const canReadPermissions = useHasPermission('permission:read');
  const canAssignPermissions = useHasPermission('permission:assign');

  const roleQuery = useRoleDetailQuery(roleId, canReadRoles);
  const permissionsQuery = usePermissionsQuery(canReadPermissions);
  const setPermissionsMutation = useSetRolePermissionsMutation(roleId);

  const [selectedEffects, setSelectedEffects] = useState<Record<string, PermissionEffect>>({});
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (roleQuery.data) {
      const initial: Record<string, PermissionEffect> = {};
      for (const p of roleQuery.data.permissions) {
        initial[p.key] = p.effect;
      }
      setSelectedEffects(initial);
    }
  }, [roleQuery.data]);

  if (effectiveQuery.isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Checking permissions..." />
      </main>
    );
  }

  if (!canReadRoles) {
    return (
      <ForbiddenState
        title="Role Details Restricted"
        description="You need the role:read permission to inspect role details."
        onBack={() => onNavigate('/')}
      />
    );
  }

  if (roleQuery.isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Loading role details..." />
      </main>
    );
  }

  if (roleQuery.isError || !roleQuery.data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <ErrorState
          message={
            roleQuery.error instanceof ApiClientError
              ? roleQuery.error.message
              : 'Failed to load role'
          }
        />
      </main>
    );
  }

  const role = roleQuery.data;
  const isEditable = !role.isSystem && canAssignPermissions;

  const togglePermission = (key: string) => {
    if (!isEditable) return;
    setSelectedEffects((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = 'allow';
      }
      return next;
    });
  };

  const handleSavePermissions = async () => {
    setSaveMessage(null);
    setSaveError(null);
    try {
      const permissions = Object.entries(selectedEffects).map(([key, effect]) => ({
        key,
        effect,
      }));
      await setPermissionsMutation.mutateAsync({ permissions });
      setSaveMessage('Role permissions updated.');
    } catch (err) {
      setSaveError(
        err instanceof ApiClientError ? err.message : 'Failed to update role permissions',
      );
    }
  };

  const catalog = permissionsQuery.data ?? role.permissions;

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <button
            type="button"
            onClick={() => onNavigate('/roles')}
            className="text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            &larr; Back to Roles
          </button>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">{role.name}</h1>
              <p className="mt-1 text-xs text-slate-500">
                Key: <span className="font-mono">{role.key}</span> &bull; Scope: {role.scopeType}
              </p>
            </div>
            {role.isSystem && (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                Immutable System Role
              </span>
            )}
          </div>
          {role.description && <p className="mt-3 text-sm text-slate-600">{role.description}</p>}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">Assigned Permissions</h2>
            {isEditable && (
              <Can permission="permission:assign">
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  disabled={setPermissionsMutation.isPending}
                  className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {setPermissionsMutation.isPending ? 'Saving...' : 'Save Permissions'}
                </button>
              </Can>
            )}
          </div>

          {saveMessage && (
            <p className="mt-3 rounded-md bg-emerald-50 p-3 text-xs text-emerald-700">
              {saveMessage}
            </p>
          )}
          {saveError && (
            <p role="alert" className="mt-3 rounded-md bg-rose-50 p-3 text-xs text-rose-700">
              {saveError}
            </p>
          )}

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {catalog.map((perm) => {
              const assignedEffect = selectedEffects[perm.key];
              const isChecked = Boolean(assignedEffect);
              return (
                <label
                  key={perm.key}
                  className={`flex items-start gap-3 rounded-lg border p-3 text-xs ${
                    isChecked ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={!isEditable}
                    onChange={() => togglePermission(perm.key)}
                    className="mt-0.5"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-800">{perm.key}</span>
                      {assignedEffect === 'deny' && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          DENY
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-slate-500">{perm.description}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
