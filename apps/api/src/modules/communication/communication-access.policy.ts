import type {
  CommunicationChannelMemberRole,
  GroupMemberRole,
  ProjectMemberRole,
} from '@bitone/types';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';

export interface ChannelAccessSubject {
  scopeType: string;
  visibility: string;
  channelArchivedAt: Date | null;
  myChannelRole: CommunicationChannelMemberRole | null;
  groupVisibility: string | null;
  groupStatus: string | null;
  myGroupRole: GroupMemberRole | null;
  projectVisibility: string | null;
  projectArchivedAt: Date | null;
  myProjectRole: ProjectMemberRole | null;
}

export const communicationAccessPolicy = {
  canViewChannel(subject: ChannelAccessSubject | null, hasCommRead: boolean): boolean {
    if (!subject) return false;

    if (subject.scopeType === 'group') {
      if (subject.groupVisibility === 'private' && subject.myGroupRole === null) {
        return false;
      }
      if (subject.visibility === 'private' && subject.myChannelRole === null) {
        return false;
      }
      return hasCommRead || subject.myGroupRole !== null;
    }

    if (subject.scopeType === 'project') {
      if (subject.projectVisibility === 'private' && subject.myProjectRole === null) {
        return false;
      }
      if (subject.visibility === 'private' && subject.myChannelRole === null) {
        return false;
      }
      return hasCommRead || subject.myProjectRole !== null;
    }

    // Workspace-scoped channel
    if (subject.visibility === 'private') {
      return subject.myChannelRole !== null;
    }
    return hasCommRead;
  },

  assertCanViewChannel(subject: ChannelAccessSubject | null, hasCommRead: boolean): void {
    if (!this.canViewChannel(subject, hasCommRead)) {
      throw new NotFoundError('Channel not found');
    }
  },

  assertSpaceMutable(subject: ChannelAccessSubject, action = 'perform this action'): void {
    if (subject.channelArchivedAt !== null) {
      throw new ConflictError(`Archived channels are read-only; cannot ${action}`);
    }
    if (subject.scopeType === 'group' && subject.groupStatus === 'archived') {
      throw new ConflictError(`Archived groups are read-only; cannot ${action}`);
    }
    if (subject.scopeType === 'project' && subject.projectArchivedAt !== null) {
      throw new ConflictError(`Archived projects are read-only; cannot ${action}`);
    }
    if (subject.scopeType === 'project' && subject.myProjectRole === 'viewer') {
      throw new ForbiddenError(`Project viewers have read-only access and cannot ${action}`);
    }
  },

  assertCanSendOrReact(subject: ChannelAccessSubject | null, hasCommCreate: boolean): void {
    this.assertCanViewChannel(subject, true);
    if (!subject) return;
    this.assertSpaceMutable(subject, 'send messages or react');
    if (
      !hasCommCreate &&
      subject.myChannelRole !== 'moderator' &&
      subject.myProjectRole !== 'lead' &&
      subject.myGroupRole !== 'leader'
    ) {
      throw new ForbiddenError('Missing communication:create permission');
    }
  },

  assertCanEditMessage(
    subject: ChannelAccessSubject | null,
    senderMembershipId: string | null,
    callerMembershipId: string,
    deletedAt: Date | null,
    hasCommUpdate: boolean,
  ): void {
    this.assertCanViewChannel(subject, true);
    if (!subject) return;
    this.assertSpaceMutable(subject, 'edit messages');
    if (deletedAt !== null) {
      throw new ConflictError('Deleted messages cannot be edited');
    }
    if (senderMembershipId !== callerMembershipId) {
      throw new ForbiddenError('You can only edit your own messages');
    }
    if (!hasCommUpdate) {
      throw new ForbiddenError('Missing communication:update permission');
    }
  },

  assertCanDeleteMessage(
    subject: ChannelAccessSubject | null,
    senderMembershipId: string | null,
    callerMembershipId: string,
    deletedAt: Date | null,
    hasCommDelete: boolean,
  ): void {
    this.assertCanViewChannel(subject, true);
    if (!subject) return;
    this.assertSpaceMutable(subject, 'delete messages');
    if (deletedAt !== null) {
      throw new ConflictError('Message is already deleted');
    }
    const isSender = senderMembershipId === callerMembershipId;
    const isModerator =
      subject.myChannelRole === 'moderator' ||
      subject.myProjectRole === 'lead' ||
      subject.myGroupRole === 'leader';
    if (!isSender && !isModerator && !hasCommDelete) {
      throw new ForbiddenError('Missing permission to delete this message');
    }
  },

  assertCanManageChannel(
    subject: ChannelAccessSubject | null,
    hasManageChannels: boolean,
  ): void {
    this.assertCanViewChannel(subject, true);
    if (!subject) return;
    const isLeader =
      subject.myChannelRole === 'moderator' ||
      subject.myProjectRole === 'lead' ||
      subject.myGroupRole === 'leader';
    if (!isLeader && !hasManageChannels) {
      throw new ForbiddenError('Missing permission to manage this channel');
    }
  },

  assertCanManageMembers(
    subject: ChannelAccessSubject | null,
    hasManageMembers: boolean,
  ): void {
    this.assertCanViewChannel(subject, true);
    if (!subject) return;
    this.assertSpaceMutable(subject, 'manage channel members');
    if (subject.myChannelRole !== 'moderator' && !hasManageMembers) {
      throw new ForbiddenError('Missing permission to manage channel members');
    }
  },
};
