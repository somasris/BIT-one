import { useState } from 'react';
import { FolderKanban, Globe, Lock, Plus, Users } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  EmptyState,
  ErrorState,
  FilterBar,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
  Select,
  StatusBadge,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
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

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const groupsQuery = useGroupsDirectoryQuery(workspaceId, {
    q: q.trim() || undefined,
    membership,
    visibility: visibility || undefined,
    status,
    page,
    limit: 20,
  });

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Groups"
        description="Discover public groups and manage teams you belong to."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Groups' },
        ]}
        actions={
          <Can permission="group:create" scopeType="workspace" scopeId={workspaceId}>
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/new`)}
            >
              Create Group
            </Button>
          </Can>
        }
      />

      <FilterBar>
        <div className="inline-flex rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] p-0.5">
          <button
            type="button"
            onClick={() => {
              setMembership('all');
              setPage(1);
            }}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              membership === 'all'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              membership === 'mine'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            My Groups
          </button>
        </div>

        <SearchInput
          ariaLabel="Search groups"
          placeholder="Search groups..."
          value={q}
          onChange={(val) => {
            setQ(val);
            setPage(1);
          }}
        />

        <Select
          aria-label="Visibility filter"
          value={visibility}
          onChange={(e) => {
            setVisibility(e.target.value as typeof visibility);
            setPage(1);
          }}
          className="w-auto min-w-[140px]"
        >
          <option value="">All Visibilities</option>
          <option value="public">Public</option>
          <option value="private">Private</option>
        </Select>

        <Select
          aria-label="Status filter"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as typeof status);
            setPage(1);
          }}
          className="w-auto min-w-[120px]"
        >
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </Select>
      </FilterBar>

      {groupsQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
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
          icon={<FolderKanban className="h-5 w-5" />}
          title="No groups found"
          description="No matching groups are visible to you in this workspace."
          action={
            <Can permission="group:create" scopeType="workspace" scopeId={workspaceId}>
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/new`)}
              >
                Create Group
              </Button>
            </Can>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groupsQuery.data.items.map((group) => (
              <Card
                key={group.id}
                className="flex flex-col justify-between transition-colors hover:border-[var(--border-strong)]"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/${group.id}`)}
                  className="flex-1 text-left focus:outline-none cursor-pointer"
                >
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {group.name}
                        </h2>
                        <p className="text-[11px] text-[var(--text-muted)]">/{group.slug}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Badge variant={group.visibility === 'public' ? 'info' : 'warning'}>
                          {group.visibility === 'public' ? (
                            <Globe className="h-3 w-3" />
                          ) : (
                            <Lock className="h-3 w-3" />
                          )}
                          {group.visibility}
                        </Badge>
                        {group.status === 'archived' ? <StatusBadge status="archived" /> : null}
                      </div>
                    </div>
                    {group.description ? (
                      <p className="mt-2.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                        {group.description}
                      </p>
                    ) : (
                      <p className="mt-2.5 text-xs italic text-[var(--text-muted)]">
                        No description
                      </p>
                    )}
                  </CardContent>
                </button>
                <CardFooter>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    {group.memberCount} members · {group.leaderCount} leaders
                  </span>
                  {group.myGroupRole ? <StatusBadge status={group.myGroupRole} /> : null}
                </CardFooter>
              </Card>
            ))}
          </div>

          {groupsQuery.data.meta.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>
                Page {groupsQuery.data.meta.page} of {Math.max(1, groupsQuery.data.meta.totalPages)}{' '}
                · {groupsQuery.data.meta.total} total
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= groupsQuery.data.meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
