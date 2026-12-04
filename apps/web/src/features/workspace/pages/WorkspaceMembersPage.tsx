import { useState } from 'react';
import { LogOut, Users } from 'lucide-react';
import type { WorkspaceMembershipDto } from '@bitone/types';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
  UserAvatar,
  type DataTableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useAuthStore } from '../../../stores/auth.store';
import { Can } from '../../rbac/components/Can';
import {
  useLeaveWorkspaceMutation,
  useRemoveMemberMutation,
  useUpdateMembershipStatusMutation,
  useWorkspaceDetailQuery,
  useWorkspaceMembersQuery,
} from '../hooks';

export interface WorkspaceMembersPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function WorkspaceMembersPage({ workspaceId, onNavigate }: WorkspaceMembersPageProps) {
  const currentUser = useAuthStore((s) => s.user);
  const detailQuery = useWorkspaceDetailQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const statusMutation = useUpdateMembershipStatusMutation(workspaceId);
  const removeMutation = useRemoveMemberMutation(workspaceId);
  const leaveMutation = useLeaveWorkspaceMutation(workspaceId);

  const [memberToRemove, setMemberToRemove] = useState<WorkspaceMembershipDto | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  if (membersQuery.isLoading) {
    return <LoadingState label="Loading members..." />;
  }

  if (membersQuery.isError || !membersQuery.data) {
    return (
      <ErrorState
        title="Unable to load members"
        message={membersQuery.isError ? getErrorMessage(membersQuery.error) : 'Access denied.'}
        onRetry={() => onNavigate(`/workspaces/${workspaceId}`)}
      />
    );
  }

  const handleLeave = async () => {
    try {
      await leaveMutation.mutateAsync();
      setConfirmLeave(false);
      onNavigate('/workspaces');
    } catch {
      // Displayed via leaveMutation.isError
    }
  };

  const columns: DataTableColumn<WorkspaceMembershipDto>[] = [
    {
      key: 'member',
      header: 'Member',
      render: (m) => (
        <div className="flex items-center gap-3">
          <UserAvatar name={m.displayName} size="sm" />
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/people/${m.id}`)}
              className="font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline cursor-pointer text-left"
            >
              {m.displayName}
            </button>
            <p className="text-xs text-[var(--text-muted)] truncate">{m.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'roles',
      header: 'Roles',
      hideOnMobile: true,
      render: (m) =>
        m.roles.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {m.roles.map((r) => (
              <Badge key={r.assignmentId} variant="neutral">
                {r.roleName}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">No roles</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => <StatusBadge status={m.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (m) =>
        m.userId !== currentUser?.id ? (
          <Can permission="workspace:manage_members" scopeType="workspace" scopeId={workspaceId}>
            <div className="inline-flex items-center justify-end gap-1.5">
              {m.status === 'active' ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={statusMutation.isPending}
                  onClick={() =>
                    void statusMutation.mutateAsync({
                      membershipId: m.id,
                      input: { status: 'suspended' },
                    })
                  }
                >
                  Suspend
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={statusMutation.isPending}
                  onClick={() =>
                    void statusMutation.mutateAsync({
                      membershipId: m.id,
                      input: { status: 'active' },
                    })
                  }
                >
                  Reactivate
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)]"
                onClick={() => setMemberToRemove(m)}
              >
                Remove
              </Button>
            </div>
          </Can>
        ) : (
          <Badge variant="brand">You</Badge>
        ),
    },
  ];

  const workspaceName = detailQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Members"
        description="Manage workspace memberships and view assigned workspace roles."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Members' },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Users className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/people`)}
            >
              People Directory
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              className="text-[var(--status-danger-fg)] border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)]"
              onClick={() => setConfirmLeave(true)}
            >
              Leave Workspace
            </Button>
          </>
        }
      />

      {(statusMutation.isError || removeMutation.isError || leaveMutation.isError) && (
        <ErrorState
          title="Action failed"
          message={getErrorMessage(
            statusMutation.error ?? removeMutation.error ?? leaveMutation.error,
          )}
        />
      )}

      <DataTable
        columns={columns}
        data={membersQuery.data}
        rowKey={(m) => m.id}
        emptyTitle="No members found"
        emptyDescription="This workspace has no members yet."
      />

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title="Remove Workspace Member"
        description={`Remove ${memberToRemove?.displayName ?? 'this member'} from the workspace? Their group memberships and active access will be revoked.`}
        confirmLabel="Remove Member"
        loading={removeMutation.isPending}
        onCancel={() => setMemberToRemove(null)}
        onConfirm={() => {
          if (!memberToRemove) return;
          void removeMutation.mutateAsync(memberToRemove.id).then(() => setMemberToRemove(null));
        }}
      />

      <ConfirmDialog
        open={confirmLeave}
        title="Leave Workspace"
        description={`Are you sure you want to leave ${workspaceName}? You will lose access unless re-invited.`}
        confirmLabel="Leave Workspace"
        loading={leaveMutation.isPending}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => void handleLeave()}
      />
    </div>
  );
}
