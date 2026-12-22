import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { createTaskSchema, TASK_PRIORITIES, TASK_STATUSES } from '@bitone/shared';
import {
  Button,
  Card,
  CardContent,
  FieldError,
  FieldLabel,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useProjectMilestonesQuery } from '../../milestones-calendar/hooks';
import { useProjectDetailQuery, useProjectMembersQuery } from '../../projects/hooks';
import { useHasPermission } from '../../rbac/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import type { CreateTaskInput } from '../api';
import { useCreateTaskMutation } from '../hooks';
import { TASK_PRIORITY_LABEL, TASK_STATUS_LABEL } from '../task-ui';

export interface CreateTaskPageProps {
  workspaceId: string;
  projectId: string;
  parentTaskId?: string | null;
  onNavigate: (path: string) => void;
}

export function CreateTaskPage({
  workspaceId,
  projectId,
  parentTaskId,
  onNavigate,
}: CreateTaskPageProps) {
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const projectQuery = useProjectDetailQuery(workspaceId, projectId);
  const membersQuery = useProjectMembersQuery(workspaceId, projectId, {
    status: 'active',
    limit: 100,
  });
  const milestonesQuery = useProjectMilestonesQuery(workspaceId, projectId, {
    archived: 'active',
    limit: 100,
  });
  const createMutation = useCreateTaskMutation(workspaceId, projectId);
  const canTaskAssign = useHasPermission('task:assign', 'project', projectId);

  const project = projectQuery.data?.project;
  const canAssign = Boolean(project?.myProjectRole === 'lead' || canTaskAssign);

  const form = useForm<CreateTaskInput>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      title: '',
      description: '',
      status: 'todo',
      priority: 'medium',
      startDate: '',
      dueDate: '',
      parentTaskId: parentTaskId ?? undefined,
    },
  });

  const toggleAssignee = (membershipId: string) => {
    setSelectedAssignees((prev) =>
      prev.includes(membershipId) ? prev.filter((id) => id !== membershipId) : [...prev, membershipId],
    );
  };

  const onSubmit = async (values: CreateTaskInput) => {
    const res = await createMutation.mutateAsync({
      ...values,
      milestoneId: values.milestoneId || null,
      ...(parentTaskId ? { parentTaskId } : {}),
      ...(canAssign && selectedAssignees.length > 0
        ? { assigneeMembershipIds: selectedAssignees }
        : {}),
    });
    onNavigate(`/workspaces/${workspaceId}/tasks/${res.task.id}`);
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
            label: project?.name ?? 'Project',
            onClick: () => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}`),
          },
          {
            label: 'Tasks',
            onClick: () => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/tasks`),
          },
          { label: parentTaskId ? 'New Subtask' : 'New Task' },
        ]}
        title={parentTaskId ? 'Create Subtask' : 'Create Task'}
        description="Define work scope, priority, dates, and optional assignees."
      />

      <Card className="max-w-2xl">
        <CardContent className="pt-6">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {createMutation.isError ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
                {getErrorMessage(createMutation.error, 'Failed to create task.')}
              </div>
            ) : null}

            <div>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input
                id="title"
                placeholder="e.g. Implement task filtering"
                {...form.register('title')}
                className="mt-1.5"
              />
              <FieldError message={form.formState.errors.title?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="description">Description</FieldLabel>
              <Textarea
                id="description"
                rows={4}
                placeholder="Context, acceptance notes, or details..."
                {...form.register('description')}
                className="mt-1.5"
              />
              <FieldError message={form.formState.errors.description?.message} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="status">Status</FieldLabel>
                <Select id="status" {...form.register('status')} className="mt-1.5">
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {TASK_STATUS_LABEL[s]}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="priority">Priority</FieldLabel>
                <Select id="priority" {...form.register('priority')} className="mt-1.5">
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {TASK_PRIORITY_LABEL[p]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="startDate">Start Date</FieldLabel>
                <Input id="startDate" type="date" {...form.register('startDate')} className="mt-1.5" />
                <FieldError message={form.formState.errors.startDate?.message} />
              </div>
              <div>
                <FieldLabel htmlFor="dueDate">Due Date</FieldLabel>
                <Input id="dueDate" type="date" {...form.register('dueDate')} className="mt-1.5" />
                <FieldError message={form.formState.errors.dueDate?.message} />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="milestoneId">Milestone (Optional)</FieldLabel>
              <Select id="milestoneId" {...form.register('milestoneId')} className="mt-1.5">
                <option value="">No milestone</option>
                {(milestonesQuery.data?.items ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </Select>
            </div>

            {canAssign ? (
              <div>
                <FieldLabel>Assign Project Members (Optional)</FieldLabel>
                <div className="mt-1.5 max-h-40 overflow-y-auto rounded-lg border border-[var(--border-subtle)] p-2 space-y-1">
                  {(membersQuery.data?.items ?? []).map((m) => (
                    <label
                      key={m.membershipId}
                      className="flex items-center gap-2 rounded px-2 py-1 text-xs hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedAssignees.includes(m.membershipId)}
                        onChange={() => toggleAssignee(m.membershipId)}
                      />
                      <span className="font-medium text-[var(--text-primary)]">
                        {m.displayName}
                      </span>
                      <span className="text-[var(--text-muted)]">({m.role})</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() =>
                  onNavigate(
                    parentTaskId
                      ? `/workspaces/${workspaceId}/tasks/${parentTaskId}`
                      : `/workspaces/${workspaceId}/projects/${projectId}/tasks`,
                  )
                }
              >
                Cancel
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create Task'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
