import type { ProjectMemberRole } from '@bitone/types';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';

export interface ProjectMilestoneScopeSubject {
  visibility: string;
  archivedAt: Date | null;
  myProjectRole: ProjectMemberRole | null;
}

export interface MilestoneAccessSubject {
  projectVisibility: string;
  projectArchivedAt: Date | null;
  milestoneArchivedAt: Date | null;
  myProjectRole: ProjectMemberRole | null;
}

export const milestoneAccessPolicy = {
  /**
   * OD-7.1 / Module 9: Private project milestones are visible ONLY to active project members.
   * Non-members (including workspace_owner / workspace_admin) receive 404.
   */
  assertCanViewProject(project: ProjectMilestoneScopeSubject | null): void {
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.visibility === 'private' && project.myProjectRole === null) {
      throw new NotFoundError('Project not found');
    }
  },

  assertCanViewMilestone(milestone: MilestoneAccessSubject | null): void {
    if (!milestone) {
      throw new NotFoundError('Milestone not found');
    }
    if (milestone.projectVisibility === 'private' && milestone.myProjectRole === null) {
      throw new NotFoundError('Milestone not found');
    }
  },

  assertProjectNotArchived(archivedAt: Date | null, action = 'modify milestones'): void {
    if (archivedAt !== null) {
      throw new ConflictError(`Archived projects are read-only; cannot ${action}`);
    }
  },

  assertMilestoneNotArchived(archivedAt: Date | null, action = 'modify this milestone'): void {
    if (archivedAt !== null) {
      throw new ConflictError(`Archived milestones are read-only; cannot ${action}`);
    }
  },

  assertNotProjectViewer(
    myProjectRole: ProjectMemberRole | null,
    action = 'modify milestones',
  ): void {
    if (myProjectRole === 'viewer') {
      throw new ForbiddenError(`Project viewers have read-only access and cannot ${action}`);
    }
  },

  assertCanCreateInProject(
    project: ProjectMilestoneScopeSubject | null,
    hasMilestoneCreate: boolean,
  ): void {
    this.assertCanViewProject(project);
    if (!project) return;
    this.assertProjectNotArchived(project.archivedAt, 'create milestones');
    this.assertNotProjectViewer(project.myProjectRole, 'create milestones');
    if (project.myProjectRole !== 'lead' && !hasMilestoneCreate) {
      throw new ForbiddenError('Missing permission to create milestones in this project');
    }
  },

  assertCanUpdateMilestone(
    milestone: MilestoneAccessSubject | null,
    hasMilestoneUpdate: boolean,
  ): void {
    this.assertCanViewMilestone(milestone);
    if (!milestone) return;
    this.assertProjectNotArchived(milestone.projectArchivedAt, 'update milestones');
    this.assertMilestoneNotArchived(milestone.milestoneArchivedAt, 'update this milestone');
    this.assertNotProjectViewer(milestone.myProjectRole, 'update milestones');
    if (milestone.myProjectRole !== 'lead' && !hasMilestoneUpdate) {
      throw new ForbiddenError('Missing permission to update this milestone');
    }
  },

  assertCanArchiveOrRestore(
    milestone: MilestoneAccessSubject | null,
    hasMilestoneDelete: boolean,
    mode: 'archive' | 'restore',
  ): void {
    this.assertCanViewMilestone(milestone);
    if (!milestone) return;
    this.assertProjectNotArchived(milestone.projectArchivedAt, `${mode} milestones`);
    this.assertNotProjectViewer(milestone.myProjectRole, `${mode} milestones`);
    if (milestone.myProjectRole !== 'lead' && !hasMilestoneDelete) {
      throw new ForbiddenError(`Missing permission to ${mode} this milestone`);
    }
    if (mode === 'archive' && milestone.milestoneArchivedAt !== null) {
      throw new ConflictError('Milestone is already archived');
    }
    if (mode === 'restore' && milestone.milestoneArchivedAt === null) {
      throw new ConflictError('Milestone is not archived');
    }
  },
};
