import {
  ArrowRight,
  Briefcase,
  FolderKanban,
  Globe,
  Layers,
  Lock,
  Mail,
  Plus,
  Settings,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingSkeleton,
  LoadingState,
  PageHeader,
  StatCard,
  StatusBadge,
  UserAvatar,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useAuthStore } from '../../../stores/auth.store';
import { useGroupsDirectoryQuery, usePeopleDirectoryQuery } from '../../people-groups/hooks';
import { Can } from '../../rbac/components/Can';
import { useHasPermission } from '../../rbac/hooks';
import { useResponsibilitiesQuery } from '../../responsibilities/hooks';
import { useWorkspaceDetailQuery } from '../hooks';

export interface WorkspaceOverviewPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function WorkspaceOverviewPage({ workspaceId, onNavigate }: WorkspaceOverviewPageProps) {
  const user = useAuthStore((s) => s.user);
  const detailQuery = useWorkspaceDetailQuery(workspaceId);

  const canReadPeople = useHasPermission('user:read', 'workspace', workspaceId);
  const canReadGroups = useHasPermission('group:read', 'workspace', workspaceId);
  const canReadResponsibilities = useHasPermission('responsibility:read', 'workspace', workspaceId);

  const peopleQuery = usePeopleDirectoryQuery(workspaceId, {
    status: 'active',
    sortBy: 'joinedAt',
    sortOrder: 'desc',
    page: 1,
    limit: 5,
  });

  const groupsQuery = useGroupsDirectoryQuery(workspaceId, {
    status: 'active',
    page: 1,
    limit: 6,
  });

  const publicGroupsQuery = useGroupsDirectoryQuery(workspaceId, {
    status: 'active',
    visibility: 'public',
    page: 1,
    limit: 1,
  });

  const responsibilitiesQuery = useResponsibilitiesQuery(workspaceId, {
    status: 'active',
    page: 1,
    limit: 6,
  });

  const unassignedRespQuery = useResponsibilitiesQuery(workspaceId, {
    status: 'active',
    unassignedOnly: true,
    page: 1,
    limit: 1,
  });

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-6">
        <LoadingState label="Loading workspace dashboard..." />
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Workspace access denied or unavailable"
        message={
          detailQuery.isError
            ? getErrorMessage(detailQuery.error)
            : 'You do not have access to this workspace.'
        }
        onRetry={() => onNavigate('/workspaces')}
      />
    );
  }

  const ws = detailQuery.data;
  const activeMembersTotal = peopleQuery.data?.meta.total ?? ws.memberCount;
  const activeGroupsTotal = groupsQuery.data?.meta.total ?? 0;
  const publicGroupsTotal = publicGroupsQuery.data?.meta.total ?? 0;
  const privateGroupsTotal = Math.max(0, activeGroupsTotal - publicGroupsTotal);
  const activeRespTotal = responsibilitiesQuery.data?.pagination.total ?? 0;
  const unassignedRespTotal = unassignedRespQuery.data?.pagination.total ?? 0;

  const recentPeople = peopleQuery.data?.items ?? [];
  const activeGroups = groupsQuery.data?.items ?? [];
  const activeResponsibilities = responsibilitiesQuery.data?.items ?? [];
  const inChargeResponsibilities = activeResponsibilities.filter((r) => r.inCharge !== null);

  return (
    <div className="space-y-6">
      {/* A. Welcome Header */}
      <PageHeader
        title={`Welcome back${user?.displayName ? `, ${user.displayName}` : ''}`}
        description={
          ws.description ||
          `Coordinating people, groups, and operational responsibilities in ${ws.name}.`
        }
        badges={
          <>
            <Badge variant="brand">/{ws.slug}</Badge>
            <StatusBadge status={ws.status} />
            <Badge variant="neutral">{ws.settings?.timezone ?? 'UTC'}</Badge>
          </>
        }
        actions={
          <>
            <Can permission="workspace:manage_members" scopeType="workspace" scopeId={workspaceId}>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Mail className="h-3.5 w-3.5" />}
                onClick={() => onNavigate(`/workspaces/${workspaceId}/invitations`)}
              >
                Invite Member
              </Button>
            </Can>
            <Can permission="group:create" scopeType="workspace" scopeId={workspaceId}>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/new`)}
              >
                Create Group
              </Button>
            </Can>
            <Can permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities/new`)}
              >
                Create Responsibility
              </Button>
            </Can>
          </>
        }
      />

      {/* B. Overview Statistics (real API data only) */}
      <section
        aria-label="Workspace statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Active Members"
          value={activeMembersTotal}
          helper={`${ws.memberCount} total active in workspace`}
          icon={<Users className="h-4 w-4" />}
          accent="brand"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/people`)}
        />
        <StatCard
          label="Active Groups"
          value={groupsQuery.isLoading ? '—' : activeGroupsTotal}
          helper={
            groupsQuery.isLoading
              ? 'Loading groups...'
              : `${publicGroupsTotal} public · ${privateGroupsTotal} private`
          }
          icon={<FolderKanban className="h-4 w-4" />}
          accent="info"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
        />
        <StatCard
          label="Active Responsibilities"
          value={responsibilitiesQuery.isLoading ? '—' : activeRespTotal}
          helper={
            responsibilitiesQuery.isLoading
              ? 'Loading responsibilities...'
              : `${inChargeResponsibilities.length} with In-Charge lead`
          }
          icon={<Briefcase className="h-4 w-4" />}
          accent="success"
          onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities`)}
        />
        <StatCard
          label="Unassigned Responsibilities"
          value={unassignedRespQuery.isLoading ? '—' : unassignedRespTotal}
          helper={
            unassignedRespTotal > 0 ? 'Needs owner assignment' : 'All responsibilities covered'
          }
          icon={<ShieldAlert className="h-4 w-4" />}
          accent={unassignedRespTotal > 0 ? 'warning' : 'neutral'}
          onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities`)}
        />
      </section>

      {/* Main Dashboard Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* C. People Overview */}
        <Card className="flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>People Overview</CardTitle>
              <CardDescription>Recently joined workspace members</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/people`)}
            >
              View all
            </Button>
          </CardHeader>
          <CardContent className="flex-1">
            {peopleQuery.isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : !canReadPeople && peopleQuery.isError ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                People directory is restricted for your role.
              </p>
            ) : recentPeople.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                No active members found.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentPeople.map((person) => (
                  <button
                    key={person.membershipId}
                    type="button"
                    onClick={() =>
                      onNavigate(`/workspaces/${workspaceId}/people/${person.membershipId}`)
                    }
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-hover)]/50 rounded-lg px-1.5 -mx-1.5 cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserAvatar name={person.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                          {person.displayName}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {person.jobTitle || person.department || person.email}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                      {person.groupCount} {person.groupCount === 1 ? 'group' : 'groups'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* D. Groups Overview */}
        <Card className="flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Groups Overview</CardTitle>
              <CardDescription>
                {publicGroupsTotal} public · {privateGroupsTotal} private active groups
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
            >
              View all
            </Button>
          </CardHeader>
          <CardContent className="flex-1">
            {groupsQuery.isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : !canReadGroups && groupsQuery.isError ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                Groups directory is restricted for your role.
              </p>
            ) : activeGroups.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-xs text-[var(--text-muted)]">No active groups yet.</p>
                <Can permission="group:create" scopeType="workspace" scopeId={workspaceId}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/new`)}
                  >
                    Create First Group
                  </Button>
                </Can>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {activeGroups.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/${group.id}`)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-hover)]/50 rounded-lg px-1.5 -mx-1.5 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {group.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'} ·{' '}
                        {group.leaderCount} {group.leaderCount === 1 ? 'leader' : 'leaders'}
                      </p>
                    </div>
                    <Badge variant={group.visibility === 'public' ? 'info' : 'warning'}>
                      {group.visibility === 'public' ? (
                        <Globe className="h-3 w-3" />
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                      {group.visibility}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* E. Responsibilities Overview */}
        <Card className="flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Responsibilities</CardTitle>
              <CardDescription>Operational ownership &amp; In-Charge leads</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities`)}
            >
              View all
            </Button>
          </CardHeader>
          <CardContent className="flex-1">
            {responsibilitiesQuery.isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : !canReadResponsibilities && responsibilitiesQuery.isError ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                Responsibilities are restricted for your role.
              </p>
            ) : activeResponsibilities.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-xs text-[var(--text-muted)]">No active responsibilities yet.</p>
                <Can permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities/new`)}
                  >
                    Create Responsibility
                  </Button>
                </Can>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {activeResponsibilities.map((resp) => (
                  <button
                    key={resp.id}
                    type="button"
                    onClick={() =>
                      onNavigate(`/workspaces/${workspaceId}/responsibilities/${resp.id}`)
                    }
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-hover)]/50 rounded-lg px-1.5 -mx-1.5 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {resp.name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                        {resp.inCharge
                          ? `In-Charge: ${resp.inCharge.displayName}`
                          : 'No In-Charge assigned'}{' '}
                        · {resp.activeAssigneeCount} assigned
                      </p>
                    </div>
                    <Badge variant={resp.scopeType === 'group' ? 'brand' : 'neutral'}>
                      {resp.scopeType}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* G. Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>
            Jump directly to common workspace coordination and administration tasks
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/people`)}
              className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-3 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--brand-soft)] text-[var(--brand-soft-fg)]">
                <Users className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)]">People Directory</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Browse members &amp; profiles
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/projects`)}
              className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-3 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--brand-soft)] text-[var(--brand-soft-fg)]">
                <Layers className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)]">Projects</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  View &amp; manage workspace projects
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/members`)}
              className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-3 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--status-info-bg)] text-[var(--status-info-fg)]">
                <UserCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Workspace Members
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Manage membership lifecycle
                </p>
              </div>
            </button>

            <Can permission="workspace:manage_members" scopeType="workspace" scopeId={workspaceId}>
              <button
                type="button"
                onClick={() => onNavigate(`/workspaces/${workspaceId}/invitations`)}
                className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-3 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--status-success-bg)] text-[var(--status-success-fg)]">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">Invitations</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    Invite people to workspace
                  </p>
                </div>
              </button>
            </Can>

            <Can permission="workspace:update" scopeType="workspace" scopeId={workspaceId}>
              <button
                type="button"
                onClick={() => onNavigate(`/workspaces/${workspaceId}/settings`)}
                className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-3 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                  <Settings className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Workspace Settings
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    Timezone, profile &amp; status
                  </p>
                </div>
              </button>
            </Can>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
