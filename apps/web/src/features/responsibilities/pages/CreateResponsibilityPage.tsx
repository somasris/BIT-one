import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../../lib/api-client';
import { useGroupsDirectoryQuery } from '../../people-groups/hooks';
import { useCreateResponsibilityMutation } from '../hooks';

export interface CreateResponsibilityPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function CreateResponsibilityPage({
  workspaceId,
  onNavigate,
}: CreateResponsibilityPageProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<
    'functional' | 'operational' | 'coordination' | 'governance' | 'other'
  >('operational');
  const [typeLabel, setTypeLabel] = useState('');
  const [scopeType, setScopeType] = useState<'workspace' | 'group'>('workspace');
  const [scopeId, setScopeId] = useState('');
  const [allowMultipleAssignees, setAllowMultipleAssignees] = useState(true);
  const [description, setDescription] = useState('');

  const groupsQuery = useGroupsDirectoryQuery(workspaceId, { status: 'active', limit: 100 });
  const createMutation = useCreateResponsibilityMutation(workspaceId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await createMutation.mutateAsync({
      name: name.trim(),
      category,
      typeLabel: typeLabel.trim() || null,
      scopeType,
      scopeId: scopeType === 'group' ? scopeId : null,
      allowMultipleAssignees,
      description: description.trim() || null,
    });
    onNavigate(`/workspaces/${workspaceId}/responsibilities/${res.responsibility.id}`);
  };

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6 text-slate-900">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Create Responsibility</h1>
        <button
          type="button"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities`)}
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
            placeholder="e.g., Frontend Development"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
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
            <label className="block text-xs font-medium text-slate-700">
              Type / Area Label (optional)
            </label>
            <input
              type="text"
              maxLength={60}
              value={typeLabel}
              onChange={(e) => setTypeLabel(e.target.value)}
              placeholder="e.g., Engineering"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Scope</label>
            <select
              value={scopeType}
              onChange={(e) => setScopeType(e.target.value as 'workspace' | 'group')}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="workspace">Workspace-wide</option>
              <option value="group">Group-scoped</option>
            </select>
          </div>
          {scopeType === 'group' && (
            <div>
              <label className="block text-xs font-medium text-slate-700">Target Group</label>
              <select
                required
                value={scopeId}
                onChange={(e) => setScopeId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select a group...</option>
                {(groupsQuery.data?.items ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.visibility})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={allowMultipleAssignees}
            onChange={(e) => setAllowMultipleAssignees(e.target.checked)}
          />
          Allow multiple assignees (up to one active In-Charge)
        </label>

        <div>
          <label className="block text-xs font-medium text-slate-700">Description</label>
          <textarea
            rows={3}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what this responsibility covers..."
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {createMutation.isError && (
          <p className="rounded-md bg-red-50 p-2 text-xs text-red-700">
            {getErrorMessage(createMutation.error)}
          </p>
        )}

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {createMutation.isPending ? 'Creating...' : 'Create Responsibility'}
        </button>
      </form>
    </main>
  );
}
