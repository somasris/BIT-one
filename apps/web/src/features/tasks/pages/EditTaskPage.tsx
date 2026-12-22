import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { TASK_PRIORITIES, TASK_STATUSES, updateTaskSchema } from '@bitone/shared';
import {
  Button,
  Card,
  CardContent,
  ErrorState,
  FieldError,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useProjectMilestonesQuery } from '../../milestones-calendar/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import type { UpdateTaskInput } from '../api';
import { useTaskDetailQuery, useUpdateTaskMutation } from '../hooks';
import { TASK_PRIORITY_LABEL, TASK_STATUS_LABEL } from '../task-ui';

export interface EditTaskPageProps {
  workspaceId: string;
  taskId: string;
  onNavigate: (path: string) => void;
}

export function EditTaskPage({ workspaceId, taskId, onNavigate }: EditTaskPageProps) {
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const taskQuery = useTaskDetailQuery(workspaceId, taskId);
  const updateMutation = useUpdateTaskMutation(workspaceId, taskId);

  const task = taskQuery.data?.task;
  const milestonesQuery = useProjectMilestonesQuery(workspaceId, task?.projectId ?? '', {
    archived: 'active',
    limit: 100,
  });

  const form = useForm<UpdateTaskInput>({
    resolver: zodResolver(updateTaskSchema),
    defaultValues: {
      title: '',
      description: '',
      status: 'todo',
      priority: 'medium',
      startDate: '',
      dueDate: '',
    },
  });

  useEffect(() => {
    if (task) {
      form.reset({
        title: task.title,
        description: task.description ?? '',
        status: task.status as (typeof TASK_STATUSES)[number],
        priority: task.priority as (typeof TASK_PRIORITIES)[number],
        startDate: task.startDate ?? '',
        dueDate: task.dueDate ?? '',
        milestoneId: task.milestoneId ?? '',
      });
    }
  }, [form, task]);

  if (taskQuery.isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (taskQuery.isError || !task) {
    return (
      <ErrorState
        message={getErrorMessage(taskQuery.error, 'Task not found.')}
        onRetry={() => void taskQuery.refetch()}
      />
    );
  }

  const onSubmit = async (values: UpdateTaskInput) => {
    await updateMutation.mutateAsync({
      ...values,
      milestoneId: values.milestoneId || null,
    });
    onNavigate(`/workspaces/${workspaceId}/tasks/${taskId}`);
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
            label: task.title,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/tasks/${taskId}`),
          },
          { label: 'Edit' },
        ]}
        title={`Edit: ${task.title}`}
      />

      <Card className="max-w-2xl">
        <CardContent className="pt-6">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {updateMutation.isError ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
                {getErrorMessage(updateMutation.error, 'Failed to update task.')}
              </div>
            ) : null}

            <div>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input id="title" {...form.register('title')} className="mt-1.5" />
              <FieldError message={form.formState.errors.title?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="description">Description</FieldLabel>
              <Textarea id="description" rows={4} {...form.register('description')} className="mt-1.5" />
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

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => onNavigate(`/workspaces/${workspaceId}/tasks/${taskId}`)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={updateMutation.isPending}>
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
