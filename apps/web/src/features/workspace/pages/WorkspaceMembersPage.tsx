import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { useAuthStore } from '../../../stores/auth.store';
import { Can } from '../../rbac/components/Can';
import {
  useLeaveWorkspaceMutation,
  useRemoveMemberMutation,
  useUpdateMembershipStatusMutation,
  useWorkspaceMembersQuery,
} from '../hooks';

export interface WorkspaceMembersPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function WorkspaceMembersPage({ workspaceId, onNavigate }: WorkspaceMembersPageProps) {
  const currentUser = useAuthStore((s) => s.user);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const statusMutation = useUpdateMembershipStatusMutation(workspaceId);
  const removeMutation = useRemoveMemberMutation(workspaceId);
  const leaveMutation = useLeaveWorkspaceMutation(workspaceId);

  if (membersQuery.isLoading) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <LoadingState label="Loading members..." />
      </main>
    );
  }

  if (membersQuery.isError || !membersQuery.data) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <ErrorState
          title="Unable to load members"
          message={membersQuery.isError ? getErrorMessage(membersQuery.error) : 'Access denied.'}
          onRetry={() => onNavigate(`/workspaces/${workspaceId}`)}
        />
      </main>
    );
  }

  const handleLeave = async () => {
    try {
      await leaveMutation.mutateAsync();
      onNavigate('/workspaces');
    } catch {
      // Displayed via leaveMutation.isError
    }
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Workspace Members</h1>
          <p className="text-sm text-slate-600">
            Manage workspace memberships and view assigned workspace roles.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/people`)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            People Directory
          </button>
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}`)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Back
          </button>
          <button
            type="button"
            disabled={leaveMutation.isPending}
            onClick={() => void handleLeave()}
            className="rounded-md border border-rose-300 bg-white px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50"
          >
            Leave Workspace
          </button>
        </div>
      </div>

      {(statusMutation.isError || removeMutation.isError || leaveMutation.isError) && (
        <p className="text-sm text-rose-600">
          {getErrorMessage(statusMutation.error ?? removeMutation.error ?? leaveMutation.error)}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {membersQuery.data.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/workspaces/${workspaceId}/people/${m.id}`)}
                    className="font-medium text-slate-900 hover:underline"
                  >
                    {m.displayName}
                  </button>
                  <div className="text-xs text-slate-500">{m.email}</div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-700">
                  {m.roles.length > 0 ? m.roles.map((r) => r.roleName).join(', ') : 'No roles'}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {m.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {m.userId !== currentUser?.id && (
                    <Can
                      permission="workspace:manage_members"
                      scopeType="workspace"
                      scopeId={workspaceId}
                    >
                      <div className="inline-flex gap-2">
                        {m.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() =>
                              void statusMutation.mutateAsync({
                                membershipId: m.id,
                                input: { status: 'suspended' },
                              })
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void statusMutation.mutateAsync({
                                membershipId: m.id,
                                input: { status: 'active' },
                              })
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
                          >
                            Reactivate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void removeMutation.mutateAsync(m.id)}
                          className="rounded border border-rose-300 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                        >
                          Remove
                        </button>
                      </div>
                    </Can>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
