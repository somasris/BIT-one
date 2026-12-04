import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { updateProjectSchema } from '@bitone/shared';
import type { ProjectStatus, ProjectVisibility } from '@bitone/types';
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorState,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import type { UpdateProjectInput } from '../api';
import {
  useArchiveProjectMutation,
  useProjectDetailQuery,
  useRestoreProjectMutation,
  useUpdateProjectMutation,
} from '../hooks';

export interface EditProjectPageProps {
  workspaceId: string;
  projectId: string;
  onNavigate: (path: string) => void;
}

export function EditProjectPage({ workspaceId, projectId, onNavigate }: EditProjectPageProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const projectQuery = useProjectDetailQuery(workspaceId, projectId);
  const updateMutation = useUpdateProjectMutation(workspaceId, projectId);
  const archiveMutation = useArchiveProjectMutation(workspaceId, projectId);
  const restoreMutation = useRestoreProjectMutation(workspaceId, projectId);

  const project = projectQuery.data?.project;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProjectInput>({
    resolver: zodResolver(updateProjectSchema),
  });

  useEffect(() => {
    if (project) {
      reset({
        name: project.name,
        slug: project.slug,
        description: project.description ?? '',
        visibility: project.visibility as ProjectVisibility,
        status: project.status as ProjectStatus,
        startDate: project.startDate ?? '',
        targetDate: project.targetDate ?? '',
      });
    }
  }, [project, reset]);

  const onSubmit = async (values: UpdateProjectInput) => {
    setServerError(null);
    try {
      await updateMutation.mutateAsync(values);
      onNavigate(`/workspaces/${workspaceId}/projects/${projectId}`);
    } catch (err) {
      setServerError(getErrorMessage(err, 'Failed to update project.'));
    }
  };

  const handleArchiveToggle = async () => {
    setServerError(null);
    try {
      if (project?.isArchived) {
        await restoreMutation.mutateAsync();
      } else {
        await archiveMutation.mutateAsync();
      }
      setConfirmArchiveOpen(false);
    } catch (err) {
      setServerError(getErrorMessage(err, 'Failed to change archival state.'));
      setConfirmArchiveOpen(false);
    }
  };

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  if (projectQuery.isLoading) {
    return <LoadingSkeleton rows={5} />;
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
        title={`Edit ${project.name}`}
        description="Update project details, timeline, visibility, or archival state."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Projects', onClick: () => onNavigate(`/workspaces/${workspaceId}/projects`) },
          {
            label: project.name,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}`),
          },
          { label: 'Edit' },
        ]}
      />

      {project.isArchived ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          This project is archived and read-only. Restore it to edit metadata or manage members.
        </div>
      ) : null}

      <Card className="max-w-2xl">
        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4 pt-6">
            {serverError ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {serverError}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <FieldLabel htmlFor="edit-project-name">Project Name</FieldLabel>
              <Input id="edit-project-name" disabled={project.isArchived} {...register('name')} />
              {errors.name ? <p className="text-xs text-red-600">{errors.name.message}</p> : null}
            </div>

            <div className="space-y-1.5">
              <FieldLabel htmlFor="edit-project-slug">Slug</FieldLabel>
              <Input id="edit-project-slug" disabled={project.isArchived} {...register('slug')} />
              {errors.slug ? <p className="text-xs text-red-600">{errors.slug.message}</p> : null}
            </div>

            <div className="space-y-1.5">
              <FieldLabel htmlFor="edit-project-description">Description</FieldLabel>
              <Textarea
                id="edit-project-description"
                rows={3}
                disabled={project.isArchived}
                {...register('description')}
              />
              {errors.description ? (
                <p className="text-xs text-red-600">{errors.description.message}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <FieldLabel htmlFor="edit-project-visibility">Visibility</FieldLabel>
                <Select
                  id="edit-project-visibility"
                  disabled={project.isArchived}
                  {...register('visibility')}
                >
                  <option value="public">Public (Workspace-visible)</option>
                  <option value="private">Private (Members only)</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <FieldLabel htmlFor="edit-project-status">Status</FieldLabel>
                <Select
                  id="edit-project-status"
                  disabled={project.isArchived}
                  {...register('status')}
                >
                  <option value="planned">Planned</option>
                  <option value="active">Active</option>
                  <option value="on_hold">On Hold</option>
                  <option value="completed">Completed</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <FieldLabel htmlFor="edit-project-start">Start Date</FieldLabel>
                <Input
                  id="edit-project-start"
                  type="date"
                  disabled={project.isArchived}
                  {...register('startDate')}
                />
              </div>

              <div className="space-y-1.5">
                <FieldLabel htmlFor="edit-project-target">Target Completion Date</FieldLabel>
                <Input
                  id="edit-project-target"
                  type="date"
                  disabled={project.isArchived}
                  {...register('targetDate')}
                />
                {errors.targetDate ? (
                  <p className="text-xs text-red-600">{errors.targetDate.message}</p>
                ) : null}
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] py-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}`)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={project.isArchived || isSubmitting || updateMutation.isPending}
            >
              {isSubmitting || updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Can permission="project:delete" scopeType="project" scopeId={projectId}>
        <Card className="max-w-2xl border-amber-200/70">
          <CardHeader>
            <CardTitle>{project.isArchived ? 'Restore Project' : 'Archive Project'}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-4">
            <p className="text-xs text-[var(--text-secondary)]">
              {project.isArchived
                ? `Restoring will clear archival and return this project to '${project.status}'.`
                : 'Archiving makes the project read-only while preserving its business status, members, and responsibilities.'}
            </p>
            <Button
              variant={project.isArchived ? 'primary' : 'danger'}
              size="sm"
              onClick={() => setConfirmArchiveOpen(true)}
            >
              {project.isArchived ? 'Restore Project' : 'Archive Project'}
            </Button>
          </CardContent>
        </Card>
      </Can>

      <ConfirmDialog
        open={confirmArchiveOpen}
        onCancel={() => setConfirmArchiveOpen(false)}
        onConfirm={() => void handleArchiveToggle()}
        title={project.isArchived ? 'Restore Project?' : 'Archive Project?'}
        description={
          project.isArchived
            ? `Restore "${project.name}" to active editing with status "${project.status}"?`
            : `Archive "${project.name}"? It will become read-only until restored.`
        }
        confirmLabel={project.isArchived ? 'Restore' : 'Archive'}
        variant={project.isArchived ? 'primary' : 'danger'}
        loading={archiveMutation.isPending || restoreMutation.isPending}
      />
    </div>
  );
}
