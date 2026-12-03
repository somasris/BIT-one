import { useMemo, useState } from 'react';
import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { ApiClientError } from '../../../lib/api-client';
import { ForbiddenState } from '../components/Can';
import {
  useEffectivePermissionsQuery,
  useHasPermission,
  usePermissionsQuery,
} from '../hooks';

export interface PermissionsPageProps {
  onNavigate: (path: string) => void;
}

export function PermissionsPage({ onNavigate }: PermissionsPageProps) {
  const effectiveQuery = useEffectivePermissionsQuery();
  const canReadPermissions = useHasPermission('permission:read');
  const permissionsQuery = usePermissionsQuery(canReadPermissions);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const permissions = useMemo(() => permissionsQuery.data ?? [], [permissionsQuery.data]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of permissions) set.add(p.resource);
    return Array.from(set).sort();
  }, [permissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return permissions.filter((p) => {
      if (selectedCategory !== 'all' && p.resource !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.key.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.resource.toLowerCase().includes(q)
      );
    });
  }, [permissions, search, selectedCategory]);

  if (effectiveQuery.isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Checking permissions..." />
      </main>
    );
  }

  if (!canReadPermissions) {
    return (
      <ForbiddenState
        title="Permission Registry Restricted"
        description="You need the permission:read permission to view the permission registry."
        onBack={() => onNavigate('/')}
      />
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              &larr; Back to Home
            </button>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">Permission Registry</h1>
            <p className="mt-1 text-sm text-slate-600">
              Canonical platform and workspace-ready permissions ({permissions.length} total).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/roles')}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Manage Roles
          </button>
        </div>

        <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <input
            type="search"
            aria-label="Search permissions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by key or description..."
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            aria-label="Filter by category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="all">All categories ({categories.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {permissionsQuery.isLoading ? (
          <LoadingState label="Loading permission registry..." />
        ) : permissionsQuery.isError ? (
          <ErrorState
            message={
              permissionsQuery.error instanceof ApiClientError
                ? permissionsQuery.error.message
                : 'Failed to load permissions'
            }
          />
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            No permissions match your current filter.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {filtered.map((perm) => (
              <div
                key={perm.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    {perm.key}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {perm.resource}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{perm.description}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {perm.scopeTypes.map((scope) => (
                    <span
                      key={scope}
                      className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700"
                    >
                      {scope}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
