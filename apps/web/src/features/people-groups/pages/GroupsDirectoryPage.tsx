import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { useGroupsDirectoryQuery } from '../hooks';

export interface GroupsDirectoryPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function GroupsDirectoryPage({ workspaceId, onNavigate }: GroupsDirectoryPageProps) {
  const [q, setQ] = useState('');
  const [membership, setMembership] = useState<'all' | 'mine'>('all');
  const [visibility, setVisibility] = useState<'' | 'public' | 'private'>('');
  const [status, setStatus] = useState<'active' | 'archived'>('active');
  const [page, setPage] = useState(1);

  const groupsQuery = useGroupsDirectoryQuery(workspaceId, {
    q: q.trim() || undefined,
    membership,
    visibility: visibility || undefined,
    status,
    page,
    limit: 20,
  });

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Groups</h1>
          <p className="text-sm text-slate-600">
            Discover public groups and manage teams you belong to.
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
          <Can permission="group:create" scopeType="workspace" scopeId={workspaceId}>
            <button
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/new`)}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Create Group
            </button>
          </Can>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex rounded-md border border-slate-300">
          <button
            type="button"
            onClick={() => {
              setMembership('all');
              setPage(1);
            }}
            className={`px-3 py-1.5 text-sm font-medium ${
              membership === 'all' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'
            }`}
          >
            All Groups
          </button>
          <button
            type="button"
            onClick={() => {
              setMembership('mine');
              setPage(1);
            }}
            className={`px-3 py-1.5 text-sm font-medium ${
              membership === 'mine' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'
            }`}
          >
            My Groups
          </button>
        </div>

        <input
          type="search"
          aria-label="Search groups"
          placeholder="Search groups..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className="min-w-48 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        />

        <select
          aria-label="Visibility filter"
          value={visibility}
          onChange={(e) => {
            setVisibility(e.target.value as typeof visibility);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="">All Visibilities</option>
          <option value="public">Public</option>
          <option value="private">Private</option>
        </select>

        <select
          aria-label="Status filter"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as typeof status);
            setPage(1);
          }}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {groupsQuery.isLoading ? (
        <LoadingState label="Loading groups..." />
      ) : groupsQuery.isError || !groupsQuery.data ? (
        <ErrorState
          title="Unable to load groups"
          message={
            groupsQuery.isError
              ? getErrorMessage(groupsQuery.error)
              : 'Access denied or unavailable.'
          }
          onRetry={() => void groupsQuery.refetch()}
        />
      ) : groupsQuery.data.items.length === 0 ? (
        <EmptyState
          title="No groups found"
          description="No matching groups are visible to you in this workspace."
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {groupsQuery.data.items.map((group) => (
              <button
                key={group.id}
                type="button"
                onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/${group.id}`)}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-400"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{group.name}</span>
                    <div className="flex gap-1">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                        {group.visibility}
                      </span>
                      {group.status === 'archived' && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                          archived
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">/{group.slug}</p>
                  {group.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{group.description}</p>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {group.memberCount} members · {group.leaderCount} leaders
                  </span>
                  {group.myGroupRole && (
                    <span className="font-medium text-slate-800">Role: {group.myGroupRole}</span>
                  )}
                </div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              Page {groupsQuery.data.meta.page} of {Math.max(1, groupsQuery.data.meta.totalPages)} ·{' '}
              {groupsQuery.data.meta.total} total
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
                disabled={page >= groupsQuery.data.meta.totalPages}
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
