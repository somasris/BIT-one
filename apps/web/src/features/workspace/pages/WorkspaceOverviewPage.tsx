import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { WorkspaceSwitcher } from '../components/WorkspaceSwitcher';
import { useWorkspaceDetailQuery } from '../hooks';

export interface WorkspaceOverviewPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function WorkspaceOverviewPage({ workspaceId, onNavigate }: WorkspaceOverviewPageProps) {
  const detailQuery = useWorkspaceDetailQuery(workspaceId);

  if (detailQuery.isLoading) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <LoadingState label="Loading workspace..." />
      </main>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <ErrorState
          title="Workspace access denied or unavailable"
          message={
            detailQuery.isError
              ? getErrorMessage(detailQuery.error)
              : 'You do not have access to this workspace.'
          }
          onRetry={() => onNavigate('/workspaces')}
        />
      </main>
    );
  }

  const ws = detailQuery.data;

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            /{ws.slug}
          </p>
          <h1 className="mt-1 text-2xl font-bold">{ws.name}</h1>
          {ws.description && <p className="mt-1 text-sm text-slate-600">{ws.description}</p>}
          <p className="mt-2 text-xs text-slate-500">
            Status: <span className="font-semibold">{ws.status}</span> · {ws.memberCount} active
            members · Timezone: {ws.settings?.timezone ?? 'UTC'}
          </p>
        </div>
        <WorkspaceSwitcher onNavigate={onNavigate} />
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/workspaces')}
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          All Workspaces
        </button>
        <button
          type="button"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/people`)}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          People
        </button>
        <button
          type="button"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Groups
        </button>
        <button
          type="button"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities`)}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Responsibilities
        </button>
        <button
          type="button"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/members`)}
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Members
        </button>
        <Can permission="workspace:manage_members" scopeType="workspace" scopeId={workspaceId}>
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/invitations`)}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Invitations
          </button>
        </Can>
        <Can permission="workspace:update" scopeType="workspace" scopeId={workspaceId}>
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/settings`)}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Workspace Settings
          </button>
        </Can>
      </div>
    </main>
  );
}
