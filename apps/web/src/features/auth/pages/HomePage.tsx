import {
  ArrowRight,
  Building2,
  KeyRound,
  LogOut,
  Plus,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  StatusBadge,
  UserAvatar,
} from '../../../components/ui';
import { useAuthStore } from '../../../stores/auth.store';
import { useWorkspaceStore } from '../../../stores/workspace.store';
import { Can } from '../../rbac/components/Can';
import { useEffectivePermissionsQuery } from '../../rbac/hooks';
import { WorkspaceSwitcher } from '../../workspace/components/WorkspaceSwitcher';
import { useWorkspacesQuery } from '../../workspace/hooks';
import { useLogoutMutation } from '../hooks';

export interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const user = useAuthStore((s) => s.user);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const clearWorkspaceContext = useWorkspaceStore((s) => s.clearWorkspaceContext);
  const logoutMutation = useLogoutMutation();
  const effectiveQuery = useEffectivePermissionsQuery();
  const workspacesQuery = useWorkspacesQuery();

  const handleLogout = async () => {
    clearWorkspaceContext();
    await logoutMutation.mutateAsync();
    onNavigate('/login');
  };

  const permissionCount = effectiveQuery.data?.permissions.length ?? 0;
  const workspaces = workspacesQuery.data ?? [];
  const targetWorkspaceId =
    activeWorkspaceId && workspaces.some((w) => w.id === activeWorkspaceId)
      ? activeWorkspaceId
      : workspaces[0]?.id ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.displayName ?? 'there'}`}
        description="Select a workspace to coordinate people, groups, and operational responsibilities."
        badges={
          <StatusBadge status="active" label="Authenticated" />
        }
        actions={
          <>
            {targetWorkspaceId ? (
              <Button
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={() => onNavigate(`/workspaces/${targetWorkspaceId}`)}
              >
                Open Workspace Dashboard
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onNavigate('/workspaces/new')}
              >
                Create Workspace
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              loading={logoutMutation.isPending}
              onClick={handleLogout}
            >
              {logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Account Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Your Session</CardTitle>
            <CardDescription>Signed-in identity and platform permissions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <UserAvatar name={user?.displayName ?? 'User'} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {user?.displayName}
                </p>
                <p className="truncate text-xs text-[var(--text-secondary)]">{user?.email}</p>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 px-3 py-2.5 text-xs text-[var(--text-secondary)]">
              {effectiveQuery.isError ? (
                <span className="text-[var(--status-danger-fg)]">
                  Unable to load permissions.
                </span>
              ) : (
                <>
                  Active platform permissions:{' '}
                  <strong className="text-[var(--text-primary)]">{permissionCount}</strong>
                </>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-secondary)]">Active Workspace</p>
              <WorkspaceSwitcher onNavigate={onNavigate} />
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => onNavigate('/account')}
            >
              Account &amp; Sessions
            </Button>
          </CardContent>
        </Card>

        {/* Workspaces Quick Launcher */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Your Workspaces</CardTitle>
              <CardDescription>Jump into any workspace you belong to</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate('/workspaces')}
            >
              Workspaces
            </Button>
          </CardHeader>
          <CardContent>
            {workspaces.length === 0 ? (
              <div className="py-6 text-center">
                <Building2 className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
                <p className="mt-2 text-xs font-medium text-[var(--text-primary)]">
                  No workspaces yet
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Create your first workspace or accept an invitation.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {workspaces.slice(0, 4).map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => onNavigate(`/workspaces/${ws.id}`)}
                    className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-3.5 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {ws.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">/{ws.slug}</p>
                      </div>
                      <StatusBadge status={ws.status} />
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span>{ws.memberCount} members</span>
                      <Badge variant="neutral">Open</Badge>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Platform Administration (RBAC-gated) */}
      <Can anyOf={['role:read', 'permission:read', 'role:assign']}>
        <Card>
          <CardHeader>
            <CardTitle>Platform Administration</CardTitle>
            <CardDescription>RBAC roles, permission registry, and access assignments</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2.5">
              <Can anyOf={['role:read', 'permission:read']}>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                  onClick={() => onNavigate('/roles')}
                >
                  Roles &amp; Permissions
                </Button>
              </Can>
              <Can permission="permission:read">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<KeyRound className="h-3.5 w-3.5" />}
                  onClick={() => onNavigate('/permissions')}
                >
                  Permission Registry
                </Button>
              </Can>
              <Can permission="role:assign">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<UserCog className="h-3.5 w-3.5" />}
                  onClick={() => onNavigate('/access/assignments')}
                >
                  Role Assignments
                </Button>
              </Can>
            </div>
          </CardContent>
        </Card>
      </Can>
    </div>
  );
}
