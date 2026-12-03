import { useEffect, useMemo, useState } from 'react';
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
  useUpdateRoleMutation,
} from '../hooks';

export interface RoleDetailPageProps {
  roleId: string;
  onNavigate: (path: string) => void;
}

export function RoleDetailPage({ roleId, onNavigate }: RoleDetailPageProps) {
  const effectiveQuery = useEffectivePermissionsQuery();
  const canReadRoles = useHasPermission('role:read');
  const canUpdateRole = useHasPermission('role:update');
  const canReadPermissions = useHasPermission('permission:read');
  const canAssignPermissions = useHasPermission('permission:assign');

  const roleQuery = useRoleDetailQuery(roleId, canReadRoles);
  const permissionsQuery = usePermissionsQuery(canReadPermissions);
  const setPermissionsMutation = useSetRolePermissionsMutation(roleId);
  const updateRoleMutation = useUpdateRoleMutation(roleId);

  const [selectedEffects, setSelectedEffects] = useState<Record<string, PermissionEffect>>({});
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [isEditingRole, setIsEditingRole] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (roleQuery.data) {
      const initial: Record<string, PermissionEffect> = {};
      for (const p of roleQuery.data.permissions) {
        initial[p.key] = p.effect;
      }
      setSelectedEffects(initial);
      setEditName(roleQuery.data.name);
      setEditDescription(roleQuery.data.description ?? '');
    }
  }, [roleQuery.data]);

  const catalog = useMemo(
    (): Array<{
      id: string;
      key: string;
      resource: string;
      action: string;
      description: string;
    }> => permissionsQuery.data ?? roleQuery.data?.permissions ?? [],
    [permissionsQuery.data, roleQuery.data?.permissions],
  );

  const groupedCatalog = useMemo(() => {
    const groups = new Map<string, typeof catalog>();
    for (const perm of catalog) {
      const list = groups.get(perm.resource) ?? [];
      list.push(perm);
      groups.set(perm.resource, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [catalog]);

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
  const canEditMetadata = !role.isSystem && canUpdateRole;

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

  const setPermissionEffect = (key: string, effect: PermissionEffect) => {
    if (!isEditable) return;
    setSelectedEffects((prev) => ({ ...prev, [key]: effect }));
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

  const handleSaveRoleMetadata = async () => {
    setEditError(null);
    if (editName.trim().length < 2) {
      setEditError('Role name must be at least 2 characters');
      return;
    }
    try {
      await updateRoleMutation.mutateAsync({
        name: editName.trim(),
        description: editDescription.trim() || null,
      });
      setIsEditingRole(false);
    } catch (err) {
      setEditError(err instanceof ApiClientError ? err.message : 'Failed to update role');
    }
  };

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
            <div className="flex items-center gap-2">
              {role.isSystem ? (
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                  Immutable System Role
                </span>
              ) : (
                canEditMetadata && (
                  <button
                    type="button"
                    onClick={() => setIsEditingRole((v) => !v)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {isEditingRole ? 'Cancel Edit' : 'Edit Role'}
                  </button>
                )
              )}
            </div>
          </div>
          {role.description && <p className="mt-3 text-sm text-slate-600">{role.description}</p>}

          {isEditingRole && canEditMetadata && (
            <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
              {editError && (
                <p role="alert" className="rounded bg-rose-50 p-2 text-xs text-rose-700">
                  {editError}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    className="block text-xs font-medium text-slate-700"
                    htmlFor="edit-role-name"
                  >
                    Role Name
                  </label>
                  <input
                    id="edit-role-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-medium text-slate-700"
                    htmlFor="edit-role-desc"
                  >
                    Description
                  </label>
                  <input
                    id="edit-role-desc"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleSaveRoleMetadata}
                disabled={updateRoleMutation.isPending}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {updateRoleMutation.isPending ? 'Saving...' : 'Save Role Details'}
              </button>
            </div>
          )}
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

          <div className="mt-5 space-y-6">
            {groupedCatalog.map(([category, perms]) => (
              <section key={category}>
                <h3 className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  {category} ({perms.length})
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {perms.map((perm) => {
                    const assignedEffect = selectedEffects[perm.key];
                    const isChecked = Boolean(assignedEffect);
                    return (
                      <div
                        key={perm.key}
                        className={`flex items-start gap-3 rounded-lg border p-3 text-xs ${
                          isChecked ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Toggle ${perm.key}`}
                          checked={isChecked}
                          disabled={!isEditable}
                          onChange={() => togglePermission(perm.key)}
                          className="mt-0.5"
                        />
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-slate-800">
                              {perm.key}
                            </span>
                            {isChecked && isEditable ? (
                              <select
                                aria-label={`Effect for ${perm.key}`}
                                value={assignedEffect}
                                onChange={(e) =>
                                  setPermissionEffect(perm.key, e.target.value as PermissionEffect)
                                }
                                className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px]"
                              >
                                <option value="allow">allow</option>
                                <option value="deny">deny</option>
                              </select>
                            ) : (
                              assignedEffect === 'deny' && (
                                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                  DENY
                                </span>
                              )
                            )}
                          </div>
                          <p className="mt-0.5 text-slate-500">{perm.description}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
