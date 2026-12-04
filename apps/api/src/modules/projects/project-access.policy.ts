import type { ProjectMemberRole } from '@bitone/types';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';

export interface ProjectAccessSubject {
  visibility: string;
  archivedAt: Date | null;
  ownerMembershipId: string | null;
  myProjectRole: ProjectMemberRole | null;
}

export const projectAccessPolicy = {
  /**
   * OD-7.1: Private projects are visible ONLY to active project members.
   * Non-members (including workspace owners/admins) receive 404 to prevent existence leakage.
   */
  assertCanView(project: ProjectAccessSubject | null): void {
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.visibility === 'private' && project.myProjectRole === null) {
      throw new NotFoundError('Project not found');
    }
  },

  /**
   * OD-7.2: Archived projects (archivedAt !== null) are read-only for metadata, ownership, and membership mutations.
   */
  assertNotArchived(project: ProjectAccessSubject, action = 'modify this project'): void {
    if (project.archivedAt !== null) {
      throw new ConflictError(`Archived projects are read-only; cannot ${action}`);
    }
  },

  assertCanUpdateMetadata(
    project: ProjectAccessSubject | null,
    hasWorkspaceProjectUpdate: boolean,
  ): void {
    this.assertCanView(project);
    if (!project) return;
    this.assertNotArchived(project, 'update metadata');
    if (project.myProjectRole !== 'lead' && !hasWorkspaceProjectUpdate) {
      throw new ForbiddenError(
        'Only a project lead or workspace project editor can update this project',
      );
    }
  },

  assertCanTransferOwnership(
    project: ProjectAccessSubject | null,
    callerMembershipId: string,
    hasWorkspaceProjectUpdate: boolean,
  ): void {
    this.assertCanView(project);
    if (!project) return;
    this.assertNotArchived(project, 'transfer ownership');
    const isOwner = project.ownerMembershipId === callerMembershipId;
    if (!isOwner && project.myProjectRole !== 'lead' && !hasWorkspaceProjectUpdate) {
      throw new ForbiddenError(
        'Only the project owner, a project lead, or a workspace project editor can transfer ownership',
      );
    }
  },

  /**
   * OD-7.4: Project leads can manage project membership without receiving workspace Admin privileges.
   */
  assertCanManageMembers(
    project: ProjectAccessSubject | null,
    hasWorkspaceManageMembers: boolean,
  ): void {
    this.assertCanView(project);
    if (!project) return;
    this.assertNotArchived(project, 'manage project members');
    if (project.myProjectRole !== 'lead' && !hasWorkspaceManageMembers) {
      throw new ForbiddenError('Only a project lead or project member manager can manage members');
    }
  },

  /**
   * OD-7.2: Only users with `project:delete` permission can archive or restore projects.
   * Project leadership alone does not grant archive/restore authority.
   */
  assertCanArchiveOrRestore(
    project: ProjectAccessSubject | null,
    hasWorkspaceProjectDelete: boolean,
  ): void {
    this.assertCanView(project);
    if (!project) return;
    if (!hasWorkspaceProjectDelete) {
      throw new ForbiddenError(
        'Archiving or restoring projects requires project:delete permission',
      );
    }
  },

  assertCanLeave(project: ProjectAccessSubject | null): void {
    this.assertCanView(project);
    if (!project) return;
    this.assertNotArchived(project, 'leave project');
    if (project.myProjectRole === null) {
      throw new ForbiddenError('You are not an active member of this project');
    }
  },
};
