import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { useWorkspaceStore } from '../../../stores/workspace.store';
import {
  useAcceptInvitationMutation,
  useMyInvitationsQuery,
  useSwitchWorkspaceMutation,
  useWorkspacesQuery,
} from '../hooks';

export interface WorkspacesPageProps {
  onNavigate: (path: string) => void;
}

export function WorkspacesPage({ onNavigate }: WorkspacesPageProps) {
  const workspacesQuery = useWorkspacesQuery(true);
  const myInvitationsQuery = useMyInvitationsQuery();
  const switchMutation = useSwitchWorkspaceMutation();
  const acceptMutation = useAcceptInvitationMutation();
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);

  const handleOpenWorkspace = async (workspaceId: string) => {
    try {
      await switchMutation.mutateAsync(workspaceId);
      onNavigate(`/workspaces/${workspaceId}`);
    } catch {
      // Displayed via switchMutation.isError
    }
  };

  if (workspacesQuery.isLoading) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <LoadingState label="Loading workspaces..." />
      </main>
    );
  }

  if (workspacesQuery.isError) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <ErrorState
          title="Unable to load workspaces"
          message={getErrorMessage(workspacesQuery.error)}
          onRetry={() => void workspacesQuery.refetch()}
        />
      </main>
    );
  }

  const workspaces = workspacesQuery.data ?? [];
  const pendingInvitations = myInvitationsQuery.data ?? [];

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workspaces</h1>
          <p className="text-sm text-slate-600">
            Select an active workspace or create a new coordination space.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/workspaces/new')}
            className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            New Workspace
          </button>
        </div>
      </div>

      {pendingInvitations.length > 0 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="text-sm font-semibold text-amber-900">
            Pending Workspace Invitations ({pendingInvitations.length})
          </h2>
          <p className="mt-1 text-xs text-amber-800">
            Check your invitation email link or open the invitation acceptance page to join.
          </p>
          <ul className="mt-3 space-y-2">
            {pendingInvitations.map((inv) => (
              <li
                key={inv.id}
                className="flex items-center justify-between rounded-md border border-amber-200 bg-white px-3 py-2 text-sm"
              >
                <div>
                  <span className="font-medium">{inv.workspaceName}</span>{' '}
                  <span className="text-xs text-slate-500">({inv.roleName})</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/invitations/accept')}
                  className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Enter Token
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {acceptMutation.isError && (
        <p className="text-sm text-rose-600">{getErrorMessage(acceptMutation.error)}</p>
      )}
      {switchMutation.isError && (
        <p className="text-sm text-rose-600">{getErrorMessage(switchMutation.error)}</p>
      )}

      {workspaces.length === 0 ? (
        <EmptyState
          title="No workspaces yet"
          description="You are not a member of any workspace yet. Create a workspace or accept an invitation to get started."
          action={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onNavigate('/workspaces/new')}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Create Workspace
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/invitations/accept')}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Accept Invitation
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {workspaces.map((ws) => {
            const isActive = ws.id === activeWorkspaceId;
            return (
              <div
                key={ws.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold">{ws.name}</h2>
                      <p className="text-xs text-slate-500">/{ws.slug}</p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        ws.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {ws.status}
                    </span>
                  </div>
                  {ws.description && (
                    <p className="mt-2 text-sm text-slate-600">{ws.description}</p>
                  )}
                  <p className="mt-3 text-xs text-slate-500">{ws.memberCount} active members</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs font-medium text-slate-500">
                    {isActive ? 'Current workspace' : 'Available'}
                  </span>
                  <button
                    type="button"
                    disabled={switchMutation.isPending || ws.status !== 'active'}
                    onClick={() => void handleOpenWorkspace(ws.id)}
                    className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {isActive ? 'Open Overview' : 'Switch & Open'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
