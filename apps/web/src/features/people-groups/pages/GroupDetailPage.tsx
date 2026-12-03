import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { useHasPermission } from '../../rbac/hooks';
import { useResponsibilitiesQuery } from '../../responsibilities/hooks';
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
    return (
      <main className="mx-auto max-w-4xl p-6">
        <LoadingState label="Loading group..." />
      </main>
    );
  }

  if (groupQuery.isError || !groupQuery.data) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <ErrorState
          title="Group not found or access denied"
          message={groupQuery.isError ? getErrorMessage(groupQuery.error) : 'Group is unavailable.'}
          onRetry={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
        />
      </main>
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

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase">/{group.slug}</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
              {group.visibility}
            </span>
            {isArchived && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                archived (read-only)
              </span>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-bold">{group.name}</h1>
          {group.description && <p className="mt-1 text-sm text-slate-600">{group.description}</p>}
          <p className="mt-2 text-xs text-slate-500">
            {group.memberCount} members · {group.leaderCount} leaders
            {group.myGroupRole ? ` · Your role: ${group.myGroupRole}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/groups`)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            All Groups
          </button>

          {!isArchived &&
            group.visibility === 'public' &&
            group.myGroupRole === null &&
            canSelfJoinByRole && (
              <button
                type="button"
                disabled={joinMutation.isPending}
                onClick={() => void joinMutation.mutateAsync()}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
              >
                Join Group
              </button>
            )}

          {!isArchived && group.myGroupRole !== null && (
            <button
              type="button"
              disabled={leaveMutation.isPending}
              onClick={() => void leaveMutation.mutateAsync()}
              className="rounded-md border border-rose-300 bg-white px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50"
            >
              Leave Group
            </button>
          )}

          {canEditGroup && (
            <button
              type="button"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/groups/${groupId}/edit`)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Edit Group
            </button>
          )}

          <Can permission="group:delete" scopeType="workspace" scopeId={workspaceId}>
            {isArchived ? (
              <button
                type="button"
                disabled={unarchiveMutation.isPending}
                onClick={() => void unarchiveMutation.mutateAsync()}
                className="rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
              >
                Unarchive
              </button>
            ) : (
              <button
                type="button"
                disabled={archiveMutation.isPending}
                onClick={() => void archiveMutation.mutateAsync()}
                className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-50"
              >
                Archive Group
              </button>
            )}
          </Can>
        </div>
      </div>

      {mutationError && <p className="text-sm text-rose-600">{getErrorMessage(mutationError)}</p>}

      {canManageMembers && (
        <form
          onSubmit={(e) => void handleAddMember(e)}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="min-w-56 flex-1">
            <label className="block text-xs font-medium text-slate-600" htmlFor="add-member-select">
              Add Workspace Member
            </label>
            <select
              id="add-member-select"
              value={selectedMembershipId}
              onChange={(e) => setSelectedMembershipId(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">Select a member...</option>
              {addablePeople.map((p) => (
                <option key={p.membershipId} value={p.membershipId}>
                  {p.displayName} ({p.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600" htmlFor="add-role-select">
              Group Role
            </label>
            <select
              id="add-role-select"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as 'member' | 'leader')}
              className="mt-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="member">Member</option>
              <option value="leader">Leader</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={!selectedMembershipId || addMemberMutation.isPending}
            className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Add Member
          </button>
        </form>
      )}

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Group Members</h2>
          <input
            type="search"
            aria-label="Filter group members"
            placeholder="Filter members..."
            value={memberSearch}
            onChange={(e) => setMemberSearch(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1 text-sm"
          />
        </div>

        {membersQuery.isLoading ? (
          <LoadingState label="Loading group members..." />
        ) : membersQuery.isError || !membersQuery.data ? (
          <ErrorState
            title="Unable to load group members"
            message={
              membersQuery.isError ? getErrorMessage(membersQuery.error) : 'Unable to load members.'
            }
          />
        ) : membersQuery.data.items.length === 0 ? (
          <EmptyState title="No members" description="No members match the current filter." />
        ) : (
          <div className="divide-y divide-slate-100">
            {membersQuery.data.items.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(`/workspaces/${workspaceId}/people/${m.membershipId}`)
                    }
                    className="font-medium text-slate-900 hover:underline"
                  >
                    {m.displayName}
                  </button>
                  <p className="text-xs text-slate-500">
                    {m.email}
                    {m.jobTitle ? ` · ${m.jobTitle}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {m.role}
                  </span>
                  {canManageMembers && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void roleMutation.mutateAsync({
                            membershipId: m.membershipId,
                            input: { role: m.role === 'leader' ? 'member' : 'leader' },
                          })
                        }
                        className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
                      >
                        {m.role === 'leader' ? 'Demote' : 'Make Leader'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeMutation.mutateAsync(m.membershipId)}
                        className="rounded border border-rose-300 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                      >
                        Remove
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            Group Responsibilities ({groupResponsibilitiesQuery.data?.items.length ?? 0})
          </h2>
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities`)}
            className="text-xs font-medium text-slate-600 hover:underline"
          >
            View All
          </button>
        </div>
        {groupResponsibilitiesQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading responsibilities...</p>
        ) : !groupResponsibilitiesQuery.data ||
          groupResponsibilitiesQuery.data.items.length === 0 ? (
          <p className="text-sm text-slate-500">No active group-scoped responsibilities.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {groupResponsibilitiesQuery.data.items.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() =>
                  onNavigate(`/workspaces/${workspaceId}/responsibilities/${r.id}`)
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs hover:border-slate-400"
              >
                <span className="font-semibold text-slate-900">{r.name}</span>
                {r.inCharge && (
                  <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900">
                    In-Charge: {r.inCharge.displayName}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
