import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { createWorkspaceSchema, type CreateWorkspaceInput } from '@bitone/shared';
import {
  Button,
  FieldError,
  FieldLabel,
  FormSection,
  Input,
  PageHeader,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useCreateWorkspaceMutation } from '../hooks';

export interface CreateWorkspacePageProps {
  onNavigate: (path: string) => void;
}

export function CreateWorkspacePage({ onNavigate }: CreateWorkspacePageProps) {
  const createMutation = useCreateWorkspaceMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: {
      name: '',
      description: '',
      timezone: 'UTC',
    },
  });

  const onSubmit = async (values: CreateWorkspaceInput) => {
    const payload: CreateWorkspaceInput = {
      name: values.name,
      ...(values.slug ? { slug: values.slug } : {}),
      ...(values.description ? { description: values.description } : {}),
      ...(values.timezone ? { timezone: values.timezone } : {}),
    };
    try {
      const { workspace } = await createMutation.mutateAsync(payload);
      onNavigate(`/workspaces/${workspace.id}`);
    } catch {
      // Displayed via createMutation.isError
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader
        title="Create Workspace"
        description="You will be assigned as the initial Workspace Owner."
        breadcrumbs={[
          { label: 'Workspaces', onClick: () => onNavigate('/workspaces') },
          { label: 'New Workspace' },
        ]}
      />

      <FormSection
        title="Workspace Details"
        description="Configure the name, URL slug, and optional description for your organization."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="ws-name" required>
              Workspace Name
            </FieldLabel>
            <Input
              id="ws-name"
              type="text"
              {...register('name')}
              placeholder="e.g. Engineering Ops"
              className="mt-1.5"
            />
            <FieldError message={errors.name?.message} />
          </div>

          <div>
            <FieldLabel htmlFor="ws-slug">Slug (optional)</FieldLabel>
            <Input
              id="ws-slug"
              type="text"
              {...register('slug', {
                setValueAs: (v: string) => (v.trim() === '' ? undefined : v),
              })}
              placeholder="engineering-ops"
              className="mt-1.5"
            />
            <FieldError message={errors.slug?.message} />
          </div>

          <div>
            <FieldLabel htmlFor="ws-description">Description (optional)</FieldLabel>
            <Textarea
              id="ws-description"
              rows={3}
              {...register('description')}
              placeholder="Describe what this workspace coordinates..."
              className="mt-1.5"
            />
            <FieldError message={errors.description?.message} />
          </div>

          {createMutation.isError && (
            <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
              {getErrorMessage(createMutation.error)}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => onNavigate('/workspaces')}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create Workspace'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
