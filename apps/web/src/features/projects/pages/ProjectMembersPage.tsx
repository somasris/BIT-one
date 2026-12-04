import { useState } from 'react';
import { LogOut, Plus, Trash2, Users } from 'lucide-react';
import type { ProjectMemberRole } from '@bitone/types';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  Select,
  UserAvatar,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { usePeopleDirectoryQuery } from '../../people-groups/hooks';
import { useHasPermission } from '../../rbac/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import {
  useAddProjectMemberMutation,
  useLeaveProjectMutation,
  useProjectDetailQuery,
  useProjectMembersQuery,
  useRemoveProjectMemberMutation,
  useUpdateProjectMemberRoleMutation,
} from '../hooks';

export interface ProjectMembersPageProps {
  workspaceId: string;
  projectId: string;
  onNavigate: (path: string) => void;
}

export function ProjectMembersPage({
  workspaceId,
  projectId,
  onNavigate,
}: ProjectMembersPageProps) {
  const [statusFilter, setStatusFilter] = useState<'active' | 'removed'>('active');
  const [selectedMembershipId, setSelectedMembershipId] = useState('');
  const [selectedRole, setSelectedRole] = useState<ProjectMemberRole>('member');
  const [actionError, setActionError] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{
    membershipId: string;
    displayName: string;
  } | null>(null);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const projectQuery = useProjectDetailQuery(workspaceId, projectId);
  const membersQuery = useProjectMembersQuery(workspaceId, projectId, {
    status: statusFilter,
    limit: 100,
  });
  const peopleQuery = usePeopleDirectoryQuery(workspaceId, { status: 'active', limit: 100 });

  const addMutation = useAddProjectMemberMutation(workspaceId, projectId);
  const updateRoleMutation = useUpdateProjectMemberRoleMutation(workspaceId, projectId);
  const removeMutation = useRemoveProjectMemberMutation(workspaceId, projectId);
  const leaveMutation = useLeaveProjectMutation(workspaceId, projectId);

  const canManageWorkspaceMembers = useHasPermission(
    'project:manage_members',
    'project',
    projectId,
  );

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

  const canManage =
    !project.isArchived && (project.myProjectRole === 'lead' || canManageWorkspaceMembers);
  const activeMembers = membersQuery.data?.items ?? [];
  const activeMembershipIds = new Set(
    statusFilter === 'active' ? activeMembers.map((m) => m.membershipId) : [],
  );

  const handleAddMember = async () => {
    if (!selectedMembershipId) return;
    setActionError(null);
    try {
      await addMutation.mutateAsync({ membershipId: selectedMembershipId, role: selectedRole });
      setSelectedMembershipId('');
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to add member.'));
    }
  };

  const handleRoleChange = async (membershipId: string, role: ProjectMemberRole) => {
    setActionError(null);
    try {
      await updateRoleMutation.mutateAsync({ membershipId, input: { role } });
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to update role.'));
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setActionError(null);
    try {
      await removeMutation.mutateAsync(removeTarget.membershipId);
      setRemoveTarget(null);
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to remove member.'));
      setRemoveTarget(null);
    }
  };

  const handleLeaveProject = async () => {
    setActionError(null);
    try {
      await leaveMutation.mutateAsync();
      setLeaveConfirmOpen(false);
      onNavigate(`/workspaces/${workspaceId}/projects`);
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to leave project.'));
      setLeaveConfirmOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${project.name} — Members`}
        description="Manage project members, roles (lead, member, viewer), and membership history."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Projects', onClick: () => onNavigate(`/workspaces/${workspaceId}/projects`) },
          {
            label: project.name,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}`),
          },
          { label: 'Members' },
        ]}
        actions={
          project.myProjectRole && !project.isArchived ? (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              onClick={() => setLeaveConfirmOpen(true)}
            >
              Leave Project
            </Button>
          ) : null
        }
      />

      {actionError ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {actionError}
        </div>
      ) : null}

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Add Workspace Member</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Select
              aria-label="Select workspace member"
              value={selectedMembershipId}
              onChange={(e) => setSelectedMembershipId(e.target.value)}
              className="flex-1"
            >
              <option value="">Select active workspace member...</option>
              {(peopleQuery.data?.items ?? [])
                .filter((p) => !activeMembershipIds.has(p.membershipId))
                .map((person) => (
                  <option key={person.membershipId} value={person.membershipId}>
                    {person.displayName} ({person.email})
                  </option>
                ))}
            </Select>
            <Select
              aria-label="Select project role"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as ProjectMemberRole)}
              className="w-full sm:w-36"
            >
              <option value="lead">Lead</option>
              <option value="member">Member</option>
              <option value="viewer">Viewer</option>
            </Select>
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              disabled={!selectedMembershipId || addMutation.isPending}
              onClick={() => void handleAddMember()}
            >
              {addMutation.isPending ? 'Adding...' : 'Add Member'}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>
            {statusFilter === 'active' ? 'Active Members' : 'Removed Membership History'}
          </CardTitle>
          <Select
            aria-label="Filter membership status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'active' | 'removed')}
            className="w-36"
          >
            <option value="active">Active</option>
            <option value="removed">Removed</option>
          </Select>
        </CardHeader>
        <CardContent>
          {membersQuery.isLoading ? (
            <LoadingSkeleton rows={4} />
          ) : !membersQuery.data || membersQuery.data.items.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={`No ${statusFilter} members`}
              description={
                statusFilter === 'active'
                  ? 'Add workspace members to this project.'
                  : 'No members have been removed from this project.'
              }
            />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {membersQuery.data.items.map((m) => {
                const isOwner = project.owner?.membershipId === m.membershipId;
                return (
                  <li
                    key={m.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar name={m.displayName} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {m.displayName}
                          </p>
                          {isOwner ? <Badge variant="info">Owner</Badge> : null}
                          {m.workspaceMembershipStatus === 'suspended' ? (
                            <Badge variant="warning">Workspace Suspended</Badge>
                          ) : null}
                        </div>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {m.email} · Joined {m.joinedAt.slice(0, 10)}
                          {m.removedAt ? ` · Removed ${m.removedAt.slice(0, 10)}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {statusFilter === 'active' && canManage ? (
                        <>
                          <Select
                            aria-label={`Role for ${m.displayName}`}
                            value={m.role}
                            disabled={updateRoleMutation.isPending}
                            onChange={(e) =>
                              void handleRoleChange(
                                m.membershipId,
                                e.target.value as ProjectMemberRole,
                              )
                            }
                            className="w-28"
                          >
                            <option value="lead">Lead</option>
                            <option value="member">Member</option>
                            <option value="viewer">Viewer</option>
                          </Select>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isOwner}
                            title={isOwner ? 'Transfer ownership before removing owner' : 'Remove'}
                            onClick={() =>
                              setRemoveTarget({
                                membershipId: m.membershipId,
                                displayName: m.displayName,
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </>
                      ) : (
                        <Badge variant={m.role === 'lead' ? 'info' : 'neutral'}>{m.role}</Badge>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={() => void handleRemoveMember()}
        title="Remove Project Member?"
        description={`Remove ${removeTarget?.displayName ?? 'this member'} from "${project.name}"? Their active project-scoped responsibility assignments will also be ended.`}
        confirmLabel="Remove"
        variant="danger"
        loading={removeMutation.isPending}
      />

      <ConfirmDialog
        open={leaveConfirmOpen}
        onCancel={() => setLeaveConfirmOpen(false)}
        onConfirm={() => void handleLeaveProject()}
        title="Leave Project?"
        description={`Leave "${project.name}"? Your active project-scoped responsibility assignments will also be ended.`}
        confirmLabel="Leave Project"
        variant="danger"
        loading={leaveMutation.isPending}
      />
    </div>
  );
}
