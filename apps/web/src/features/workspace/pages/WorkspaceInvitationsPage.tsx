import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  createWorkspaceInvitationSchema,
  type CreateWorkspaceInvitationInput,
} from '@bitone/shared';
import type { WorkspaceInvitationDto } from '@bitone/types';
import { MailPlus } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  DataTable,
  ErrorState,
  FieldError,
  FieldLabel,
  FormSection,
  Input,
  LoadingState,
  PageHeader,
  StatusBadge,
  type DataTableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import {
  useCreateInvitationMutation,
  useResendInvitationMutation,
  useRevokeInvitationMutation,
  useWorkspaceDetailQuery,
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
  const detailQuery = useWorkspaceDetailQuery(workspaceId);
  const invitationsQuery = useWorkspaceInvitationsQuery(workspaceId);
  const createMutation = useCreateInvitationMutation(workspaceId);
  const revokeMutation = useRevokeInvitationMutation(workspaceId);
  const resendMutation = useResendInvitationMutation(workspaceId);
  const [inviteToRevoke, setInviteToRevoke] = useState<WorkspaceInvitationDto | null>(null);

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
    return <LoadingState label="Loading invitations..." />;
  }

  if (invitationsQuery.isError || !invitationsQuery.data) {
    return (
      <ErrorState
        title="Unable to load invitations"
        message={
          invitationsQuery.isError ? getErrorMessage(invitationsQuery.error) : 'Access denied.'
        }
        onRetry={() => onNavigate(`/workspaces/${workspaceId}`)}
      />
    );
  }

  const columns: DataTableColumn<WorkspaceInvitationDto>[] = [
    {
      key: 'email',
      header: 'Email',
      render: (inv) => (
        <span className="font-medium text-[var(--text-primary)]">{inv.email}</span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (inv) => (
        <span className="text-xs text-[var(--text-secondary)]">{inv.roleName}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => <StatusBadge status={inv.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (inv) =>
        inv.status === 'pending' ? (
          <div className="inline-flex items-center justify-end gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={resendMutation.isPending}
              onClick={() => void resendMutation.mutateAsync(inv.id)}
            >
              Resend
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)]"
              onClick={() => setInviteToRevoke(inv)}
            >
              Revoke
            </Button>
          </div>
        ) : null,
    },
  ];

  const workspaceName = detailQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Invitations"
        description="Invite collaborators by email and manage pending invites."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Invitations' },
        ]}
      />

      <FormSection title="Send Invitation" description="New collaborators receive an email link to join this workspace.">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <FieldLabel htmlFor="invite-email" required>
              Email Address
            </FieldLabel>
            <Input
              id="invite-email"
              type="email"
              {...register('email')}
              placeholder="colleague@example.com"
              className="mt-1.5"
            />
            <FieldError message={errors.email?.message} />
          </div>
          <Button
            type="submit"
            leftIcon={<MailPlus className="h-3.5 w-3.5" />}
            loading={createMutation.isPending}
          >
            {createMutation.isPending ? 'Sending...' : 'Send Invitation'}
          </Button>
        </form>
        {createMutation.isError && (
          <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
            {getErrorMessage(createMutation.error)}
          </p>
        )}
      </FormSection>

      <DataTable
        columns={columns}
        data={invitationsQuery.data}
        rowKey={(inv) => inv.id}
        emptyTitle="No invitations yet"
        emptyDescription="Send an invitation above to add collaborators to this workspace."
      />

      <ConfirmDialog
        open={Boolean(inviteToRevoke)}
        title="Revoke Invitation"
        description={`Revoke the pending invitation for ${inviteToRevoke?.email ?? ''}?`}
        confirmLabel="Revoke Invitation"
        loading={revokeMutation.isPending}
        onCancel={() => setInviteToRevoke(null)}
        onConfirm={() => {
          if (!inviteToRevoke) return;
          void revokeMutation.mutateAsync(inviteToRevoke.id).then(() => setInviteToRevoke(null));
        }}
      />
    </div>
  );
}
