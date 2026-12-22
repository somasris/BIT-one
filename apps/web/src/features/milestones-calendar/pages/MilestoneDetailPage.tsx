import { AlertTriangle, Archive, CheckCircle2, Edit3, RotateCcw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useHasPermission } from '../../rbac/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useMilestoneDetailQuery, useMilestoneLifecycleMutation } from '../hooks';

export interface MilestoneDetailPageProps {
  workspaceId: string;
  milestoneId: string;
  onNavigate: (path: string) => void;
}

export function MilestoneDetailPage({
  workspaceId,
  milestoneId,
  onNavigate,
}: MilestoneDetailPageProps) {
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const milestoneQuery = useMilestoneDetailQuery(workspaceId, milestoneId);
  const lifecycle = useMilestoneLifecycleMutation(workspaceId, milestoneId);

  const milestone = milestoneQuery.data;
  const canUpdate = useHasPermission(
    'milestone:update',
    'project',
    milestone?.projectId ?? null,
  );
  const canDelete = useHasPermission(
    'milestone:delete',
    'project',
    milestone?.projectId ?? null,
  );

  if (milestoneQuery.isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (milestoneQuery.isError || !milestone) {
    return (
      <ErrorState
        message={getErrorMessage(milestoneQuery.error, 'Milestone not found.')}
        onRetry={() => void milestoneQuery.refetch()}
      />
    );
  }

  const workspaceName = wsQuery.data?.name ?? 'Workspace';
  const isLead = milestone.project.myProjectRole === 'lead';
  const isViewer = milestone.project.myProjectRole === 'viewer';
  const canEdit =
    !milestone.isArchived && !milestone.project.isArchived && !isViewer && (isLead || canUpdate);
  const canArchive = !milestone.project.isArchived && !isViewer && (isLead || canDelete);

  return (
    <div className="space-y-6">
      <PageHeader
        title={milestone.title}
        description={milestone.description || 'No description provided.'}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          {
            label: milestone.project.name,
            onClick: () =>
              onNavigate(`/workspaces/${workspaceId}/projects/${milestone.projectId}`),
          },
          {
            label: 'Timeline',
            onClick: () =>
              onNavigate(`/workspaces/${workspaceId}/projects/${milestone.projectId}/timeline`),
          },
          { label: milestone.title },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && milestone.status !== 'completed' ? (
              <Button
                size="sm"
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                loading={lifecycle.complete.isPending}
                onClick={() => void lifecycle.complete.mutateAsync()}
              >
                Complete
              </Button>
            ) : null}
            {canEdit && milestone.status === 'completed' ? (
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                loading={lifecycle.reopen.isPending}
                onClick={() => void lifecycle.reopen.mutateAsync()}
              >
                Reopen
              </Button>
            ) : null}
            {canEdit ? (
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                onClick={() =>
                  onNavigate(`/workspaces/${workspaceId}/milestones/${milestoneId}/edit`)
                }
              >
                Edit
              </Button>
            ) : null}
            {canArchive ? (
              milestone.isArchived ? (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={lifecycle.restore.isPending}
                  onClick={() => void lifecycle.restore.mutateAsync()}
                >
                  Restore
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="danger"
                  leftIcon={<Archive className="h-3.5 w-3.5" />}
                  loading={lifecycle.archive.isPending}
                  onClick={() => void lifecycle.archive.mutateAsync()}
                >
                  Archive
                </Button>
              )
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="space-y-4 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={milestone.status} />
            {milestone.isArchived ? <Badge variant="neutral">Archived</Badge> : null}
            {milestone.isOverdue ? <Badge variant="danger">Overdue</Badge> : null}
            {milestone.hasDateConflict ? (
              <Badge variant="warning">
                <span className="inline-flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  {milestone.outOfBoundsTaskCount} task(s) outside milestone dates
                </span>
              </Badge>
            ) : null}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs text-[var(--text-secondary)]">
              <span>
                Progress ({milestone.progress.completedTaskCount}/
                {milestone.progress.totalTaskCount} eligible tasks)
              </span>
              <span className="font-semibold">{milestone.progress.progressPercent}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
              <div
                className="h-full bg-[var(--brand-primary)]"
                style={{ width: `${milestone.progress.progressPercent}%` }}
              />
            </div>
          </div>

          <div className="grid gap-3 text-xs text-[var(--text-secondary)] sm:grid-cols-3">
            <div>
              <strong>Start Date:</strong> {milestone.startDate ?? 'Unset'}
            </div>
            <div>
              <strong>Target Date:</strong> {milestone.targetDate ?? 'Unset'}
            </div>
            <div>
              <strong>Owner:</strong> {milestone.owner?.displayName ?? 'Unassigned'}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Linked Tasks ({milestone.tasks.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {milestone.tasks.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No tasks are linked to this milestone yet. Link tasks when creating or editing a task.
            </p>
          ) : (
            milestone.tasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onNavigate(`/workspaces/${workspaceId}/tasks/${t.id}`)}
                className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <span className="font-medium text-[var(--text-primary)]">{t.title}</span>
                <div className="flex items-center gap-2">
                  {t.isOutOfMilestoneBounds ? (
                    <Badge variant="warning">Date Warning</Badge>
                  ) : null}
                  <span className="text-[var(--text-muted)]">{t.dueDate ?? 'No due'}</span>
                  <StatusBadge status={t.status} />
                </div>
              </button>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
