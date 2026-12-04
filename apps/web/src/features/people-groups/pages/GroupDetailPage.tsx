import { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Briefcase,
  Globe,
  Lock,
  LogOut,
  Pencil,
  UserPlus,
} from 'lucide-react';
import type { GroupMembershipDto } from '@bitone/types';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  DataTable,
  ErrorState,
  FieldLabel,
  FormSection,
  PageHeader,
  SearchInput,
  Select,
  StatusBadge,
  UserAvatar,
  LoadingState,
  type DataTableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { useHasPermission } from '../../rbac/hooks';
import { useResponsibilitiesQuery } from '../../responsibilities/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import {
  useAddGroupMemberMutation,
  useArchiveGroupMutation,
  useGroupDetailQuery,
  useGroupMembersQuery,
  useJoinGroupMutation,
  useLeaveGroupMutation,
  usePeopleDirectoryQuery,
  useRemoveGroupMemberMutation,
  useUnarchiveGroupMutation,
  useUpdateGroupMemberRoleMutation,
} from '../hooks';

export interface GroupDetailPageProps {
  workspaceId: string;
  groupId: string;
  onNavigate: (path: string) => void;
}

export function GroupDetailPage({ workspaceId, groupId, onNavigate }: GroupDetailPageProps) {
  const [selectedMembershipId, setSelectedMembershipId] = useState('');
  const [selectedRole, setSelectedRole] = useState<'member' | 'leader'>('member');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberToRemove, setMemberToRemove] = useState<GroupMembershipDto | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const groupQuery = useGroupDetailQuery(workspaceId, groupId);
  const groupResponsibilitiesQuery = useResponsibilitiesQuery(workspaceId, {
    scopeType: 'group',
    scopeId: groupId,
    status: 'active',
    limit: 50,
  });
  const membersQuery = useGroupMembersQuery(workspaceId, groupId, {
    q: memberSearch.trim() || undefined,
    page: 1,
    limit: 50,
  });
  const peopleQuery = usePeopleDirectoryQuery(workspaceId, { status: 'active', limit: 100 });

  const joinMutation = useJoinGroupMutation(workspaceId, groupId);
  const leaveMutation = useLeaveGroupMutation(workspaceId, groupId);
  const archiveMutation = useArchiveGroupMutation(workspaceId, groupId);
  const unarchiveMutation = useUnarchiveGroupMutation(workspaceId, groupId);
  const addMemberMutation = useAddGroupMemberMutation(workspaceId, groupId);
  const roleMutation = useUpdateGroupMemberRoleMutation(workspaceId, groupId);
  const removeMutation = useRemoveGroupMemberMutation(workspaceId, groupId);

  const hasGroupUpdate = useHasPermission('group:update', 'workspace', workspaceId);
  const hasGroupManageMembers = useHasPermission('group:manage_members', 'workspace', workspaceId);
  const canSelfJoinByRole = useHasPermission('task:create', 'workspace', workspaceId);

  if (groupQuery.isLoading) {
    return <LoadingState label="Loading group..." />;
  }

  if (groupQuery.isError || !groupQuery.data) {
    return (
      <ErrorState
        title="Group not found or access denied"
        message={groupQuery.isError ? getErrorMessage(groupQuery.error) : 'Group is unavailable.'}
        onRetry={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
      />
    );
  }

  const group = groupQuery.data;
  const isArchived = group.status === 'archived';
  const isLeader = group.myGroupRole === 'leader';
  const canEditGroup = isLeader || hasGroupUpdate;
  const canManageMembers = !isArchived && (isLeader || hasGroupManageMembers);

  const existingMemberIds = new Set((membersQuery.data?.items ?? []).map((m) => m.membershipId));
  const addablePeople = (peopleQuery.data?.items ?? []).filter(
    (p) => !existingMemberIds.has(p.membershipId),
  );

  const mutationError =
    joinMutation.error ??
    leaveMutation.error ??
    archiveMutation.error ??
    unarchiveMutation.error ??
    addMemberMutation.error ??
    roleMutation.error ??
    removeMutation.error;

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMembershipId) return;
    await addMemberMutation.mutateAsync({
      membershipId: selectedMembershipId,
      role: selectedRole,
    });
    setSelectedMembershipId('');
  };

  const memberColumns: DataTableColumn<GroupMembershipDto>[] = [
    {
      key: 'member',
      header: 'Member',
      render: (m) => (
        <div className="flex items-center gap-3">
          <UserAvatar name={m.displayName} size="sm" />
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/people/${m.membershipId}`)}
              className="font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline cursor-pointer text-left"
            >
              {m.displayName}
            </button>
            <p className="text-xs text-[var(--text-muted)] truncate">
              {m.email}
              {m.jobTitle ? ` · ${m.jobTitle}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Group Role',
      render: (m) => <StatusBadge status={m.role} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (m) =>
        canManageMembers ? (
          <div className="inline-flex items-center justify-end gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={roleMutation.isPending}
              onClick={() =>
                void roleMutation.mutateAsync({
                  membershipId: m.membershipId,
                  input: { role: m.role === 'leader' ? 'member' : 'leader' },
                })
              }
            >
              {m.role === 'leader' ? 'Demote' : 'Make Leader'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)]"
              onClick={() => setMemberToRemove(m)}
            >
              Remove
            </Button>
          </div>
        ) : null,
    },
  ];

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title={group.name}
        description={
          group.description ||
          `${group.memberCount} members · ${group.leaderCount} leaders${
            group.myGroupRole ? ` · Your role: ${group.myGroupRole}` : ''
          }`
        }
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Groups', onClick: () => onNavigate(`/workspaces/${workspaceId}/groups`) },
          { label: 'Details' },
        ]}
        badges={
          <>
            <Badge variant="neutral">/{group.slug}</Badge>
            <Badge variant={group.visibility === 'public' ? 'info' : 'warning'}>
              {group.visibility === 'public' ? (
                <Globe className="h-3 w-3" />
              ) : (
                <Lock className="h-3 w-3" />
              )}
              {group.visibility}
            </Badge>
            {isArchived ? <StatusBadge status="archived" label="Archived (Read-only)" /> : null}
          </>
        }
        actions={
          <>
            {!isArchived &&
              group.visibility === 'public' &&
              group.myGroupRole === null &&
              canSelfJoinByRole && (
                <Button
                  size="sm"
                  loading={joinMutation.isPending}
                  onClick={() => void joinMutation.mutateAsync()}
                >
                  Join Group
                </Button>
              )}

            {!isArchived && group.myGroupRole !== null && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<LogOut className="h-3.5 w-3.5" />}
                className="text-[var(--status-danger-fg)] border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)]"
                onClick={() => setConfirmLeave(true)}
              >
                Leave Group
              </Button>
            )}

            {canEditGroup && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/${groupId}/edit`)}
              >
                Edit Group
              </Button>
            )}

            <Can permission="group:delete" scopeType="workspace" scopeId={workspaceId}>
              {isArchived ? (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<ArchiveRestore className="h-3.5 w-3.5" />}
                  loading={unarchiveMutation.isPending}
                  onClick={() => void unarchiveMutation.mutateAsync()}
                >
                  Unarchive
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Archive className="h-3.5 w-3.5" />}
                  loading={archiveMutation.isPending}
                  onClick={() => setConfirmArchive(true)}
                >
                  Archive Group
                </Button>
              )}
            </Can>
          </>
        }
      />

      {mutationError ? (
        <ErrorState title="Action failed" message={getErrorMessage(mutationError)} />
      ) : null}

      {canManageMembers ? (
        <FormSection
          title="Add Member"
          description="Assign an active workspace member to this group as a member or leader."
        >
          <form onSubmit={(e) => void handleAddMember(e)} className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <FieldLabel htmlFor="add-member-select">Workspace Member</FieldLabel>
              <Select
                id="add-member-select"
                value={selectedMembershipId}
                onChange={(e) => setSelectedMembershipId(e.target.value)}
                className="mt-1.5"
              >
                <option value="">Select a member...</option>
                {addablePeople.map((p) => (
                  <option key={p.membershipId} value={p.membershipId}>
                    {p.displayName} ({p.email})
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-40">
              <FieldLabel htmlFor="add-role-select">Group Role</FieldLabel>
              <Select
                id="add-role-select"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as 'member' | 'leader')}
                className="mt-1.5"
              >
                <option value="member">Member</option>
                <option value="leader">Leader</option>
              </Select>
            </div>
            <Button
              type="submit"
              leftIcon={<UserPlus className="h-3.5 w-3.5" />}
              disabled={!selectedMembershipId}
              loading={addMemberMutation.isPending}
            >
              Add Member
            </Button>
          </form>
        </FormSection>
      ) : null}

      {/* Group Members */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Group Members ({group.memberCount})
          </h2>
          <div className="w-full sm:w-64">
            <SearchInput
              ariaLabel="Filter group members"
              placeholder="Filter members..."
              value={memberSearch}
              onChange={setMemberSearch}
            />
          </div>
        </div>

        {membersQuery.isError ? (
          <ErrorState
            title="Unable to load group members"
            message={getErrorMessage(membersQuery.error)}
          />
        ) : (
          <DataTable
            columns={memberColumns}
            data={membersQuery.data?.items ?? []}
            rowKey={(m) => m.id}
            isLoading={membersQuery.isLoading}
            emptyTitle="No members"
            emptyDescription="No members match the current filter."
          />
        )}
      </div>

      {/* Group Responsibilities */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-[var(--text-muted)]" />
            Group Responsibilities ({groupResponsibilitiesQuery.data?.items.length ?? 0})
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities`)}
          >
            View All
          </Button>
        </CardHeader>
        <CardContent>
          {groupResponsibilitiesQuery.isLoading ? (
            <p className="text-xs text-[var(--text-muted)]">Loading responsibilities...</p>
          ) : !groupResponsibilitiesQuery.data ||
            groupResponsibilitiesQuery.data.items.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No active group-scoped responsibilities.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {groupResponsibilitiesQuery.data.items.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() =>
                    onNavigate(`/workspaces/${workspaceId}/responsibilities/${r.id}`)
                  }
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 px-3 py-2.5 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {r.name}
                  </span>
                  {r.inCharge ? (
                    <Badge variant="info">In-Charge: {r.inCharge.displayName}</Badge>
                  ) : null}
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title="Remove Group Member"
        description={`Remove ${memberToRemove?.displayName ?? 'this member'} from ${group.name}?`}
        confirmLabel="Remove Member"
        loading={removeMutation.isPending}
        onCancel={() => setMemberToRemove(null)}
        onConfirm={() => {
          if (!memberToRemove) return;
          void removeMutation
            .mutateAsync(memberToRemove.membershipId)
            .then(() => setMemberToRemove(null));
        }}
      />

      <ConfirmDialog
        open={confirmArchive}
        title="Archive Group"
        description={`Archive "${group.name}"? Archived groups become read-only until unarchived.`}
        confirmLabel="Archive Group"
        loading={archiveMutation.isPending}
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() => {
          void archiveMutation.mutateAsync().then(() => setConfirmArchive(false));
        }}
      />

      <ConfirmDialog
        open={confirmLeave}
        title="Leave Group"
        description={`Are you sure you want to leave "${group.name}"?`}
        confirmLabel="Leave Group"
        loading={leaveMutation.isPending}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => {
          void leaveMutation.mutateAsync().then(() => setConfirmLeave(false));
        }}
      />
    </div>
  );
}
