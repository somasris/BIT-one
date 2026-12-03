import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { usePeopleDirectoryQuery } from '../hooks';

export interface PeopleDirectoryPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function PeopleDirectoryPage({ workspaceId, onNavigate }: PeopleDirectoryPageProps) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'active' | 'suspended' | 'left' | 'removed'>('active');
  const [sortBy, setSortBy] = useState<'displayName' | 'joinedAt'>('displayName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const directoryQuery = usePeopleDirectoryQuery(workspaceId, {
    q: q.trim() || undefined,
    status,
    sortBy,
    sortOrder,
    page,
    limit: 20,
  });

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">People Directory</h1>
          <p className="text-sm text-slate-600">
            Browse workspace members, roles, and group participation.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}`)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Workspace Overview
          </button>
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/members`)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Manage Members
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input
          type="search"
          aria-label="Search people"
          placeholder="Search by name, email, title, or department..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className="min-w-60 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        />

        <Can permission="workspace:manage_members" scopeType="workspace" scopeId={workspaceId}>
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as typeof status);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="left">Left</option>
            <option value="removed">Removed</option>
          </select>
        </Can>

        <select
          aria-label="Sort by"
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [nextSort, nextOrder] = e.target.value.split(':') as [
              'displayName' | 'joinedAt',
              'asc' | 'desc',
            ];
            setSortBy(nextSort);
            setSortOrder(nextOrder);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="displayName:asc">Name (A–Z)</option>
          <option value="displayName:desc">Name (Z–A)</option>
          <option value="joinedAt:desc">Newest Members</option>
          <option value="joinedAt:asc">Oldest Members</option>
        </select>
      </div>

      {directoryQuery.isLoading ? (
        <LoadingState label="Loading people directory..." />
      ) : directoryQuery.isError || !directoryQuery.data ? (
        <ErrorState
          title="Unable to load people directory"
          message={
            directoryQuery.isError
              ? getErrorMessage(directoryQuery.error)
              : 'Access denied or unavailable.'
          }
          onRetry={() => void directoryQuery.refetch()}
        />
      ) : directoryQuery.data.items.length === 0 ? (
        <EmptyState
          title="No people found"
          description="Try adjusting your search or filter criteria."
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {directoryQuery.data.items.map((person) => (
              <button
                key={person.membershipId}
                type="button"
                onClick={() =>
                  onNavigate(`/workspaces/${workspaceId}/people/${person.membershipId}`)
                }
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-400"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{person.displayName}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                      {person.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{person.email}</p>
                  {(person.jobTitle || person.department) && (
                    <p className="mt-1 text-xs text-slate-700">
                      {[person.jobTitle, person.department].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {person.roles.length > 0
                      ? person.roles.map((r) => r.roleName).join(', ')
                      : 'Member'}
                  </span>
                  <span>{person.groupCount} groups</span>
                </div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              Page {directoryQuery.data.meta.page} of{' '}
              {Math.max(1, directoryQuery.data.meta.totalPages)} · {directoryQuery.data.meta.total}{' '}
              total
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-300 px-3 py-1 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= directoryQuery.data.meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-300 px-3 py-1 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
