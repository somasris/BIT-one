import type { ProjectMemberRole } from '@bitone/types';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';

export interface TaskAccessSubject {
  projectVisibility: string;
  projectArchivedAt: Date | null;
  taskArchivedAt: Date | null;
  myProjectRole: ProjectMemberRole | null;
}

export interface ProjectTaskScopeSubject {
  visibility: string;
  archivedAt: Date | null;
  myProjectRole: ProjectMemberRole | null;
}

export const taskAccessPolicy = {
  /**
   * OD-7.1 / Module 8: Private project tasks are visible ONLY to active project members.
   * Non-members (including workspace owners/admins) receive 404 to prevent existence leakage.
   */
  assertCanViewProject(project: ProjectTaskScopeSubject | null): void {
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.visibility === 'private' && project.myProjectRole === null) {
      throw new NotFoundError('Project not found');
    }
  },

  assertCanViewTask(task: TaskAccessSubject | null): void {
    if (!task) {
      throw new NotFoundError('Task not found');
    }
    if (task.projectVisibility === 'private' && task.myProjectRole === null) {
      throw new NotFoundError('Task not found');
    }
  },

  assertProjectNotArchived(archivedAt: Date | null, action = 'modify tasks'): void {
    if (archivedAt !== null) {
      throw new ConflictError(`Archived projects are read-only; cannot ${action}`);
    }
  },

  assertTaskNotArchived(archivedAt: Date | null, action = 'modify this task'): void {
    if (archivedAt !== null) {
      throw new ConflictError(`Archived tasks are read-only; cannot ${action}`);
    }
  },

  assertNotProjectViewer(myProjectRole: ProjectMemberRole | null, action = 'modify tasks'): void {
    if (myProjectRole === 'viewer') {
      throw new ForbiddenError(`Project viewers have read-only access and cannot ${action}`);
    }
  },

  assertCanCreateInProject(
    project: ProjectTaskScopeSubject | null,
    hasTaskCreate: boolean,
  ): void {
    this.assertCanViewProject(project);
    if (!project) return;
    this.assertProjectNotArchived(project.archivedAt, 'create tasks');
    this.assertNotProjectViewer(project.myProjectRole, 'create tasks');
    if (project.myProjectRole !== 'lead' && !hasTaskCreate) {
      throw new ForbiddenError('Missing permission to create tasks in this project');
    }
  },

  assertCanUpdateTask(task: TaskAccessSubject | null, hasTaskUpdate: boolean): void {
    this.assertCanViewTask(task);
    if (!task) return;
    this.assertProjectNotArchived(task.projectArchivedAt, 'update tasks');
    this.assertTaskNotArchived(task.taskArchivedAt, 'update this task');
    this.assertNotProjectViewer(task.myProjectRole, 'update tasks');
    if (task.myProjectRole !== 'lead' && !hasTaskUpdate) {
      throw new ForbiddenError('Missing permission to update this task');
    }
  },

  assertCanAssignTask(task: TaskAccessSubject | null, hasTaskAssign: boolean): void {
    this.assertCanViewTask(task);
    if (!task) return;
    this.assertProjectNotArchived(task.projectArchivedAt, 'assign tasks');
    this.assertTaskNotArchived(task.taskArchivedAt, 'assign this task');
    this.assertNotProjectViewer(task.myProjectRole, 'assign tasks');
    if (task.myProjectRole !== 'lead' && !hasTaskAssign) {
      throw new ForbiddenError('Only a project lead or user with task:assign can manage assignees');
    }
  },

  assertCanArchiveOrRestore(
    task: TaskAccessSubject | null,
    hasTaskDelete: boolean,
    mode: 'archive' | 'restore',
  ): void {
    this.assertCanViewTask(task);
    if (!task) return;
    this.assertProjectNotArchived(task.projectArchivedAt, `${mode} tasks`);
    this.assertNotProjectViewer(task.myProjectRole, `${mode} tasks`);
    if (task.myProjectRole !== 'lead' && !hasTaskDelete) {
      throw new ForbiddenError(`Missing permission to ${mode} this task`);
    }
    if (mode === 'archive' && task.taskArchivedAt !== null) {
      throw new ConflictError('Task is already archived');
    }
    if (mode === 'restore' && task.taskArchivedAt === null) {
      throw new ConflictError('Task is not archived');
    }
  },

  assertCanComment(task: TaskAccessSubject | null, hasTaskUpdate: boolean): void {
    this.assertCanViewTask(task);
    if (!task) return;
    this.assertProjectNotArchived(task.projectArchivedAt, 'comment on tasks');
    this.assertTaskNotArchived(task.taskArchivedAt, 'comment on this task');
    this.assertNotProjectViewer(task.myProjectRole, 'comment on tasks');
    if (
      task.myProjectRole !== 'lead' &&
      task.myProjectRole !== 'member' &&
      !hasTaskUpdate
    ) {
      throw new ForbiddenError('Missing permission to comment on this task');
    }
  },
};
