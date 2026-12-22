import { useState } from 'react';
import { AlertTriangle, Flag, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useHasPermission } from '../../rbac/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useProjectTimelineQuery } from '../hooks';

export interface ProjectTimelinePageProps {
  workspaceId: string;
  projectId: string;
  onNavigate: (path: string) => void;
}

export function ProjectTimelinePage({
  workspaceId,
  projectId,
  onNavigate,
}: ProjectTimelinePageProps) {
  const [includeArchived, setIncludeArchived] = useState(false);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const timelineQuery = useProjectTimelineQuery(workspaceId, projectId, includeArchived);
  const canCreateMilestone = useHasPermission('milestone:create', 'project', projectId);

  if (timelineQuery.isLoading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (timelineQuery.isError || !timelineQuery.data) {
    return (
      <ErrorState
        message={getErrorMessage(timelineQuery.error, 'Project timeline not found.')}
        onRetry={() => void timelineQuery.refetch()}
      />
    );
  }

  const timeline = timelineQuery.data;
  const workspaceName = wsQuery.data?.name ?? 'Workspace';
  const canCreate =
    !timeline.project.isArchived &&
    timeline.project.myProjectRole !== 'viewer' &&
    (timeline.project.myProjectRole === 'lead' || canCreateMilestone);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${timeline.project.name} — Timeline`}
        description={`Project window: ${timeline.project.startDate ?? 'Unset'} → ${timeline.project.targetDate ?? 'Unset'}`}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Projects', onClick: () => onNavigate(`/workspaces/${workspaceId}/projects`) },
          {
            label: timeline.project.name,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}`),
          },
          { label: 'Timeline' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
              />
              Include archived
            </label>
            {canCreate ? (
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() =>
                  onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/milestones/new`)
                }
              >
                New Milestone
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Milestones" value={timeline.summary.totalMilestones} />
        <StatCard label="Completed" value={timeline.summary.completedMilestones} />
        <StatCard label="Overdue" value={timeline.summary.overdueMilestones} />
        <StatCard label="Overall Progress" value={`${timeline.summary.overallProgressPercent}%`} />
      </div>

      {timeline.milestones.length === 0 ? (
        <EmptyState
          icon={<Flag className="h-8 w-8" />}
          title="No milestones yet"
          description="Create a milestone to structure this project's timeline."
        />
      ) : (
        <div className="space-y-4">
          {timeline.milestones.map((m) => (
            <Card key={m.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/workspaces/${workspaceId}/milestones/${m.id}`)}
                    className="text-left text-base font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] cursor-pointer"
                  >
                    {m.title}
                  </button>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={m.status} />
                    {m.isArchived ? <Badge variant="neutral">Archived</Badge> : null}
                    {m.isOverdue ? <Badge variant="danger">Overdue</Badge> : null}
                    {m.hasDateConflict ? (
                      <Badge variant="warning">
                        <span className="inline-flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          {m.outOfBoundsTaskCount} date warning(s)
                        </span>
                      </Badge>
                    ) : null}
                  </div>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {m.startDate ?? 'No start'} → {m.targetDate ?? 'No target'} ·{' '}
                  {m.progress.completedTaskCount}/{m.progress.totalTaskCount} eligible tasks (
                  {m.progress.progressPercent}%)
                </p>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
                  <div
                    className="h-full bg-[var(--brand-primary)]"
                    style={{ width: `${m.progress.progressPercent}%` }}
                  />
                </div>
                {m.tasks.length > 0 ? (
                  <div className="mt-3 space-y-1.5">
                    {m.tasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onNavigate(`/workspaces/${workspaceId}/tasks/${t.id}`)}
                        className="flex w-full items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <span className="font-medium text-[var(--text-primary)]">{t.title}</span>
                        <div className="flex items-center gap-2">
                          {t.isOutOfMilestoneBounds ? (
                            <Badge variant="warning">Outside Milestone Dates</Badge>
                          ) : null}
                          <span className="text-[var(--text-muted)]">{t.dueDate ?? 'No due'}</span>
                          <StatusBadge status={t.status} />
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">No tasks linked yet.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {timeline.unassignedTasks.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Unassigned to Milestone</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {timeline.unassignedTasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onNavigate(`/workspaces/${workspaceId}/tasks/${t.id}`)}
                className="flex w-full items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <span className="font-medium text-[var(--text-primary)]">{t.title}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[var(--text-muted)]">{t.dueDate ?? 'No due'}</span>
                  <StatusBadge status={t.status} />
                </div>
              </button>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
