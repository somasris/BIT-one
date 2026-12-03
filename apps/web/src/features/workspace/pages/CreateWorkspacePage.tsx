import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { createWorkspaceSchema, type CreateWorkspaceInput } from '@bitone/shared';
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
    <main className="mx-auto max-w-lg p-6 text-slate-900">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">Create Workspace</h1>
        <p className="mt-1 text-sm text-slate-600">
          You will be assigned as the initial Workspace Owner.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="ws-name" className="block text-sm font-medium text-slate-700">
              Workspace Name
            </label>
            <input
              id="ws-name"
              type="text"
              {...register('name')}
              placeholder="e.g. Engineering Ops"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="ws-slug" className="block text-sm font-medium text-slate-700">
              Slug (optional)
            </label>
            <input
              id="ws-slug"
              type="text"
              {...register('slug', {
                setValueAs: (v: string) => (v.trim() === '' ? undefined : v),
              })}
              placeholder="engineering-ops"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.slug && <p className="mt-1 text-xs text-rose-600">{errors.slug.message}</p>}
          </div>

          <div>
            <label htmlFor="ws-description" className="block text-sm font-medium text-slate-700">
              Description (optional)
            </label>
            <textarea
              id="ws-description"
              rows={3}
              {...register('description')}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          {createMutation.isError && (
            <p className="text-sm text-rose-600">{getErrorMessage(createMutation.error)}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/workspaces')}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Workspace'}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
