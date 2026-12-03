import { useState } from 'react';
import { getErrorMessage } from '../../../lib/api-client';
import { useAcceptInvitationMutation, useRejectInvitationMutation } from '../hooks';

export interface AcceptInvitationPageProps {
  onNavigate: (path: string) => void;
}

function getInitialToken(): string {
  try {
    return new URLSearchParams(window.location.search).get('token') ?? '';
  } catch {
    return '';
  }
}

export function AcceptInvitationPage({ onNavigate }: AcceptInvitationPageProps) {
  const [token, setToken] = useState(getInitialToken);
  const acceptMutation = useAcceptInvitationMutation();
  const rejectMutation = useRejectInvitationMutation();

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { workspace } = await acceptMutation.mutateAsync(token.trim());
      onNavigate(`/workspaces/${workspace.id}`);
    } catch {
      // Displayed via acceptMutation.isError
    }
  };

  const handleReject = async () => {
    try {
      await rejectMutation.mutateAsync(token.trim());
      onNavigate('/workspaces');
    } catch {
      // Displayed via rejectMutation.isError
    }
  };

  return (
    <main className="mx-auto max-w-md p-6 text-slate-900">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">Workspace Invitation</h1>
        <p className="mt-1 text-sm text-slate-600">
          Accept or reject an invitation issued to your account email address.
        </p>

        <form onSubmit={(e) => void handleAccept(e)} className="mt-4 space-y-4">
          <div>
            <label htmlFor="invite-token" className="block text-sm font-medium text-slate-700">
              Invitation Token
            </label>
            <input
              id="invite-token"
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste invitation token"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {(acceptMutation.isError || rejectMutation.isError) && (
            <p className="text-sm text-rose-600">
              {getErrorMessage(acceptMutation.error ?? rejectMutation.error)}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={!token.trim() || acceptMutation.isPending}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {acceptMutation.isPending ? 'Accepting...' : 'Accept Invitation'}
            </button>
            <button
              type="button"
              disabled={!token.trim() || rejectMutation.isPending}
              onClick={() => void handleReject()}
              className="rounded-md border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/workspaces')}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
