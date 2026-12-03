import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { useResponsibilitiesQuery } from '../hooks';

export interface ResponsibilitiesDirectoryPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function ResponsibilitiesDirectoryPage({
  workspaceId,
  onNavigate,
}: ResponsibilitiesDirectoryPageProps) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<string>('');
  const [scopeType, setScopeType] = useState<'' | 'workspace' | 'group'>('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'archived'>('active');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const query = useResponsibilitiesQuery(workspaceId, {
    q: q.trim() || undefined,
    category: (category || undefined) as
      | 'functional'
      | 'operational'
      | 'coordination'
      | 'governance'
      | 'other'
      | undefined,
    scopeType: scopeType || undefined,
    status,
    unassignedOnly: unassignedOnly || undefined,
    page,
    limit: 20,
  });

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Responsibilities</h1>
          <p className="text-sm text-slate-600">
            Operational accountability and In-Charge ownership (distinct from Admin roles).
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}`)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Back to Workspace
          </button>
          <Can permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
            <button
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities/new`)}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Create Responsibility
            </button>
          </Can>
        </div>
      </div>

      <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-5">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search responsibilities..."
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm sm:col-span-2"
        />
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
        >
          <option value="">All categories</option>
          <option value="functional">Functional</option>
          <option value="operational">Operational</option>
          <option value="coordination">Coordination</option>
          <option value="governance">Governance</option>
          <option value="other">Other</option>
        </select>
        <select
          value={scopeType}
          onChange={(e) => {
            setScopeType(e.target.value as '' | 'workspace' | 'group');
            setPage(1);
          }}
          className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
        >
          <option value="">All scopes</option>
          <option value="workspace">Workspace</option>
          <option value="group">Group</option>
        </select>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as 'active' | 'inactive' | 'archived');
            setPage(1);
          }}
          className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="archived">Archived</option>
        </select>
        <label className="flex items-center gap-2 text-xs text-slate-700 sm:col-span-5">
          <input
            type="checkbox"
            checked={unassignedOnly}
            onChange={(e) => {
              setUnassignedOnly(e.target.checked);
              setPage(1);
            }}
          />
          Show unassigned responsibilities only
        </label>
      </section>

      {query.isLoading && <LoadingState label="Loading responsibilities..." />}

      {query.isError && (
        <ErrorState
          title="Could not load responsibilities"
          message={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      )}

      {query.data && query.data.items.length === 0 && (
        <EmptyState
          title="No responsibilities found"
          description="Try adjusting filters or create a new responsibility."
        />
      )}

      {query.data && query.data.items.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {query.data.items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities/${item.id}`)}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-300"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">{item.name}</h2>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {item.category}
                    </span>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                      {item.scopeType === 'group' && item.scopeName
                        ? `Group: ${item.scopeName}`
                        : 'Workspace'}
                    </span>
                  </div>
                </div>
                {item.description && (
                  <p className="line-clamp-2 text-xs text-slate-600">{item.description}</p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                <div>
                  {item.inCharge ? (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-900">
                      In-Charge: {item.inCharge.displayName}
                    </span>
                  ) : (
                    <span className="text-slate-500">No In-Charge assigned</span>
                  )}
                </div>
                <span className="text-slate-500">
                  {item.activeAssigneeCount} active{' '}
                  {item.activeAssigneeCount === 1 ? 'assignee' : 'assignees'}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {query.data && query.data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {query.data.pagination.page} of {query.data.pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-slate-300 px-2 py-1 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= query.data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-slate-300 px-2 py-1 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
