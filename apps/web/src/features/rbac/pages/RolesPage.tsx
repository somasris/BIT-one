import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { createRoleSchema, type CreateRoleInput } from '@bitone/shared';
import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { ApiClientError } from '../../../lib/api-client';
import { Can, ForbiddenState } from '../components/Can';
import {
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useEffectivePermissionsQuery,
  useHasPermission,
  useRolesQuery,
} from '../hooks';

export interface RolesPageProps {
  onNavigate: (path: string) => void;
}

export function RolesPage({ onNavigate }: RolesPageProps) {
  const effectiveQuery = useEffectivePermissionsQuery();
  const canReadRoles = useHasPermission('role:read');
  const rolesQuery = useRolesQuery(undefined, canReadRoles);
  const createMutation = useCreateRoleMutation();
  const deleteMutation = useDeleteRoleMutation();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm({
    resolver: zodResolver(createRoleSchema),
    defaultValues: {
      key: '',
      name: '',
      description: '',
      scopeType: 'platform' as const,
      scopeId: null,
      permissionKeys: [],
    },
  });

  if (effectiveQuery.isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingState label="Checking permissions..." />
      </div>
    );
  }

  if (!canReadRoles) {
    return (
      <ForbiddenState
        title="Roles Access Restricted"
        description="You need the role:read permission to view roles."
        onBack={() => onNavigate('/')}
      />
    );
  }

  const onCreateSubmit = async (values: CreateRoleInput) => {
    setServerError(null);
    try {
      const created = await createMutation.mutateAsync(values);
      form.reset();
      setShowCreateForm(false);
      onNavigate(`/roles/${created.id}`);
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Failed to create role');
    }
  };

  return (
    <div className="space-y-6 text-[var(--text-primary)]">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              &larr; Back to Home
            </button>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">Roles &amp; Permissions</h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage system and custom authorization roles across scopes.
            </p>
          </div>
          <div className="flex gap-2">
            <Can permission="role:assign">
              <button
                type="button"
                onClick={() => onNavigate('/access/assignments')}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                User Assignments
              </button>
            </Can>
            <Can permission="role:create">
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                {showCreateForm ? 'Cancel' : 'Create Custom Role'}
              </button>
            </Can>
          </div>
        </div>

        {showCreateForm && (
          <Can permission="role:create">
            <form
              onSubmit={form.handleSubmit((data) => onCreateSubmit(data as CreateRoleInput))}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold">New Custom Role</h2>
              {serverError && (
                <p role="alert" className="rounded-md bg-rose-50 p-3 text-xs text-rose-700">
                  {serverError}
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700" htmlFor="role-key">
                    Role Key
                  </label>
                  <input
                    id="role-key"
                    {...form.register('key')}
                    placeholder="e.g. project_auditor"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                  {form.formState.errors.key && (
                    <p className="mt-1 text-xs text-rose-600">
                      {form.formState.errors.key.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700" htmlFor="role-name">
                    Role Name
                  </label>
                  <input
                    id="role-name"
                    {...form.register('name')}
                    placeholder="e.g. Project Auditor"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                  {form.formState.errors.name && (
                    <p className="mt-1 text-xs text-rose-600">
                      {form.formState.errors.name.message}
                    </p>
                  )}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700" htmlFor="role-scope">
                    Scope Type
                  </label>
                  <select
                    id="role-scope"
                    {...form.register('scopeType')}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="platform">platform</option>
                    <option value="workspace">workspace</option>
                    <option value="group">group</option>
                    <option value="project">project</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700" htmlFor="role-desc">
                    Description
                  </label>
                  <input
                    id="role-desc"
                    {...form.register('description')}
                    placeholder="Optional role description"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {createMutation.isPending ? 'Creating...' : 'Create Role'}
              </button>
            </form>
          </Can>
        )}

        {rolesQuery.isLoading ? (
          <LoadingState label="Loading roles..." />
        ) : rolesQuery.isError ? (
          <ErrorState
            message={
              rolesQuery.error instanceof ApiClientError
                ? rolesQuery.error.message
                : 'Failed to load roles'
            }
          />
        ) : (
          <div className="grid gap-3">
            {(rolesQuery.data ?? []).map((role) => (
              <div
                key={role.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold">{role.name}</h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                      {role.key}
                    </span>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                      {role.scopeType}
                    </span>
                    {role.isSystem && (
                      <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                        System
                      </span>
                    )}
                  </div>
                  {role.description && (
                    <p className="mt-1 text-xs text-slate-600">{role.description}</p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    {role.permissionCount ?? 0} permission(s)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/roles/${role.id}`)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    View Details
                  </button>
                  {!role.isSystem && (
                    <Can permission="role:delete">
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(role.id)}
                        className="rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                      >
                        Delete
                      </button>
                    </Can>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
