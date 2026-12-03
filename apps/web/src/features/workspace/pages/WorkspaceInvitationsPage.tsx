import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  createWorkspaceInvitationSchema,
  type CreateWorkspaceInvitationInput,
} from '@bitone/shared';
import { ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import {
  useCreateInvitationMutation,
  useResendInvitationMutation,
  useRevokeInvitationMutation,
  useWorkspaceInvitationsQuery,
} from '../hooks';

export interface WorkspaceInvitationsPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function WorkspaceInvitationsPage({
  workspaceId,
  onNavigate,
}: WorkspaceInvitationsPageProps) {
  const invitationsQuery = useWorkspaceInvitationsQuery(workspaceId);
  const createMutation = useCreateInvitationMutation(workspaceId);
  const revokeMutation = useRevokeInvitationMutation(workspaceId);
  const resendMutation = useResendInvitationMutation(workspaceId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createWorkspaceInvitationSchema),
    defaultValues: { email: '', expiresInDays: 7 },
  });

  const onSubmit = async (values: CreateWorkspaceInvitationInput) => {
    try {
      await createMutation.mutateAsync(values);
      reset({ email: '', expiresInDays: 7 });
    } catch {
      // Displayed via createMutation.isError
    }
  };

  if (invitationsQuery.isLoading) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <LoadingState label="Loading invitations..." />
      </main>
    );
  }

  if (invitationsQuery.isError || !invitationsQuery.data) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <ErrorState
          title="Unable to load invitations"
          message={
            invitationsQuery.isError ? getErrorMessage(invitationsQuery.error) : 'Access denied.'
          }
          onRetry={() => onNavigate(`/workspaces/${workspaceId}`)}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6 text-slate-900">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Workspace Invitations</h1>
          <p className="text-sm text-slate-600">
            Invite collaborators by email and manage pending invites.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(`/workspaces/${workspaceId}`)}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back
        </button>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="min-w-[240px] flex-1">
          <label htmlFor="invite-email" className="block text-xs font-medium text-slate-700">
            Email Address
          </label>
          <input
            id="invite-email"
            type="email"
            {...register('email')}
            placeholder="colleague@example.com"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
        </div>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {createMutation.isPending ? 'Sending...' : 'Send Invitation'}
        </button>
      </form>

      {createMutation.isError && (
        <p className="text-sm text-rose-600">{getErrorMessage(createMutation.error)}</p>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invitationsQuery.data.map((inv) => (
              <tr key={inv.id}>
                <td className="px-4 py-3 font-medium">{inv.email}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{inv.roleName}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {inv.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {inv.status === 'pending' && (
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => void resendMutation.mutateAsync(inv.id)}
                        className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
                      >
                        Resend
                      </button>
                      <button
                        type="button"
                        onClick={() => void revokeMutation.mutateAsync(inv.id)}
                        className="rounded border border-rose-300 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                      >
                        Revoke
                      </button>
                    </div>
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
