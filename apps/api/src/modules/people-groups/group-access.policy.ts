import type { GroupMemberRole } from '@bitone/types';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';

export interface GroupAccessSubject {
  visibility: string;
  status: string;
  myGroupRole: GroupMemberRole | null;
}

export const groupAccessPolicy = {
  /**
   * OD-5.2: Private groups are visible ONLY to their members.
   * Non-members (including workspace owners/admins) receive 404 to prevent existence leakage.
   */
  assertCanView(group: GroupAccessSubject | null): void {
    if (!group) {
      throw new NotFoundError('Group not found');
    }
    if (group.visibility === 'private' && group.myGroupRole === null) {
      throw new NotFoundError('Group not found');
    }
  },

  /**
   * OD-5.3: Archived groups are read-only for membership mutations.
   */
  assertActiveForMembershipChange(group: GroupAccessSubject): void {
    if (group.status === 'archived') {
      throw new ConflictError('Archived groups are read-only for membership changes');
    }
  },

  /**
   * OD-5.1: Only non-viewer active workspace members can self-join public active groups.
   */
  assertCanSelfJoin(group: GroupAccessSubject | null, canSelfJoinAsMember: boolean): void {
    this.assertCanView(group);
    if (!group) return;
    this.assertActiveForMembershipChange(group);

    if (group.visibility !== 'public') {
      throw new ForbiddenError('Private groups require an invitation or addition by a leader');
    }
    if (!canSelfJoinAsMember) {
      throw new ForbiddenError('Workspace viewers cannot self-join groups');
    }
    if (group.myGroupRole !== null) {
      throw new ConflictError('You are already a member of this group');
    }
  },

  assertCanUpdateMetadata(
    group: GroupAccessSubject | null,
    hasWorkspaceGroupUpdate: boolean,
  ): void {
    this.assertCanView(group);
    if (!group) return;
    if (group.myGroupRole !== 'leader' && !hasWorkspaceGroupUpdate) {
      throw new ForbiddenError(
        'Only a group leader or workspace group editor can update this group',
      );
    }
  },

  assertCanManageMembers(
    group: GroupAccessSubject | null,
    hasWorkspaceManageMembers: boolean,
  ): void {
    this.assertCanView(group);
    if (!group) return;
    this.assertActiveForMembershipChange(group);
    if (group.myGroupRole !== 'leader' && !hasWorkspaceManageMembers) {
      throw new ForbiddenError('Only a group leader or group manager can manage members');
    }
  },

  /**
   * OD-5.4: Only users with `group:delete` permission can archive/unarchive groups.
   * Group leadership alone does not grant archive authority.
   */
  assertCanArchive(group: GroupAccessSubject | null, hasWorkspaceGroupDelete: boolean): void {
    this.assertCanView(group);
    if (!group) return;
    if (!hasWorkspaceGroupDelete) {
      throw new ForbiddenError('Archiving or unarchiving groups requires group:delete permission');
    }
  },
};
