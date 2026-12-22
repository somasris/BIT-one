import { useState } from 'react';
import { AlertTriangle, CheckSquare, Clock, Plus } from 'lucide-react';
import { TASK_ARCHIVE_FILTERS, TASK_PRIORITIES, TASK_STATUSES } from '@bitone/shared';
import type { TaskSummaryDto } from '@bitone/types';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
  Select,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useProjectDetailQuery, useProjectMembersQuery } from '../../projects/hooks';
import { useHasPermission } from '../../rbac/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useProjectTasksQuery } from '../hooks';
import {
  TASK_PRIORITY_LABEL,
  TASK_PRIORITY_VARIANT,
  TASK_STATUS_LABEL,
  TASK_STATUS_VARIANT,
} from '../task-ui';

export interface ProjectTasksPageProps {
  workspaceId: string;
  projectId: string;
  onNavigate: (path: string) => void;
}

export function ProjectTasksPage({ workspaceId, projectId, onNavigate }: ProjectTasksPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [archivedFilter, setArchivedFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [onlyDueSoon, setOnlyDueSoon] = useState(false);
  const [groupBy, setGroupBy] = useState<'none' | 'status' | 'priority'>('none');
  const [page, setPage] = useState(1);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const projectQuery = useProjectDetailQuery(workspaceId, projectId);
  const membersQuery = useProjectMembersQuery(workspaceId, projectId, {
    status: 'active',
    limit: 100,
  });
  const tasksQuery = useProjectTasksQuery(workspaceId, projectId, {
    page,
    limit: 25,
    q: search.trim() || undefined,
    status: (statusFilter || undefined) as (typeof TASK_STATUSES)[number] | undefined,
    priority: (priorityFilter || undefined) as (typeof TASK_PRIORITIES)[number] | undefined,
    assigneeMembershipId: assigneeFilter || undefined,
    archived: archivedFilter,
    overdue: onlyOverdue || undefined,
    dueSoon: onlyDueSoon || undefined,
  });

  const canTaskCreate = useHasPermission('task:create', 'project', projectId);
  const project = projectQuery.data?.project;
  const workspaceName = wsQuery.data?.name ?? 'Workspace';
  const isViewer = project?.myProjectRole === 'viewer';
  const canCreate = Boolean(
    project && !project.isArchived && !isViewer && (project.myProjectRole === 'lead' || canTaskCreate),
  );

  const items = tasksQuery.data?.items ?? [];
  const meta = tasksQuery.data?.meta;

  const grouped = (() => {
    if (groupBy === 'none') return [{ key: 'all', label: '', tasks: items }];
    const map = new Map<string, TaskSummaryDto[]>();
    for (const t of items) {
      const k = groupBy === 'status' ? t.status : t.priority;
      map.set(k, [...(map.get(k) ?? []), t]);
    }
    return [...map.entries()].map(([key, tasks]) => ({
      key,
      label:
        groupBy === 'status'
          ? (TASK_STATUS_LABEL[key] ?? key)
          : (TASK_PRIORITY_LABEL[key] ?? key),
      tasks,
    }));
  })();

  if (projectQuery.isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (projectQuery.isError || !project) {
    return (
      <ErrorState
        message={getErrorMessage(projectQuery.error, 'Project not found.')}
        onRetry={() => void projectQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Projects', onClick: () => onNavigate(`/workspaces/${workspaceId}/projects`) },
          {
            label: project.name,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}`),
          },
          { label: 'Tasks' },
        ]}
        title={`${project.name} — Tasks`}
        description="Manage project tasks, priorities, schedules, and assignees."
        actions={
          canCreate ? (
            <Button
              size="sm"
              onClick={() =>
                onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/tasks/new`)
              }
            >
              <Plus className="h-4 w-4" />
              Create Task
            </Button>
          ) : null
        }
      />

      {project.isArchived ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
          This project is archived. Tasks are read-only until the project is restored.
        </div>
      ) : null}

      <Card>
        <CardContent className="pt-5 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[180px]">
              <SearchInput
                value={search}
                onChange={(v) => {
                  setSearch(v);
                  setPage(1);
                }}
                placeholder="Search project tasks..."
              />
            </div>
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-36"
            >
              <option value="">All statuses</option>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
              className="w-36"
            >
              <option value="">All priorities</option>
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {TASK_PRIORITY_LABEL[p]}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by assignee"
              value={assigneeFilter}
              onChange={(e) => {
                setAssigneeFilter(e.target.value);
                setPage(1);
              }}
              className="w-40"
            >
              <option value="">All assignees</option>
              {(membersQuery.data?.items ?? []).map((m) => (
                <option key={m.membershipId} value={m.membershipId}>
                  {m.displayName}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Archive filter"
              value={archivedFilter}
              onChange={(e) => {
                setArchivedFilter(e.target.value as (typeof TASK_ARCHIVE_FILTERS)[number]);
                setPage(1);
              }}
              className="w-32"
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="all">All</option>
            </Select>
            <Select
              aria-label="Group tasks"
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as 'none' | 'status' | 'priority')}
              className="w-36"
            >
              <option value="none">No grouping</option>
              <option value="status">Group by Status</option>
              <option value="priority">Group by Priority</option>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={onlyOverdue ? 'primary' : 'outline'}
              onClick={() => {
                setOnlyOverdue((v) => !v);
                setOnlyDueSoon(false);
                setPage(1);
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Overdue
            </Button>
            <Button
              size="sm"
              variant={onlyDueSoon ? 'primary' : 'outline'}
              onClick={() => {
                setOnlyDueSoon((v) => !v);
                setOnlyOverdue(false);
                setPage(1);
              }}
            >
              <Clock className="h-3.5 w-3.5" />
              Due Soon (7d)
            </Button>
          </div>
        </CardContent>
      </Card>

      {tasksQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : tasksQuery.isError ? (
        <ErrorState
          message={getErrorMessage(tasksQuery.error, 'Failed to load project tasks.')}
          onRetry={() => void tasksQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-8 w-8" />}
          title="No tasks found"
          description="Create a task to start tracking work in this project."
          action={
            canCreate ? (
              <Button
                size="sm"
                onClick={() =>
                  onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/tasks/new`)
                }
              >
                Create Task
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <div key={group.key} className="space-y-2">
              {group.label ? (
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {group.label} ({group.tasks.length})
                </h2>
              ) : null}
              <Card>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {group.tasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onNavigate(`/workspaces/${workspaceId}/tasks/${task.id}`)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {task.title}
                          </span>
                          {task.isArchived ? <Badge variant="warning">Archived</Badge> : null}
                          {task.isOverdue ? <Badge variant="danger">Overdue</Badge> : null}
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {task.assignees.length > 0
                            ? `Assigned to ${task.assignees.map((a) => a.displayName).join(', ')}`
                            : 'Unassigned'}
                          {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                          {task.subtaskCount > 0
                            ? ` · ${task.completedSubtaskCount}/${task.subtaskCount} subtasks`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={TASK_PRIORITY_VARIANT[task.priority] ?? 'neutral'}>
                          {TASK_PRIORITY_LABEL[task.priority] ?? task.priority}
                        </Badge>
                        <Badge variant={TASK_STATUS_VARIANT[task.status] ?? 'neutral'}>
                          {TASK_STATUS_LABEL[task.status] ?? task.status}
                        </Badge>
                      </div>
                    </button>
                  ))}
                </div>
              </Card>
            </div>
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            Page {meta.page} of {meta.totalPages} ({meta.total} tasks)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
