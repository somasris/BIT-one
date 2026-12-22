import { useState } from 'react';
import { Archive, Edit3, MessageSquare, Plus, RotateCcw, Trash2, UserPlus, X } from 'lucide-react';
import { TASK_STATUSES } from '@bitone/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  Select,
  Textarea,
  UserAvatar,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useAvailabilityConflictsQuery } from '../../availability/hooks';
import { useProjectMembersQuery } from '../../projects/hooks';
import { useHasPermission } from '../../rbac/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import {
  useArchiveTaskMutation,
  useAssignTaskMemberMutation,
  useCreateTaskCommentMutation,
  useDeleteTaskCommentMutation,
  useRestoreTaskMutation,
  useTaskCommentsQuery,
  useTaskDetailQuery,
  useTransitionTaskStatusMutation,
  useUnassignTaskMemberMutation,
} from '../hooks';
import {
  TASK_PRIORITY_LABEL,
  TASK_PRIORITY_VARIANT,
  TASK_STATUS_LABEL,
  TASK_STATUS_VARIANT,
} from '../task-ui';

export interface TaskDetailsPageProps {
  workspaceId: string;
  taskId: string;
  onNavigate: (path: string) => void;
}

export function TaskDetailsPage({ workspaceId, taskId, onNavigate }: TaskDetailsPageProps) {
  const [assigneeToAdd, setAssigneeToAdd] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const taskQuery = useTaskDetailQuery(workspaceId, taskId);
  const task = taskQuery.data?.task;
  const projectId = task?.projectId ?? '';

  const membersQuery = useProjectMembersQuery(workspaceId, projectId, {
    status: 'active',
    limit: 100,
  });
  const commentsQuery = useTaskCommentsQuery(workspaceId, taskId);

  const statusMutation = useTransitionTaskStatusMutation(workspaceId, taskId);
  const archiveMutation = useArchiveTaskMutation(workspaceId, taskId);
  const restoreMutation = useRestoreTaskMutation(workspaceId, taskId);
  const assignMutation = useAssignTaskMemberMutation(workspaceId, taskId);
  const unassignMutation = useUnassignTaskMemberMutation(workspaceId, taskId);
  const commentMutation = useCreateTaskCommentMutation(workspaceId, taskId);
  const deleteCommentMutation = useDeleteTaskCommentMutation(workspaceId, taskId);

  const canTaskUpdate = useHasPermission('task:update', 'project', projectId);
  const canTaskDelete = useHasPermission('task:delete', 'project', projectId);
  const canTaskAssign = useHasPermission('task:assign', 'project', projectId);
  const canTaskCreate = useHasPermission('task:create', 'project', projectId);

  const conflictFrom = task?.startDate ?? task?.dueDate ?? '';
  const conflictTo = task?.dueDate ?? task?.startDate ?? '';
  const conflictsQuery = useAvailabilityConflictsQuery(
    workspaceId,
    {
      membershipIds: (task?.assignees ?? []).map((a) => a.membershipId),
      from: conflictFrom,
      to: conflictTo,
    },
    Boolean(task && conflictFrom && conflictTo && task.assignees.length > 0),
  );

  if (taskQuery.isLoading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (taskQuery.isError || !task) {
    return (
      <ErrorState
        message={getErrorMessage(taskQuery.error, 'Task not found.')}
        onRetry={() => void taskQuery.refetch()}
      />
    );
  }

  const isViewer = task.project.myProjectRole === 'viewer';
  const isLead = task.project.myProjectRole === 'lead';
  const isMember = task.project.myProjectRole === 'member';
  const isReadOnly = task.isArchived || task.project.isArchived;

  const canEdit = !isReadOnly && !isViewer && (isLead || canTaskUpdate);
  const canAssign = !isReadOnly && !isViewer && (isLead || canTaskAssign);
  const canArchiveRestore = !task.project.isArchived && !isViewer && (isLead || canTaskDelete);
  const canCreateSubtask =
    !isReadOnly && !isViewer && !task.parentTaskId && (isLead || canTaskCreate);
  const canComment = !isReadOnly && !isViewer && (isLead || isMember || canTaskUpdate);

  const activeAssigneeIds = new Set(task.assignees.map((a) => a.membershipId));
  const assignableMembers = (membersQuery.data?.items ?? []).filter(
    (m) => !activeAssigneeIds.has(m.membershipId),
  );

  const handleAssign = async () => {
    if (!assigneeToAdd) return;
    await assignMutation.mutateAsync({ membershipId: assigneeToAdd });
    setAssigneeToAdd('');
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    await commentMutation.mutateAsync({ body: commentBody.trim() });
    setCommentBody('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          {
            label: wsQuery.data?.name ?? 'Workspace',
            onClick: () => onNavigate(`/workspaces/${workspaceId}`),
          },
          {
            label: task.project.name,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/projects/${task.projectId}`),
          },
          {
            label: 'Tasks',
            onClick: () =>
              onNavigate(`/workspaces/${workspaceId}/projects/${task.projectId}/tasks`),
          },
          { label: task.title },
        ]}
        title={task.title}
        description={task.parentTask ? `Subtask of ${task.parentTask.title}` : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canEdit ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onNavigate(`/workspaces/${workspaceId}/tasks/${task.id}/edit`)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </Button>
            ) : null}
            {canArchiveRestore ? (
              task.isArchived ? (
                <Button
                  size="sm"
                  variant="outline"
                  loading={restoreMutation.isPending}
                  onClick={() => void restoreMutation.mutateAsync()}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setConfirmArchive(true)}>
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </Button>
              )
            ) : null}
          </div>
        }
      />

      {isReadOnly ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
          {task.project.isArchived
            ? 'Parent project is archived. This task is read-only.'
            : 'This task is archived and read-only until restored.'}
        </div>
      ) : null}

      {conflictsQuery.data?.hasConflicts ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
          <strong>Availability Warning:</strong>{' '}
          {conflictsQuery.data.conflicts
            .slice(0, 3)
            .map((c) => `${c.displayName} (${c.status} on ${c.date})`)
            .join(', ')}
          {conflictsQuery.data.conflicts.length > 3
            ? ` and ${conflictsQuery.data.conflicts.length - 3} more`
            : ''}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Details</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant={TASK_PRIORITY_VARIANT[task.priority] ?? 'neutral'}>
                    {TASK_PRIORITY_LABEL[task.priority] ?? task.priority}
                  </Badge>
                  <Badge variant={TASK_STATUS_VARIANT[task.status] ?? 'neutral'}>
                    {TASK_STATUS_LABEL[task.status] ?? task.status}
                  </Badge>
                  {task.isOverdue ? <Badge variant="danger">Overdue</Badge> : null}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-wrap text-sm text-[var(--text-secondary)]">
                {task.description || 'No description provided.'}
              </p>

              <div className="grid gap-3 sm:grid-cols-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-3 text-xs">
                <div>
                  <span className="text-[var(--text-muted)]">Start Date</span>
                  <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                    {task.startDate ?? '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Due Date</span>
                  <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                    {task.dueDate ?? '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Completed At</span>
                  <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                    {task.completedAt ? task.completedAt.slice(0, 10) : '—'}
                  </p>
                </div>
              </div>

              {canEdit ? (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Change Status:
                  </span>
                  <Select
                    aria-label="Task status"
                    value={task.status}
                    disabled={statusMutation.isPending}
                    onChange={(e) =>
                      void statusMutation.mutateAsync({
                        status: e.target.value as (typeof TASK_STATUSES)[number],
                      })
                    }
                    className="w-44"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {TASK_STATUS_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {!task.parentTaskId ? (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>
                    Subtasks ({task.completedSubtaskCount}/{task.subtaskCount})
                  </CardTitle>
                  {canCreateSubtask ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onNavigate(
                          `/workspaces/${workspaceId}/projects/${task.projectId}/tasks/new?parentTaskId=${task.id}`,
                        )
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Subtask
                    </Button>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent>
                {task.subtasks.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No subtasks yet.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {task.subtasks.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => onNavigate(`/workspaces/${workspaceId}/tasks/${sub.id}`)}
                        className="flex w-full items-center justify-between gap-2 py-2.5 text-left hover:bg-[var(--bg-hover)] px-2 rounded cursor-pointer"
                      >
                        <span className="text-xs font-medium text-[var(--text-primary)]">
                          {sub.title}
                        </span>
                        <Badge variant={TASK_STATUS_VARIANT[sub.status] ?? 'neutral'}>
                          {TASK_STATUS_LABEL[sub.status] ?? sub.status}
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[var(--text-muted)]" />
                Comments ({commentsQuery.data?.items.length ?? task.commentCount})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {commentsQuery.isLoading ? (
                <p className="text-xs text-[var(--text-muted)]">Loading comments...</p>
              ) : (commentsQuery.data?.items ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No comments yet.</p>
              ) : (
                <div className="space-y-3">
                  {(commentsQuery.data?.items ?? []).map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-[var(--border-subtle)] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {c.authorDisplayName}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[var(--text-muted)]">
                            {c.createdAt.slice(0, 10)}
                          </span>
                          {!isReadOnly && (isLead || canTaskDelete) ? (
                            <button
                              type="button"
                              aria-label="Delete comment"
                              onClick={() => void deleteCommentMutation.mutateAsync(c.id)}
                              className="text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <p className="whitespace-pre-wrap text-[var(--text-secondary)]">{c.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {canComment ? (
                <form onSubmit={handleAddComment} className="space-y-2 pt-2">
                  <Textarea
                    rows={2}
                    placeholder="Add a progress note or comment..."
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                  />
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!commentBody.trim()}
                      loading={commentMutation.isPending}
                    >
                      Post Comment
                    </Button>
                  </div>
                </form>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Assignees ({task.assignees.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {task.assignees.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No active assignees.</p>
              ) : (
                <div className="space-y-2">
                  {task.assignees.map((a) => (
                    <div
                      key={a.membershipId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] px-2.5 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar name={a.displayName} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {a.displayName}
                          </p>
                          <p className="truncate text-[11px] text-[var(--text-muted)]">{a.email}</p>
                        </div>
                      </div>
                      {canAssign ? (
                        <button
                          type="button"
                          aria-label={`Unassign ${a.displayName}`}
                          onClick={() => void unassignMutation.mutateAsync(a.membershipId)}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-red-500 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              {canAssign && assignableMembers.length > 0 ? (
                <div className="flex gap-2 pt-2">
                  <Select
                    aria-label="Select project member to assign"
                    value={assigneeToAdd}
                    onChange={(e) => setAssigneeToAdd(e.target.value)}
                    className="flex-1"
                  >
                    <option value="">Select member...</option>
                    {assignableMembers.map((m) => (
                      <option key={m.membershipId} value={m.membershipId}>
                        {m.displayName}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    disabled={!assigneeToAdd}
                    loading={assignMutation.isPending}
                    onClick={() => void handleAssign()}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Assign
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Project</span>
                <button
                  type="button"
                  onClick={() => onNavigate(`/workspaces/${workspaceId}/projects/${task.projectId}`)}
                  className="font-medium text-[var(--brand-fg)] hover:underline cursor-pointer"
                >
                  {task.project.name}
                </button>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Created by</span>
                <span className="text-[var(--text-primary)]">
                  {task.createdByDisplayName ?? 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Created</span>
                <span className="text-[var(--text-primary)]">{task.createdAt.slice(0, 10)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmArchive}
        title="Archive Task"
        description={`Archive "${task.title}"? Its status (${TASK_STATUS_LABEL[task.status] ?? task.status}) and assignment history will be preserved, and it will become read-only until restored.`}
        confirmLabel="Archive Task"
        loading={archiveMutation.isPending}
        onCancel={() => setConfirmArchive(false)}
        onConfirm={async () => {
          await archiveMutation.mutateAsync();
          setConfirmArchive(false);
        }}
      />
    </div>
  );
}
