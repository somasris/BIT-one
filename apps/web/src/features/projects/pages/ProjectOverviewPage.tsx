import { useState } from 'react';
import {
  Briefcase,
  Calendar,
  CheckSquare,
  Edit3,
  Globe,
  Lock,
  Plus,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  Select,
  StatusBadge,
  UserAvatar,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { usePeopleDirectoryQuery } from '../../people-groups/hooks';
import { useHasPermission } from '../../rbac/hooks';
import { useResponsibilitiesQuery } from '../../responsibilities/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import {
  useProjectDetailQuery,
  useProjectMembersQuery,
  useTransferProjectOwnershipMutation,
} from '../hooks';

export interface ProjectOverviewPageProps {
  workspaceId: string;
  projectId: string;
  onNavigate: (path: string) => void;
}

const STATUS_BADGE_MAP: Record<string, 'neutral' | 'success' | 'warning' | 'info'> = {
  planned: 'info',
  active: 'success',
  on_hold: 'warning',
  completed: 'neutral',
};

export function ProjectOverviewPage({
  workspaceId,
  projectId,
  onNavigate,
}: ProjectOverviewPageProps) {
  const [transferTarget, setTransferTarget] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const projectQuery = useProjectDetailQuery(workspaceId, projectId);
  const membersQuery = useProjectMembersQuery(workspaceId, projectId, {
    status: 'active',
    limit: 6,
  });
  const responsibilitiesQuery = useResponsibilitiesQuery(workspaceId, {
    scopeType: 'project',
    scopeId: projectId,
    status: 'active',
    limit: 6,
  });
  const peopleQuery = usePeopleDirectoryQuery(workspaceId, { status: 'active', limit: 100 });
  const transferMutation = useTransferProjectOwnershipMutation(workspaceId, projectId);

  const canProjectUpdate = useHasPermission('project:update', 'project', projectId);
  const canAssignResponsibility = useHasPermission('responsibility:assign', 'project', projectId);

  const workspaceName = wsQuery.data?.name ?? 'Workspace';
  const project = projectQuery.data?.project;

  if (projectQuery.isLoading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (projectQuery.isError || !project) {
    return (
      <ErrorState
        message={getErrorMessage(projectQuery.error, 'Project not found.')}
        onRetry={() => void projectQuery.refetch()}
      />
    );
  }

  const canEdit = !project.isArchived && (project.myProjectRole === 'lead' || canProjectUpdate);
  const canTransfer =
    !project.isArchived &&
    (project.myProjectRole === 'lead' ||
      canProjectUpdate ||
      (project.owner?.membershipId !== undefined &&
        project.owner.membershipId === wsQuery.data?.membershipId));

  const handleTransferOwnership = async () => {
    if (!transferTarget) return;
    setTransferError(null);
    try {
      await transferMutation.mutateAsync({ ownerMembershipId: transferTarget });
      setTransferTarget('');
    } catch (err) {
      setTransferError(getErrorMessage(err, 'Failed to transfer ownership.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={project.description || 'No description provided.'}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Projects', onClick: () => onNavigate(`/workspaces/${workspaceId}/projects`) },
          { label: project.name },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Users className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/members`)}
            >
              Members ({project.memberCount})
            </Button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<CheckSquare className="h-3.5 w-3.5" />}
              onClick={() =>
                onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/tasks`)
              }
            >
              Tasks
            </Button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Calendar className="h-3.5 w-3.5" />}
              onClick={() =>
                onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/timeline`)
              }
            >
              Timeline
            </Button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Briefcase className="h-3.5 w-3.5" />}
              onClick={() =>
                onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/responsibilities`)
              }
            >
              Responsibilities ({project.responsibilityCount})
            </Button>
            {canEdit ? (
              <Button
                size="sm"
                leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                onClick={() => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/edit`)}
              >
                Edit Project
              </Button>
            ) : null}
          </div>
        }
      />

      {project.isArchived ? (
        <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>
            This project is <strong>archived</strong> (archived on{' '}
            {project.archivedAt ? project.archivedAt.slice(0, 10) : 'unknown date'}) and is
            read-only.
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/edit`)}
          >
            Manage Archival
          </Button>
        </div>
      ) : null}

      {/* Metadata & Ownership Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Project Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={STATUS_BADGE_MAP[project.status] ?? 'neutral'}>
                {project.status.replace('_', ' ')}
              </Badge>
              {project.isArchived ? <StatusBadge status="archived" /> : null}
              <Badge variant="neutral">
                <span className="inline-flex items-center gap-1">
                  {project.visibility === 'private' ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <Globe className="h-3 w-3" />
                  )}
                  {project.visibility}
                </span>
              </Badge>
              {project.myProjectRole ? (
                <Badge variant="info">Your Role: {project.myProjectRole}</Badge>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2 border-t border-[var(--border-subtle)]">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Start Date
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--text-primary)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  {project.startDate ?? 'Not set'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Target Completion
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--text-primary)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  {project.targetDate ?? 'Not set'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Completed At
                </p>
                <p className="mt-1 text-sm text-[var(--text-primary)]">
                  {project.completedAt ? project.completedAt.slice(0, 10) : '—'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Project Owner</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {project.owner ? (
              <div className="flex items-center gap-3">
                <UserAvatar name={project.owner.displayName} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {project.owner.displayName}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">{project.owner.email}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">No project owner assigned.</p>
            )}

            {canTransfer ? (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Transfer Ownership
                </p>
                {transferError ? <p className="text-xs text-red-600">{transferError}</p> : null}
                <div className="flex items-center gap-2">
                  <Select
                    aria-label="Select new project owner"
                    value={transferTarget}
                    onChange={(e) => setTransferTarget(e.target.value)}
                    className="flex-1"
                  >
                    <option value="">Select member...</option>
                    {(peopleQuery.data?.items ?? [])
                      .filter((p) => p.membershipId !== project.owner?.membershipId)
                      .map((person) => (
                        <option key={person.membershipId} value={person.membershipId}>
                          {person.displayName}
                        </option>
                      ))}
                  </Select>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!transferTarget || transferMutation.isPending}
                    onClick={() => void handleTransferOwnership()}
                  >
                    Transfer
                  </Button>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Members & Responsibilities */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Project Members ({project.memberCount})</CardTitle>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/members`)}
            >
              Manage
            </Button>
          </CardHeader>
          <CardContent>
            {membersQuery.isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : !membersQuery.data || membersQuery.data.items.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No active members"
                description="Add workspace members to collaborate on this project."
              />
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {membersQuery.data.items.map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar name={m.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                          {m.displayName}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">{m.email}</p>
                      </div>
                    </div>
                    <Badge variant={m.role === 'lead' ? 'info' : 'neutral'}>{m.role}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Project Responsibilities ({project.responsibilityCount})</CardTitle>
            <div className="flex items-center gap-1.5">
              {canAssignResponsibility && !project.isArchived ? (
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() =>
                    onNavigate(
                      `/workspaces/${workspaceId}/responsibilities/new?scopeType=project&scopeId=${projectId}`,
                    )
                  }
                >
                  Add
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/responsibilities`)
                }
              >
                View All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {responsibilitiesQuery.isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : !responsibilitiesQuery.data || responsibilitiesQuery.data.items.length === 0 ? (
              <EmptyState
                icon={<ShieldAlert className="h-5 w-5" />}
                title="No project responsibilities"
                description="Define operational responsibilities and In-Charge leads for this project."
              />
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {responsibilitiesQuery.data.items.map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-2.5 gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/workspaces/${workspaceId}/responsibilities/${r.id}`)
                      }
                      className="text-left min-w-0 cursor-pointer hover:text-[var(--brand-primary)]"
                    >
                      <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {r.name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {r.category} · {r.activeAssigneeCount} assigned
                      </p>
                    </button>
                    {r.inCharge ? (
                      <Badge variant="success">
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="h-3 w-3" />
                          {r.inCharge.displayName}
                        </span>
                      </Badge>
                    ) : (
                      <Badge variant="warning">No In-Charge</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
