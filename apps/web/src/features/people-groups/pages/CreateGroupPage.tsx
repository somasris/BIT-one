import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { createGroupSchema, type CreateGroupInput } from '@bitone/shared';
import {
  Button,
  FieldError,
  FieldLabel,
  FormSection,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useCreateGroupMutation } from '../hooks';

export interface CreateGroupPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

type CreateGroupFormValues = z.input<typeof createGroupSchema>;

export function CreateGroupPage({ workspaceId, onNavigate }: CreateGroupPageProps) {
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const createMutation = useCreateGroupMutation(workspaceId);

  const form = useForm<CreateGroupFormValues, unknown, CreateGroupInput>({
    resolver: zodResolver(createGroupSchema),
    defaultValues: {
      name: '',
      description: '',
      visibility: 'public',
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await createMutation.mutateAsync(values);
    onNavigate(`/workspaces/${workspaceId}/groups/${res.group.id}`);
  });

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Create Group"
        description="Organize workspace members into a public or private team."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Groups', onClick: () => onNavigate(`/workspaces/${workspaceId}/groups`) },
          { label: 'New Group' },
        ]}
      />

      <FormSection
        title="Group Details"
        description="Set group name, description, and visibility policy."
      >
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
          {createMutation.isError && (
            <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
              {getErrorMessage(createMutation.error)}
            </p>
          )}

          <div>
            <FieldLabel htmlFor="group-name" required>
              Group Name
            </FieldLabel>
            <Input
              id="group-name"
              {...form.register('name')}
              placeholder="e.g. Platform Guild"
              className="mt-1.5"
            />
            <FieldError message={form.formState.errors.name?.message} />
          </div>

          <div>
            <FieldLabel htmlFor="group-description">Description</FieldLabel>
            <Textarea
              id="group-description"
              rows={3}
              {...form.register('description')}
              placeholder="What does this group focus on?"
              className="mt-1.5"
            />
          </div>

          <div>
            <FieldLabel htmlFor="group-visibility">Visibility</FieldLabel>
            <Select id="group-visibility" {...form.register('visibility')} className="mt-1.5">
              <option value="public">Public — Discoverable by all workspace members</option>
              <option value="private">Private — Visible only to group members</option>
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create Group'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
