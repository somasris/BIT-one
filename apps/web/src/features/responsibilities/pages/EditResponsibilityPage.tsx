import { useEffect, useState, type FormEvent } from 'react';
import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { useResponsibilityDetailQuery, useUpdateResponsibilityMutation } from '../hooks';

export interface EditResponsibilityPageProps {
  workspaceId: string;
  responsibilityId: string;
  onNavigate: (path: string) => void;
}

export function EditResponsibilityPage({
  workspaceId,
  responsibilityId,
  onNavigate,
}: EditResponsibilityPageProps) {
  const detailQuery = useResponsibilityDetailQuery(workspaceId, responsibilityId);
  const updateMutation = useUpdateResponsibilityMutation(workspaceId, responsibilityId);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<
    'functional' | 'operational' | 'coordination' | 'governance' | 'other'
  >('operational');
  const [typeLabel, setTypeLabel] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [allowMultipleAssignees, setAllowMultipleAssignees] = useState(true);
  const [description, setDescription] = useState('');

  useEffect(() => {
    const resp = detailQuery.data?.responsibility;
    if (resp) {
      setName(resp.name);
      setCategory(
        resp.category as 'functional' | 'operational' | 'coordination' | 'governance' | 'other',
      );
      setTypeLabel(resp.typeLabel ?? '');
      setStatus(resp.status === 'inactive' ? 'inactive' : 'active');
      setAllowMultipleAssignees(resp.allowMultipleAssignees);
      setDescription(resp.description ?? '');
    }
  }, [detailQuery.data]);

  if (detailQuery.isLoading) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <LoadingState label="Loading responsibility..." />
      </main>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <ErrorState
          title="Could not load responsibility"
          message={getErrorMessage(detailQuery.error)}
        />
      </main>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await updateMutation.mutateAsync({
      name: name.trim(),
      category,
      typeLabel: typeLabel.trim() || null,
      status,
      allowMultipleAssignees,
      description: description.trim() || null,
    });
    onNavigate(`/workspaces/${workspaceId}/responsibilities/${responsibilityId}`);
  };

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6 text-slate-900">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Edit Responsibility</h1>
        <button
          type="button"
          onClick={() =>
            onNavigate(`/workspaces/${workspaceId}/responsibilities/${responsibilityId}`)
          }
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label className="block text-xs font-medium text-slate-700">Name</label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Category</label>
            <select
              value={category}
              onChange={(e) =>
                setCategory(
                  e.target.value as
                    | 'functional'
                    | 'operational'
                    | 'coordination'
                    | 'governance'
                    | 'other',
                )
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="functional">Functional</option>
              <option value="operational">Operational</option>
              <option value="coordination">Coordination</option>
              <option value="governance">Governance</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Type Label</label>
            <input
              type="text"
              maxLength={60}
              value={typeLabel}
              onChange={(e) => setTypeLabel(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={allowMultipleAssignees}
            onChange={(e) => setAllowMultipleAssignees(e.target.checked)}
          />
          Allow multiple assignees
        </label>

        <div>
          <label className="block text-xs font-medium text-slate-700">Description</label>
          <textarea
            rows={3}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {updateMutation.isError && (
          <p className="rounded-md bg-red-50 p-2 text-xs text-red-700">
            {getErrorMessage(updateMutation.error)}
          </p>
        )}

        <button
          type="submit"
          disabled={updateMutation.isPending}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </main>
  );
}
