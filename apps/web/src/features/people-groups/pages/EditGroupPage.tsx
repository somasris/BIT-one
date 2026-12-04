import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { updateGroupSchema, type UpdateGroupInput } from '@bitone/shared';
import {
  Button,
  ErrorState,
  FieldLabel,
  FormSection,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useGroupDetailQuery, useUpdateGroupMutation } from '../hooks';

export interface EditGroupPageProps {
  workspaceId: string;
  groupId: string;
  onNavigate: (path: string) => void;
}

export function EditGroupPage({ workspaceId, groupId, onNavigate }: EditGroupPageProps) {
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const groupQuery = useGroupDetailQuery(workspaceId, groupId);
  const updateMutation = useUpdateGroupMutation(workspaceId, groupId);

  const form = useForm<UpdateGroupInput>({
    resolver: zodResolver(updateGroupSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      visibility: 'public',
    },
  });

  useEffect(() => {
    if (groupQuery.data) {
      form.reset({
        name: groupQuery.data.name,
        slug: groupQuery.data.slug,
        description: groupQuery.data.description ?? '',
        visibility: groupQuery.data.visibility as 'public' | 'private',
      });
    }
  }, [groupQuery.data, form]);

  if (groupQuery.isLoading) {
    return <LoadingState label="Loading group..." />;
  }

  if (groupQuery.isError || !groupQuery.data) {
    return (
      <ErrorState
        title="Unable to load group"
        message={groupQuery.isError ? getErrorMessage(groupQuery.error) : 'Group not found.'}
        onRetry={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
      />
    );
  }

  const onSubmit = form.handleSubmit(async (values) => {
    await updateMutation.mutateAsync(values);
    onNavigate(`/workspaces/${workspaceId}/groups/${groupId}`);
  });

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Edit Group"
        description={`Update details and visibility for ${groupQuery.data.name}.`}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Groups', onClick: () => onNavigate(`/workspaces/${workspaceId}/groups`) },
          {
            label: groupQuery.data.name,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/groups/${groupId}`),
          },
          { label: 'Edit' },
        ]}
      />

      <FormSection title="Group Settings">
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
          {updateMutation.isError && (
            <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
              {getErrorMessage(updateMutation.error)}
            </p>
          )}

          <div>
            <FieldLabel htmlFor="edit-group-name" required>
              Group Name
            </FieldLabel>
            <Input id="edit-group-name" {...form.register('name')} className="mt-1.5" />
          </div>

          <div>
            <FieldLabel htmlFor="edit-group-slug">Slug</FieldLabel>
            <Input id="edit-group-slug" {...form.register('slug')} className="mt-1.5" />
          </div>

          <div>
            <FieldLabel htmlFor="edit-group-description">Description</FieldLabel>
            <Textarea
              id="edit-group-description"
              rows={3}
              {...form.register('description')}
              className="mt-1.5"
            />
          </div>

          <div>
            <FieldLabel htmlFor="edit-group-visibility">Visibility</FieldLabel>
            <Select
              id="edit-group-visibility"
              {...form.register('visibility')}
              className="mt-1.5"
            >
              <option value="public">Public</option>
              <option value="private">Private</option>
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/${groupId}`)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Group'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
