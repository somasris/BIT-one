import { ArrowRight, Building2, Mail, Plus, Users } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../../components/ui';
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
      <div className="space-y-4">
        <LoadingState label="Loading workspaces..." />
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (workspacesQuery.isError) {
    return (
      <ErrorState
        title="Unable to load workspaces"
        message={getErrorMessage(workspacesQuery.error)}
        onRetry={() => void workspacesQuery.refetch()}
      />
    );
  }

  const workspaces = workspacesQuery.data ?? [];
  const pendingInvitations = myInvitationsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspaces"
        description="Select an active workspace or create a new coordination space."
        breadcrumbs={[
          { label: 'Home', onClick: () => onNavigate('/') },
          { label: 'Workspaces' },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Mail className="h-3.5 w-3.5" />}
              onClick={() => onNavigate('/invitations/accept')}
            >
              Accept Invitation
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => onNavigate('/workspaces/new')}
            >
              New Workspace
            </Button>
          </>
        }
      />

      {pendingInvitations.length > 0 && (
        <section className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4">
          <h2 className="text-sm font-semibold text-[var(--status-warning-fg)]">
            Pending Workspace Invitations ({pendingInvitations.length})
          </h2>
          <p className="mt-0.5 text-xs text-[var(--status-warning-fg)]/90">
            Check your invitation email link or open the invitation acceptance page to join.
          </p>
          <ul className="mt-3 space-y-2">
            {pendingInvitations.map((inv) => (
              <li
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
              >
                <div>
                  <span className="font-medium text-[var(--text-primary)]">
                    {inv.workspaceName}
                  </span>{' '}
                  <span className="text-xs text-[var(--text-secondary)]">({inv.roleName})</span>
                </div>
                <Button size="sm" onClick={() => onNavigate('/invitations/accept')}>
                  Enter Token
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {acceptMutation.isError && (
        <ErrorState title="Invitation error" message={getErrorMessage(acceptMutation.error)} />
      )}
      {switchMutation.isError && (
        <ErrorState title="Switch failed" message={getErrorMessage(switchMutation.error)} />
      )}

      {workspaces.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No workspaces yet"
          description="You are not a member of any workspace yet. Create a workspace or accept an invitation to get started."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => onNavigate('/workspaces/new')}>Create Workspace</Button>
              <Button variant="outline" onClick={() => onNavigate('/invitations/accept')}>
                Accept Invitation
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((ws) => {
            const isActive = ws.id === activeWorkspaceId;
            return (
              <Card
                key={ws.id}
                className={`flex flex-col justify-between transition-colors ${
                  isActive ? 'ring-1 ring-[var(--brand-primary)] border-[var(--brand-primary)]' : ''
                }`}
              >
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
                        {ws.name}
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">/{ws.slug}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isActive ? <Badge variant="brand">Active</Badge> : null}
                      <StatusBadge status={ws.status} />
                    </div>
                  </div>
                  {ws.description ? (
                    <p className="mt-2.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                      {ws.description}
                    </p>
                  ) : (
                    <p className="mt-2.5 text-xs italic text-[var(--text-muted)]">
                      No description provided
                    </p>
                  )}
                </CardContent>

                <CardFooter>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    {ws.memberCount} {ws.memberCount === 1 ? 'member' : 'members'}
                  </span>
                  <Button
                    size="sm"
                    variant={isActive ? 'primary' : 'outline'}
                    loading={switchMutation.isPending}
                    rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    onClick={() => void handleOpenWorkspace(ws.id)}
                  >
                    Open
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
