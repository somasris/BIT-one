import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { updateGroupSchema, type UpdateGroupInput } from '@bitone/shared';
import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { useGroupDetailQuery, useUpdateGroupMutation } from '../hooks';

export interface EditGroupPageProps {
  workspaceId: string;
  groupId: string;
  onNavigate: (path: string) => void;
}

export function EditGroupPage({ workspaceId, groupId, onNavigate }: EditGroupPageProps) {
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
    return (
      <main className="mx-auto max-w-2xl p-6">
        <LoadingState label="Loading group..." />
      </main>
    );
  }

  if (groupQuery.isError || !groupQuery.data) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <ErrorState
          title="Unable to load group"
          message={groupQuery.isError ? getErrorMessage(groupQuery.error) : 'Group not found.'}
          onRetry={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
        />
      </main>
    );
  }

  const onSubmit = form.handleSubmit(async (values) => {
    await updateMutation.mutateAsync(values);
    onNavigate(`/workspaces/${workspaceId}/groups/${groupId}`);
  });

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6 text-slate-900">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Edit Group</h1>
        <button
          type="button"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/${groupId}`)}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back to Group
        </button>
      </div>

      <form
        onSubmit={(e) => void onSubmit(e)}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {updateMutation.isError && (
          <p className="text-sm text-rose-600">{getErrorMessage(updateMutation.error)}</p>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="edit-group-name">
            Group Name
          </label>
          <input
            id="edit-group-name"
            {...form.register('name')}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="edit-group-slug">
            Slug
          </label>
          <input
            id="edit-group-slug"
            {...form.register('slug')}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label
            className="block text-sm font-medium text-slate-700"
            htmlFor="edit-group-description"
          >
            Description
          </label>
          <textarea
            id="edit-group-description"
            rows={3}
            {...form.register('description')}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label
            className="block text-sm font-medium text-slate-700"
            htmlFor="edit-group-visibility"
          >
            Visibility
          </label>
          <select
            id="edit-group-visibility"
            {...form.register('visibility')}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={updateMutation.isPending}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {updateMutation.isPending ? 'Saving...' : 'Save Group'}
        </button>
      </form>
    </main>
  );
}
