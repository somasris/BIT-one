import { useEffect, useState } from 'react';
import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import {
  useActivateWorkspaceMutation,
  useDeactivateWorkspaceMutation,
  useUpdateWorkspaceMutation,
  useUpdateWorkspaceSettingsMutation,
  useWorkspaceDetailQuery,
} from '../hooks';

export interface WorkspaceSettingsPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function WorkspaceSettingsPage({ workspaceId, onNavigate }: WorkspaceSettingsPageProps) {
  const detailQuery = useWorkspaceDetailQuery(workspaceId);
  const updateWsMutation = useUpdateWorkspaceMutation(workspaceId);
  const updateSettingsMutation = useUpdateWorkspaceSettingsMutation(workspaceId);
  const deactivateMutation = useDeactivateWorkspaceMutation(workspaceId);
  const activateMutation = useActivateWorkspaceMutation(workspaceId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [allowMemberInvites, setAllowMemberInvites] = useState(false);

  useEffect(() => {
    if (detailQuery.data) {
      setName(detailQuery.data.name);
      setDescription(detailQuery.data.description ?? '');
      setTimezone(detailQuery.data.settings?.timezone ?? 'UTC');
      setAllowMemberInvites(detailQuery.data.settings?.allowMemberInvites ?? false);
    }
  }, [detailQuery.data]);

  if (detailQuery.isLoading) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <LoadingState label="Loading workspace settings..." />
      </main>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <ErrorState
          title="Unable to load workspace settings"
          message={
            detailQuery.isError ? getErrorMessage(detailQuery.error) : 'Workspace unavailable.'
          }
          onRetry={() => onNavigate('/workspaces')}
        />
      </main>
    );
  }

  const ws = detailQuery.data;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateWsMutation.mutateAsync({ name, description: description || null });
      await updateSettingsMutation.mutateAsync({ timezone, allowMemberInvites });
    } catch {
      // Displayed via mutation error state
    }
  };

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6 text-slate-900">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Workspace Settings</h1>
        <button
          type="button"
          onClick={() => onNavigate(`/workspaces/${workspaceId}`)}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back
        </button>
      </div>

      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label htmlFor="settings-name" className="block text-sm font-medium text-slate-700">
            Workspace Name
          </label>
          <input
            id="settings-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="settings-desc" className="block text-sm font-medium text-slate-700">
            Description
          </label>
          <textarea
            id="settings-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="settings-tz" className="block text-sm font-medium text-slate-700">
            Timezone
          </label>
          <input
            id="settings-tz"
            type="text"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={allowMemberInvites}
            onChange={(e) => setAllowMemberInvites(e.target.checked)}
          />
          Allow standard members to invite collaborators
        </label>

        {(updateWsMutation.isError || updateSettingsMutation.isError) && (
          <p className="text-sm text-rose-600">
            {getErrorMessage(updateWsMutation.error ?? updateSettingsMutation.error)}
          </p>
        )}

        <button
          type="submit"
          disabled={updateWsMutation.isPending || updateSettingsMutation.isPending}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          Save Changes
        </button>
      </form>

      <Can permission="workspace:delete" scopeType="workspace" scopeId={workspaceId}>
        <section className="rounded-xl border border-rose-200 bg-rose-50 p-5">
          <h2 className="text-sm font-semibold text-rose-900">Workspace Lifecycle</h2>
          <p className="mt-1 text-xs text-rose-800">
            Deactivating a workspace blocks member access while preserving audit history.
          </p>
          <div className="mt-3">
            {ws.status === 'active' ? (
              <button
                type="button"
                disabled={deactivateMutation.isPending}
                onClick={() => void deactivateMutation.mutateAsync()}
                className="rounded-md bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800"
              >
                Deactivate Workspace
              </button>
            ) : (
              <button
                type="button"
                disabled={activateMutation.isPending}
                onClick={() => void activateMutation.mutateAsync()}
                className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Reactivate Workspace
              </button>
            )}
          </div>
        </section>
      </Can>
    </main>
  );
}
