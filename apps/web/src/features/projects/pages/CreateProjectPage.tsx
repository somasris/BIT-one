import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { createProjectSchema, normalizeProjectSlug } from '@bitone/shared';
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  FieldLabel,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { usePeopleDirectoryQuery } from '../../people-groups/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import type { CreateProjectInput } from '../api';
import { useCreateProjectMutation } from '../hooks';

export interface CreateProjectPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function CreateProjectPage({ workspaceId, onNavigate }: CreateProjectPageProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const peopleQuery = usePeopleDirectoryQuery(workspaceId, { status: 'active', limit: 100 });
  const createMutation = useCreateProjectMutation(workspaceId);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectInput>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      visibility: 'public',
      status: 'active',
      startDate: '',
      targetDate: '',
      ownerMembershipId: undefined,
    },
  });

  const onSubmit = async (values: CreateProjectInput) => {
    setServerError(null);
    try {
      const payload: CreateProjectInput = {
        ...values,
        slug: values.slug?.trim() ? values.slug.trim() : undefined,
        ownerMembershipId: values.ownerMembershipId || undefined,
      };
      const result = await createMutation.mutateAsync(payload);
      onNavigate(`/workspaces/${workspaceId}/projects/${result.project.id}`);
    } catch (err) {
      setServerError(getErrorMessage(err, 'Failed to create project.'));
    }
  };

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Project"
        description="Define a new workspace initiative, its visibility, timeline, and owner."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Projects', onClick: () => onNavigate(`/workspaces/${workspaceId}/projects`) },
          { label: 'New Project' },
        ]}
      />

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
              <FieldLabel htmlFor="project-name">Project Name</FieldLabel>
              <Input
                id="project-name"
                placeholder="e.g., Q4 Platform Launch"
                {...register('name', {
                  onChange: (e) => {
                    if (!slugTouched) {
                      setValue('slug', normalizeProjectSlug(e.target.value));
                    }
                  },
                })}
              />
              {errors.name ? (
                <p className="text-xs text-red-600">{errors.name.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <FieldLabel htmlFor="project-slug">Slug</FieldLabel>
              <Input
                id="project-slug"
                placeholder="q4-platform-launch"
                {...register('slug', {
                  onChange: () => setSlugTouched(true),
                })}
              />
              {errors.slug ? (
                <p className="text-xs text-red-600">{errors.slug.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <FieldLabel htmlFor="project-description">Description</FieldLabel>
              <Textarea
                id="project-description"
                rows={3}
                placeholder="Goals, scope, and key deliverables..."
                {...register('description')}
              />
              {errors.description ? (
                <p className="text-xs text-red-600">{errors.description.message}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <FieldLabel htmlFor="project-visibility">Visibility</FieldLabel>
                <Select id="project-visibility" {...register('visibility')}>
                  <option value="public">Public (Workspace-visible)</option>
                  <option value="private">Private (Members only)</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <FieldLabel htmlFor="project-status">Initial Status</FieldLabel>
                <Select id="project-status" {...register('status')}>
                  <option value="planned">Planned</option>
                  <option value="active">Active</option>
                  <option value="on_hold">On Hold</option>
                  <option value="completed">Completed</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <FieldLabel htmlFor="project-start-date">Start Date</FieldLabel>
                <Input id="project-start-date" type="date" {...register('startDate')} />
                {errors.startDate ? (
                  <p className="text-xs text-red-600">{errors.startDate.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <FieldLabel htmlFor="project-target-date">Target Completion Date</FieldLabel>
                <Input id="project-target-date" type="date" {...register('targetDate')} />
                {errors.targetDate ? (
                  <p className="text-xs text-red-600">{errors.targetDate.message}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <FieldLabel htmlFor="project-owner">Project Owner (defaults to you)</FieldLabel>
              <Select id="project-owner" {...register('ownerMembershipId')}>
                <option value="">Me (Creator)</option>
                {(peopleQuery.data?.items ?? []).map((person) => (
                  <option key={person.membershipId} value={person.membershipId}>
                    {person.displayName} ({person.email})
                  </option>
                ))}
              </Select>
            </div>
          </CardContent>

          <CardFooter className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] py-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/projects`)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || createMutation.isPending}>
              {isSubmitting || createMutation.isPending ? 'Creating...' : 'Create Project'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
