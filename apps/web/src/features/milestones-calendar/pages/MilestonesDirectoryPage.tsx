import { useState } from 'react';
import { MILESTONE_STATUSES } from '@bitone/shared';
import { Flag } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
  Select,
  StatusBadge,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useProjectsQuery } from '../../projects/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useWorkspaceMilestonesQuery } from '../hooks';

export interface MilestonesDirectoryPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function MilestonesDirectoryPage({
  workspaceId,
  onNavigate,
}: MilestonesDirectoryPageProps) {
  const [q, setQ] = useState('');
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState('');
  const [archived, setArchived] = useState<'active' | 'archived' | 'all'>('active');

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const projectsQuery = useProjectsQuery(workspaceId, { limit: 100 });
  const milestonesQuery = useWorkspaceMilestonesQuery(workspaceId, {
    q: q || undefined,
    projectId: projectId || undefined,
    status: (status || undefined) as (typeof MILESTONE_STATUSES)[number] | undefined,
    archived,
    limit: 50,
  });

  const workspaceName = wsQuery.data?.name ?? 'Workspace';
  const projects = projectsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Milestones"
        description="Track project milestones, target dates, and task-driven progress across the workspace."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Milestones' },
        ]}
      />

      <Card>
        <CardContent className="grid gap-3 py-3 md:grid-cols-4">
          <SearchInput value={q} onChange={setQ} placeholder="Search milestones..." />
          <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            {MILESTONE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </Select>
          <Select
            value={archived}
            onChange={(e) => setArchived(e.target.value as 'active' | 'archived' | 'all')}
          >
            <option value="active">Active Only</option>
            <option value="archived">Archived Only</option>
            <option value="all">All</option>
          </Select>
        </CardContent>
      </Card>

      {milestonesQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : milestonesQuery.isError ? (
        <ErrorState
          message={getErrorMessage(milestonesQuery.error, 'Failed to load milestones.')}
          onRetry={() => void milestonesQuery.refetch()}
        />
      ) : (milestonesQuery.data?.items ?? []).length === 0 ? (
        <EmptyState
          icon={<Flag className="h-8 w-8" />}
          title="No milestones found"
          description="Create milestones inside a project's timeline to track key deliverables."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {milestonesQuery.data!.items.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/milestones/${m.id}`)}
              className="text-left cursor-pointer"
            >
              <Card className="h-full hover:border-[var(--brand-primary)] transition-colors">
                <CardContent className="space-y-3 pt-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">{m.title}</p>
                      <p className="text-xs text-[var(--text-muted)]">{m.project.name}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={m.status} />
                      {m.isOverdue ? <Badge variant="danger">Overdue</Badge> : null}
                      {m.hasDateConflict ? <Badge variant="warning">Date Warning</Badge> : null}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                      <span>
                        Progress ({m.progress.completedTaskCount}/{m.progress.totalTaskCount} tasks)
                      </span>
                      <span>{m.progress.progressPercent}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
                      <div
                        className="h-full bg-[var(--brand-primary)]"
                        style={{ width: `${m.progress.progressPercent}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between text-xs text-[var(--text-muted)]">
                    <span>Start: {m.startDate ?? '—'}</span>
                    <span>Target: {m.targetDate ?? '—'}</span>
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
