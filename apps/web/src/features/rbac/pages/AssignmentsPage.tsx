import { useState } from 'react';
import { LoadingState } from '../../../components/ui/FeedbackStates';
import { ApiClientError } from '../../../lib/api-client';
import { useAuthStore } from '../../../stores/auth.store';
import { Can, ForbiddenState } from '../components/Can';
import {
  useAssignUserRoleMutation,
  useEffectivePermissionsQuery,
  useHasPermission,
  useRevokeUserRoleMutation,
  useRolesQuery,
  useUserRolesQuery,
} from '../hooks';

export interface AssignmentsPageProps {
  onNavigate: (path: string) => void;
}

export function AssignmentsPage({ onNavigate }: AssignmentsPageProps) {
  const currentUser = useAuthStore((s) => s.user);
  const [targetUserId, setTargetUserId] = useState(() => currentUser?.id ?? '');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveQuery = useEffectivePermissionsQuery();
  const canAssign = useHasPermission('role:assign');
  const canReadRoles = useHasPermission('role:read');

  const rolesQuery = useRolesQuery(undefined, canReadRoles);
  const userRolesQuery = useUserRolesQuery(targetUserId, canReadRoles && Boolean(targetUserId));
  const assignMutation = useAssignUserRoleMutation(targetUserId);
  const revokeMutation = useRevokeUserRoleMutation(targetUserId);

  if (effectiveQuery.isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingState label="Checking permissions..." />
      </div>
    );
  }

  if (!canAssign) {
    return (
      <ForbiddenState
        title="Role Assignments Restricted"
        description="You need the role:assign permission to manage user role assignments."
        onBack={() => onNavigate('/')}
      />
    );
  }

  const handleAssign = async () => {
    if (!selectedRoleId || !targetUserId) return;
    setErrorMsg(null);
    const role = (rolesQuery.data ?? []).find((r) => r.id === selectedRoleId);
    try {
      await assignMutation.mutateAsync({
        roleId: selectedRoleId,
        scopeType: role?.scopeType ?? 'platform',
        scopeId: null,
        expiresAt: null,
      });
      setSelectedRoleId('');
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to assign role');
    }
  };

  return (
    <div className="space-y-6 text-[var(--text-primary)]">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs">
          <button
            type="button"
            onClick={() => onNavigate('/roles')}
            className="text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            &larr; Back to Roles
          </button>
          <h1 className="mt-1 text-2xl font-bold">User Role Assignments</h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect and manage role assignments for a global User ID.
          </p>

          <div className="mt-4">
            <label className="block text-xs font-medium text-slate-700" htmlFor="target-user-id">
              Target User UUID
            </label>
            <input
              id="target-user-id"
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              placeholder="Enter User UUID"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
        </div>

        <Can permission="role:assign">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold">Assign Role</h2>
            {errorMsg && (
              <p role="alert" className="mt-2 rounded bg-rose-50 p-2 text-xs text-rose-700">
                {errorMsg}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-3">
              <select
                aria-label="Select Role"
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select a role...</option>
                {(rolesQuery.data ?? []).map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name} ({role.scopeType})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAssign}
                disabled={!selectedRoleId || assignMutation.isPending}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {assignMutation.isPending ? 'Assigning...' : 'Assign Role'}
              </button>
            </div>
          </div>
        </Can>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">Active Assignments</h2>
          {userRolesQuery.isLoading ? (
            <LoadingState label="Loading assignments..." />
          ) : (userRolesQuery.data ?? []).length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No active role assignments found.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {(userRolesQuery.data ?? []).map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <span className="font-semibold">{a.roleName}</span>{' '}
                    <span className="font-mono text-slate-500">({a.roleKey})</span>
                    <span className="ml-2 rounded bg-indigo-50 px-2 py-0.5 text-indigo-700">
                      {a.scopeType}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => revokeMutation.mutate(a.id)}
                    disabled={revokeMutation.isPending}
                    className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-rose-700 hover:bg-rose-100"
                  >
                    Revoke
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
