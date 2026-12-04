import { useState } from 'react';
import {
  Button,
  FieldLabel,
  FormSection,
  Input,
  PageHeader,
} from '../../../components/ui';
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
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader
        title="Workspace Invitation"
        description="Accept or reject an invitation issued to your account email address."
        breadcrumbs={[
          { label: 'Workspaces', onClick: () => onNavigate('/workspaces') },
          { label: 'Accept Invitation' },
        ]}
      />

      <FormSection title="Invitation Token">
        <form onSubmit={(e) => void handleAccept(e)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="invite-token" required>
              Invitation Token
            </FieldLabel>
            <Input
              id="invite-token"
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste invitation token"
              className="mt-1.5"
            />
          </div>

          {(acceptMutation.isError || rejectMutation.isError) && (
            <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
              {getErrorMessage(acceptMutation.error ?? rejectMutation.error)}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="submit"
              disabled={!token.trim()}
              loading={acceptMutation.isPending}
            >
              {acceptMutation.isPending ? 'Accepting...' : 'Accept Invitation'}
            </Button>
            <Button
              variant="outline"
              disabled={!token.trim()}
              loading={rejectMutation.isPending}
              onClick={() => void handleReject()}
              className="text-[var(--status-danger-fg)] border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)]"
            >
              Reject
            </Button>
            <Button variant="ghost" onClick={() => onNavigate('/workspaces')}>
              Cancel
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
