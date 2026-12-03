import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { createGroupSchema, type CreateGroupInput } from '@bitone/shared';
import { getErrorMessage } from '../../../lib/api-client';
import { useCreateGroupMutation } from '../hooks';

export interface CreateGroupPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

type CreateGroupFormValues = z.input<typeof createGroupSchema>;

export function CreateGroupPage({ workspaceId, onNavigate }: CreateGroupPageProps) {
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

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6 text-slate-900">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Create Group</h1>
        <button
          type="button"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back to Groups
        </button>
      </div>

      <form
        onSubmit={(e) => void onSubmit(e)}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {createMutation.isError && (
          <p className="text-sm text-rose-600">{getErrorMessage(createMutation.error)}</p>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="group-name">
            Group Name
          </label>
          <input
            id="group-name"
            {...form.register('name')}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          {form.formState.errors.name && (
            <p className="mt-1 text-xs text-rose-600">{form.formState.errors.name.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="group-description">
            Description
          </label>
          <textarea
            id="group-description"
            rows={3}
            {...form.register('description')}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="group-visibility">
            Visibility
          </label>
          <select
            id="group-visibility"
            {...form.register('visibility')}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="public">Public — Discoverable by all workspace members</option>
            <option value="private">Private — Visible only to group members</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {createMutation.isPending ? 'Creating...' : 'Create Group'}
        </button>
      </form>
    </main>
  );
}
