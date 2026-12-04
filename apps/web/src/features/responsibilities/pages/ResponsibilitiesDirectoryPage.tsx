import { useState } from 'react';
import { Briefcase, Plus, Users } from 'lucide-react';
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

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const query = useResponsibilitiesQuery(workspaceId, {
    q: q.trim() || undefined,
    category: (category || undefined) as
      'functional' | 'operational' | 'coordination' | 'governance' | 'other' | undefined,
    scopeType: scopeType || undefined,
    status,
    unassignedOnly: unassignedOnly || undefined,
    page,
    limit: 20,
  });

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Responsibilities"
        description="Operational accountability and In-Charge ownership (distinct from Admin roles)."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Responsibilities' },
        ]}
        actions={
          <Can permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities/new`)}
            >
              Create Responsibility
            </Button>
          </Can>
        }
      />

      <FilterBar className="flex-col items-stretch gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            ariaLabel="Search responsibilities"
            value={q}
            onChange={(val) => {
              setQ(val);
              setPage(1);
            }}
            placeholder="Search responsibilities..."
          />
          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="w-auto min-w-[140px]"
          >
            <option value="">All categories</option>
            <option value="functional">Functional</option>
            <option value="operational">Operational</option>
            <option value="coordination">Coordination</option>
            <option value="governance">Governance</option>
            <option value="other">Other</option>
          </Select>
          <Select
            aria-label="Filter by scope"
            value={scopeType}
            onChange={(e) => {
              setScopeType(e.target.value as '' | 'workspace' | 'group');
              setPage(1);
            }}
            className="w-auto min-w-[130px]"
          >
            <option value="">All scopes</option>
            <option value="workspace">Workspace</option>
            <option value="group">Group</option>
          </Select>
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as 'active' | 'inactive' | 'archived');
              setPage(1);
            }}
            className="w-auto min-w-[120px]"
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </Select>
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={unassignedOnly}
            onChange={(e) => {
              setUnassignedOnly(e.target.checked);
              setPage(1);
            }}
            className="h-3.5 w-3.5 rounded border-[var(--border-strong)] accent-[var(--brand-primary)]"
          />
          <span>Show unassigned responsibilities only</span>
        </label>
      </FilterBar>

      {query.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : query.isError ? (
        <ErrorState
          title="Could not load responsibilities"
          message={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : query.data && query.data.items.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="No responsibilities found"
          description="Try adjusting filters or create a new responsibility."
          action={
            <Can permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities/new`)}
              >
                Create Responsibility
              </Button>
            </Can>
          }
        />
      ) : query.data && query.data.items.length > 0 ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {query.data.items.map((item) => (
              <Card
                key={item.id}
                className="flex flex-col justify-between transition-colors hover:border-[var(--border-strong)]"
              >
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(`/workspaces/${workspaceId}/responsibilities/${item.id}`)
                  }
                  className="flex-1 text-left focus:outline-none cursor-pointer"
                >
                  <CardContent className="pt-5 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="neutral">{item.category}</Badge>
                        <Badge variant={item.scopeType === 'group' ? 'brand' : 'neutral'}>
                          {item.scopeType === 'group' && item.scopeName
                            ? `Group: ${item.scopeName}`
                            : 'Workspace'}
                        </Badge>
                        {item.status !== 'active' ? <StatusBadge status={item.status} /> : null}
                      </div>
                    </div>
                    {item.description ? (
                      <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">
                        {item.description}
                      </p>
                    ) : (
                      <p className="text-xs italic text-[var(--text-muted)]">No description</p>
                    )}
                  </CardContent>
                </button>

                <CardFooter>
                  <div>
                    {item.inCharge ? (
                      <Badge variant="info">In-Charge: {item.inCharge.displayName}</Badge>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">
                        No In-Charge assigned
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    {item.activeAssigneeCount} active{' '}
                    {item.activeAssigneeCount === 1 ? 'assignee' : 'assignees'}
                  </span>
                </CardFooter>
              </Card>
            ))}
          </div>

          {query.data.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>
                Page {query.data.pagination.page} of {query.data.pagination.totalPages}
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
                  disabled={page >= query.data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
