import { Prisma } from '@prisma/client';
import {
  createPaginationMeta,
  type AssignTaskMemberInput,
  type CreateTaskCommentInput,
  type CreateTaskInput,
  type ListMyTasksQuery,
  type ListProjectTasksQuery,
  type ListTaskAssignmentsQuery,
  type TransitionTaskStatusInput,
  type UpdateTaskCommentInput,
  type UpdateTaskInput,
} from '@bitone/shared';
import type {
  PaginationMeta,
  ProjectMemberRole,
  TaskAssigneeSummaryDto,
  TaskAssignmentDto,
  TaskCommentDto,
  TaskDetailDto,
  TaskSubtaskDto,
  TaskSummaryDto,
  WorkspaceContext,
} from '@bitone/types';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { evaluatePermissions, hasPermission } from '../rbac/permission-evaluator.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import {
  taskAccessPolicy,
  type ProjectTaskScopeSubject,
  type TaskAccessSubject,
} from './task-access.policy.js';
import {
  tasksRepository,
  type TaskWithDetailMeta,
  type TaskWithListMeta,
} from './tasks.repository.js';

function toDateOnlyString(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

function toDateOnlyValue(s: string | null | undefined): Date | null | undefined {
  if (s === undefined) return undefined;
  if (s === null) return null;
  return new Date(`${s}T00:00:00.000Z`);
}

function isTaskOverdue(dueDate: Date | null, status: string, archivedAt: Date | null): boolean {
  if (!dueDate || archivedAt !== null) return false;
  if (status === 'completed' || status === 'cancelled') return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return toDateOnlyString(dueDate)! < todayStr;
}

function mapAssignees(
  assignments: TaskWithListMeta['assignments'],
): TaskAssigneeSummaryDto[] {
  return assignments.map((a) => ({
    membershipId: a.membershipId,
    userId: a.workspaceMembership.user.id,
    displayName: a.workspaceMembership.user.displayName,
    email: a.workspaceMembership.user.email,
    workspaceMembershipStatus: a.workspaceMembership.status,
    assignedAt: a.assignedAt.toISOString(),
  }));
}

function mapTaskSummary(t: TaskWithListMeta): TaskSummaryDto {
  const myRole = (t.project.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;
  return {
    id: t.id,
    workspaceId: t.workspaceId,
    projectId: t.projectId,
    milestoneId: t.milestoneId,
    parentTaskId: t.parentTaskId,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    isArchived: t.archivedAt !== null,
    isOverdue: isTaskOverdue(t.dueDate, t.status, t.archivedAt),
    startDate: toDateOnlyString(t.startDate),
    dueDate: toDateOnlyString(t.dueDate),
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    archivedAt: t.archivedAt ? t.archivedAt.toISOString() : null,
    createdByMembershipId: t.createdByMembershipId,
    createdByUserId: t.createdByUserId,
    createdByDisplayName:
      t.createdByMembership?.user.displayName ?? t.createdBy?.displayName ?? null,
    project: {
      id: t.project.id,
      name: t.project.name,
      slug: t.project.slug,
      visibility: t.project.visibility,
      isArchived: t.project.archivedAt !== null,
      myProjectRole: myRole,
    },
    milestone: t.milestone
      ? {
          id: t.milestone.id,
          title: t.milestone.title,
          status: t.milestone.status,
          targetDate: toDateOnlyString(t.milestone.targetDate),
          isArchived: t.milestone.archivedAt !== null,
        }
      : null,
    assignees: mapAssignees(t.assignments),
    subtaskCount: t.subtasks.length,
    completedSubtaskCount: t.subtasks.filter((s) => s.status === 'completed').length,
    commentCount: t._count.comments,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

function mapTaskDetail(t: TaskWithDetailMeta): TaskDetailDto {
  const summary = mapTaskSummary(t);
  const subtasks: TaskSubtaskDto[] = t.subtasks.map((s) => ({
    id: s.id,
    title: s.title,
    status: s.status,
    priority: s.priority,
    isArchived: s.archivedAt !== null,
    isOverdue: isTaskOverdue(s.dueDate, s.status, s.archivedAt),
    dueDate: toDateOnlyString(s.dueDate),
    completedAt: s.completedAt ? s.completedAt.toISOString() : null,
    assignees: mapAssignees(s.assignments),
  }));

  return {
    ...summary,
    parentTask: t.parentTask ? { id: t.parentTask.id, title: t.parentTask.title } : null,
    subtasks,
  };
}

function toTaskSubject(t: TaskWithDetailMeta | null): TaskAccessSubject | null {
  if (!t) return null;
  const myRole = (t.project.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;
  return {
    projectVisibility: t.project.visibility,
    projectArchivedAt: t.project.archivedAt,
    taskArchivedAt: t.archivedAt,
    myProjectRole: myRole,
  };
}

async function validateMilestoneAssociation(
  userId: string,
  workspaceId: string,
  projectId: string,
  milestoneId: string,
  myProjectRole: ProjectMemberRole | null,
) {
  const perms = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
  const evalResult = evaluatePermissions(userId, perms, {
    scopeType: 'project',
    scopeId: projectId,
    parentScopes: { workspace: workspaceId },
  });
  if (myProjectRole !== 'lead' && !hasPermission(evalResult, 'milestone:read')) {
    throw new ForbiddenError('Missing milestone:read permission to link task to a milestone');
  }
  const milestone = await prisma.milestone.findFirst({
    where: { id: milestoneId, workspaceId, projectId },
    select: { id: true, archivedAt: true },
  });
  if (!milestone) {
    throw new NotFoundError('Milestone not found in this project');
  }
  if (milestone.archivedAt !== null) {
    throw new ConflictError('Cannot associate tasks with an archived milestone');
  }
}

async function getTaskPermissions(
  userId: string,
  workspaceId: string,
  projectId: string,
  taskId?: string,
) {
  const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
  const evaluation = evaluatePermissions(
    userId,
    assignments,
    taskId
      ? {
          scopeType: 'task',
          scopeId: taskId,
          parentScopes: { project: projectId, workspace: workspaceId },
        }
      : {
          scopeType: 'project',
          scopeId: projectId,
          parentScopes: { workspace: workspaceId },
        },
  );
  return {
    canCreate: hasPermission(evaluation, 'task:create'),
    canUpdate: hasPermission(evaluation, 'task:update'),
    canDelete: hasPermission(evaluation, 'task:delete'),
    canAssign: hasPermission(evaluation, 'task:assign'),
  };
}

export const tasksService = {
  async listProjectTasks(
    context: WorkspaceContext,
    projectId: string,
    query: ListProjectTasksQuery,
  ): Promise<{ items: TaskSummaryDto[]; meta: PaginationMeta }> {
    const project = await tasksRepository.findProjectAccess(
      context.workspaceId,
      projectId,
      context.membershipId,
    );
    const subject: ProjectTaskScopeSubject | null = project
      ? {
          visibility: project.visibility,
          archivedAt: project.archivedAt,
          myProjectRole: (project.memberships[0]?.role as ProjectMemberRole | undefined) ?? null,
        }
      : null;
    taskAccessPolicy.assertCanViewProject(subject);

    const { total, items } = await tasksRepository.listProjectTasks(
      context.workspaceId,
      projectId,
      context.membershipId,
      query,
    );
    return {
      items: items.map(mapTaskSummary),
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async listMyTasks(
    context: WorkspaceContext,
    query: ListMyTasksQuery,
  ): Promise<{ items: TaskSummaryDto[]; meta: PaginationMeta }> {
    const { total, items } = await tasksRepository.listMyTasks(
      context.workspaceId,
      context.membershipId,
      query,
    );
    return {
      items: items.map(mapTaskSummary),
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async listMemberTasks(
    context: WorkspaceContext,
    targetMembershipId: string,
  ): Promise<TaskSummaryDto[]> {
    const target = await prisma.workspaceMembership.findFirst({
      where: { id: targetMembershipId, workspaceId: context.workspaceId },
      select: { id: true },
    });
    if (!target) {
      throw new NotFoundError('Workspace member not found');
    }

    const items = await tasksRepository.listMemberTasks(
      context.workspaceId,
      targetMembershipId,
      context.membershipId,
    );
    return items.map(mapTaskSummary);
  },

  async getTask(context: WorkspaceContext, taskId: string): Promise<TaskDetailDto> {
    const task = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    taskAccessPolicy.assertCanViewTask(toTaskSubject(task));
    if (!task) {
      throw new NotFoundError('Task not found');
    }
    return mapTaskDetail(task);
  },

  async createTask(
    context: WorkspaceContext,
    projectId: string,
    input: CreateTaskInput,
    requestId?: string | null,
  ): Promise<TaskDetailDto> {
    const project = await tasksRepository.findProjectAccess(
      context.workspaceId,
      projectId,
      context.membershipId,
    );
    const subject: ProjectTaskScopeSubject | null = project
      ? {
          visibility: project.visibility,
          archivedAt: project.archivedAt,
          myProjectRole: (project.memberships[0]?.role as ProjectMemberRole | undefined) ?? null,
        }
      : null;

    const perms = await getTaskPermissions(context.userId, context.workspaceId, projectId);
    taskAccessPolicy.assertCanCreateInProject(subject, perms.canCreate);

    const uniqueAssignees = [...new Set(input.assigneeMembershipIds ?? [])];
    if (uniqueAssignees.length > 0 && subject?.myProjectRole !== 'lead' && !perms.canAssign) {
      throw new ForbiddenError('Only a project lead or user with task:assign can assign tasks');
    }

    if (input.milestoneId) {
      await validateMilestoneAssociation(
        context.userId,
        context.workspaceId,
        projectId,
        input.milestoneId,
        subject?.myProjectRole ?? null,
      );
    }

    if (input.parentTaskId) {
      const parent = await prisma.task.findFirst({
        where: { id: input.parentTaskId, workspaceId: context.workspaceId, projectId },
        select: { id: true, parentTaskId: true, archivedAt: true },
      });
      if (!parent) {
        throw new NotFoundError('Parent task not found in this project');
      }
      if (parent.archivedAt !== null) {
        throw new ConflictError('Cannot add a subtask to an archived parent task');
      }
      if (parent.parentTaskId !== null) {
        throw new BadRequestError('Subtasks cannot be nested more than one level deep');
      }
    }

    if (uniqueAssignees.length > 0) {
      const activeMembers = await prisma.projectMembership.findMany({
        where: {
          workspaceId: context.workspaceId,
          projectId,
          membershipId: { in: uniqueAssignees },
          status: 'active',
          workspaceMembership: { status: 'active' },
        },
        select: { membershipId: true },
      });
      if (activeMembers.length !== uniqueAssignees.length) {
        throw new BadRequestError(
          'Tasks can only be assigned to active members of this project',
        );
      }
    }

    const now = new Date();
    const completedAt = input.status === 'completed' ? now : null;

    const createdId = await prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          workspaceId: context.workspaceId,
          projectId,
          milestoneId: input.milestoneId ?? null,
          parentTaskId: input.parentTaskId ?? null,
          title: input.title,
          description: input.description ?? null,
          status: input.status,
          priority: input.priority,
          startDate: toDateOnlyValue(input.startDate) ?? null,
          dueDate: toDateOnlyValue(input.dueDate) ?? null,
          completedAt,
          createdByMembershipId: context.membershipId,
          createdByUserId: context.userId,
        },
      });

      if (uniqueAssignees.length > 0) {
        await tx.taskAssignment.createMany({
          data: uniqueAssignees.map((membershipId) => ({
            workspaceId: context.workspaceId,
            taskId: task.id,
            membershipId,
            status: 'active',
            assignedByUserId: context.userId,
          })),
        });
      }

      return task.id;
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'task.created',
      targetType: 'task',
      targetId: createdId,
      scopeType: 'project',
      scopeId: projectId,
      outcome: 'mutated',
      metadata: {
        title: input.title,
        status: input.status,
        priority: input.priority,
        parentTaskId: input.parentTaskId ?? null,
        assigneeCount: uniqueAssignees.length,
      },
      requestId: requestId ?? null,
    });

    return this.getTask(context, createdId);
  },

  async updateTask(
    context: WorkspaceContext,
    taskId: string,
    input: UpdateTaskInput,
    requestId?: string | null,
  ): Promise<TaskDetailDto> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    const perms = existing
      ? await getTaskPermissions(context.userId, context.workspaceId, existing.projectId, existing.id)
      : { canCreate: false, canUpdate: false, canDelete: false, canAssign: false };
    taskAccessPolicy.assertCanUpdateTask(toTaskSubject(existing), perms.canUpdate);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const effectiveStart =
      input.startDate !== undefined ? input.startDate : toDateOnlyString(existing.startDate);
    const effectiveDue =
      input.dueDate !== undefined ? input.dueDate : toDateOnlyString(existing.dueDate);
    if (effectiveStart && effectiveDue && effectiveDue < effectiveStart) {
      throw new BadRequestError('Due date must be on or after start date');
    }

    if (input.milestoneId) {
      const myRole = (existing.project.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;
      await validateMilestoneAssociation(
        context.userId,
        context.workspaceId,
        existing.projectId,
        input.milestoneId,
        myRole,
      );
    }

    let nextCompletedAt: Date | null | undefined = undefined;
    if (input.status !== undefined) {
      if (input.status === 'completed' && existing.status !== 'completed') {
        nextCompletedAt = new Date();
      } else if (input.status !== 'completed' && existing.status === 'completed') {
        nextCompletedAt = null;
      }
    }

    await prisma.task.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.milestoneId !== undefined ? { milestoneId: input.milestoneId } : {}),
        ...(input.startDate !== undefined
          ? { startDate: toDateOnlyValue(input.startDate) ?? null }
          : {}),
        ...(input.dueDate !== undefined ? { dueDate: toDateOnlyValue(input.dueDate) ?? null } : {}),
        ...(nextCompletedAt !== undefined ? { completedAt: nextCompletedAt } : {}),
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'task.updated',
      targetType: 'task',
      targetId: existing.id,
      scopeType: 'project',
      scopeId: existing.projectId,
      outcome: 'mutated',
      metadata: { updatedFields: Object.keys(input) },
      requestId: requestId ?? null,
    });

    return this.getTask(context, existing.id);
  },

  async transitionStatus(
    context: WorkspaceContext,
    taskId: string,
    input: TransitionTaskStatusInput,
    requestId?: string | null,
  ): Promise<TaskDetailDto> {
    return this.updateTask(context, taskId, { status: input.status }, requestId);
  },

  async archiveTask(
    context: WorkspaceContext,
    taskId: string,
    requestId?: string | null,
  ): Promise<TaskDetailDto> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    const perms = existing
      ? await getTaskPermissions(context.userId, context.workspaceId, existing.projectId, existing.id)
      : { canCreate: false, canUpdate: false, canDelete: false, canAssign: false };
    taskAccessPolicy.assertCanArchiveOrRestore(toTaskSubject(existing), perms.canDelete, 'archive');
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    await prisma.task.update({
      where: { id: existing.id },
      data: { archivedAt: new Date() },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'task.archived',
      targetType: 'task',
      targetId: existing.id,
      scopeType: 'project',
      scopeId: existing.projectId,
      outcome: 'mutated',
      metadata: { preservedStatus: existing.status },
      requestId: requestId ?? null,
    });

    return this.getTask(context, existing.id);
  },

  async restoreTask(
    context: WorkspaceContext,
    taskId: string,
    requestId?: string | null,
  ): Promise<TaskDetailDto> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    const perms = existing
      ? await getTaskPermissions(context.userId, context.workspaceId, existing.projectId, existing.id)
      : { canCreate: false, canUpdate: false, canDelete: false, canAssign: false };
    taskAccessPolicy.assertCanArchiveOrRestore(toTaskSubject(existing), perms.canDelete, 'restore');
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    await prisma.task.update({
      where: { id: existing.id },
      data: { archivedAt: null },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'task.restored',
      targetType: 'task',
      targetId: existing.id,
      scopeType: 'project',
      scopeId: existing.projectId,
      outcome: 'mutated',
      metadata: { restoredStatus: existing.status },
      requestId: requestId ?? null,
    });

    return this.getTask(context, existing.id);
  },

  async listAssignments(
    context: WorkspaceContext,
    taskId: string,
    query: ListTaskAssignmentsQuery,
  ): Promise<TaskAssignmentDto[]> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    taskAccessPolicy.assertCanViewTask(toTaskSubject(existing));
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const rows = await tasksRepository.listAssignments(context.workspaceId, existing.id, query.status);
    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      taskId: r.taskId,
      membershipId: r.membershipId,
      userId: r.workspaceMembership.user.id,
      displayName: r.workspaceMembership.user.displayName,
      email: r.workspaceMembership.user.email,
      jobTitle: r.workspaceMembership.jobTitle,
      department: r.workspaceMembership.department,
      workspaceMembershipStatus: r.workspaceMembership.status,
      status: r.status,
      assignedByUserId: r.assignedByUserId,
      removedByUserId: r.removedByUserId,
      assignedAt: r.assignedAt.toISOString(),
      removedAt: r.removedAt ? r.removedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  },

  async assignMember(
    context: WorkspaceContext,
    taskId: string,
    input: AssignTaskMemberInput,
    requestId?: string | null,
  ): Promise<TaskAssignmentDto> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    const perms = existing
      ? await getTaskPermissions(context.userId, context.workspaceId, existing.projectId, existing.id)
      : { canCreate: false, canUpdate: false, canDelete: false, canAssign: false };
    taskAccessPolicy.assertCanAssignTask(toTaskSubject(existing), perms.canAssign);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const projectMember = await prisma.projectMembership.findFirst({
      where: {
        workspaceId: context.workspaceId,
        projectId: existing.projectId,
        membershipId: input.membershipId,
        status: 'active',
        workspaceMembership: { status: 'active' },
      },
      select: { id: true },
    });
    if (!projectMember) {
      throw new BadRequestError('Tasks can only be assigned to active members of this project');
    }

    let created;
    try {
      created = await prisma.taskAssignment.create({
        data: {
          workspaceId: context.workspaceId,
          taskId: existing.id,
          membershipId: input.membershipId,
          status: 'active',
          assignedByUserId: context.userId,
        },
        include: {
          workspaceMembership: {
            include: {
              user: { select: { id: true, displayName: true, email: true } },
            },
          },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('Member is already assigned to this task');
      }
      throw err;
    }

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'task.assigned',
      targetType: 'task_assignment',
      targetId: created.id,
      scopeType: 'project',
      scopeId: existing.projectId,
      outcome: 'mutated',
      metadata: { taskId: existing.id, membershipId: input.membershipId },
      requestId: requestId ?? null,
    });

    return {
      id: created.id,
      workspaceId: created.workspaceId,
      taskId: created.taskId,
      membershipId: created.membershipId,
      userId: created.workspaceMembership.user.id,
      displayName: created.workspaceMembership.user.displayName,
      email: created.workspaceMembership.user.email,
      jobTitle: created.workspaceMembership.jobTitle,
      department: created.workspaceMembership.department,
      workspaceMembershipStatus: created.workspaceMembership.status,
      status: created.status,
      assignedByUserId: created.assignedByUserId,
      removedByUserId: created.removedByUserId,
      assignedAt: created.assignedAt.toISOString(),
      removedAt: null,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  },

  async unassignMember(
    context: WorkspaceContext,
    taskId: string,
    membershipId: string,
    requestId?: string | null,
  ): Promise<void> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    const perms = existing
      ? await getTaskPermissions(context.userId, context.workspaceId, existing.projectId, existing.id)
      : { canCreate: false, canUpdate: false, canDelete: false, canAssign: false };
    taskAccessPolicy.assertCanAssignTask(toTaskSubject(existing), perms.canAssign);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const active = await prisma.taskAssignment.findFirst({
      where: {
        workspaceId: context.workspaceId,
        taskId: existing.id,
        membershipId,
        status: 'active',
      },
    });
    if (!active) {
      throw new NotFoundError('Active task assignment not found');
    }

    await prisma.taskAssignment.update({
      where: { id: active.id },
      data: {
        status: 'removed',
        removedAt: new Date(),
        removedByUserId: context.userId,
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'task.unassigned',
      targetType: 'task_assignment',
      targetId: active.id,
      scopeType: 'project',
      scopeId: existing.projectId,
      outcome: 'mutated',
      metadata: { taskId: existing.id, membershipId },
      requestId: requestId ?? null,
    });
  },

  async listComments(context: WorkspaceContext, taskId: string): Promise<TaskCommentDto[]> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    taskAccessPolicy.assertCanViewTask(toTaskSubject(existing));
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const rows = await tasksRepository.listComments(context.workspaceId, existing.id);
    return rows.map((c) => ({
      id: c.id,
      workspaceId: c.workspaceId,
      taskId: c.taskId,
      authorMembershipId: c.authorMembershipId,
      authorUserId: c.authorUserId,
      authorDisplayName:
        c.authorMembership?.user.displayName ?? c.author?.displayName ?? 'Deleted User',
      authorEmail: c.authorMembership?.user.email ?? c.author?.email ?? null,
      body: c.body,
      editedAt: c.editedAt ? c.editedAt.toISOString() : null,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  },

  async createComment(
    context: WorkspaceContext,
    taskId: string,
    input: CreateTaskCommentInput,
  ): Promise<TaskCommentDto> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    const perms = existing
      ? await getTaskPermissions(context.userId, context.workspaceId, existing.projectId, existing.id)
      : { canCreate: false, canUpdate: false, canDelete: false, canAssign: false };
    taskAccessPolicy.assertCanComment(toTaskSubject(existing), perms.canUpdate);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const created = await prisma.taskComment.create({
      data: {
        workspaceId: context.workspaceId,
        taskId: existing.id,
        authorMembershipId: context.membershipId,
        authorUserId: context.userId,
        body: input.body,
      },
      include: {
        authorMembership: {
          include: { user: { select: { id: true, displayName: true, email: true } } },
        },
        author: { select: { id: true, displayName: true, email: true } },
      },
    });

    return {
      id: created.id,
      workspaceId: created.workspaceId,
      taskId: created.taskId,
      authorMembershipId: created.authorMembershipId,
      authorUserId: created.authorUserId,
      authorDisplayName:
        created.authorMembership?.user.displayName ?? created.author?.displayName ?? 'User',
      authorEmail: created.authorMembership?.user.email ?? created.author?.email ?? null,
      body: created.body,
      editedAt: null,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  },

  async updateComment(
    context: WorkspaceContext,
    taskId: string,
    commentId: string,
    input: UpdateTaskCommentInput,
  ): Promise<TaskCommentDto> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    taskAccessPolicy.assertCanViewTask(toTaskSubject(existing));
    if (!existing) {
      throw new NotFoundError('Task not found');
    }
    taskAccessPolicy.assertProjectNotArchived(existing.project.archivedAt, 'edit comments');
    taskAccessPolicy.assertTaskNotArchived(existing.archivedAt, 'edit comments');

    const comment = await prisma.taskComment.findFirst({
      where: { id: commentId, workspaceId: context.workspaceId, taskId: existing.id, deletedAt: null },
    });
    if (!comment) {
      throw new NotFoundError('Comment not found');
    }
    if (comment.authorMembershipId !== context.membershipId) {
      throw new ForbiddenError('You can only edit your own comments');
    }

    const updated = await prisma.taskComment.update({
      where: { id: comment.id },
      data: { body: input.body, editedAt: new Date() },
      include: {
        authorMembership: {
          include: { user: { select: { id: true, displayName: true, email: true } } },
        },
        author: { select: { id: true, displayName: true, email: true } },
      },
    });

    return {
      id: updated.id,
      workspaceId: updated.workspaceId,
      taskId: updated.taskId,
      authorMembershipId: updated.authorMembershipId,
      authorUserId: updated.authorUserId,
      authorDisplayName:
        updated.authorMembership?.user.displayName ?? updated.author?.displayName ?? 'User',
      authorEmail: updated.authorMembership?.user.email ?? updated.author?.email ?? null,
      body: updated.body,
      editedAt: updated.editedAt ? updated.editedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  },

  async deleteComment(
    context: WorkspaceContext,
    taskId: string,
    commentId: string,
  ): Promise<void> {
    const existing = await tasksRepository.findDetailById(
      context.workspaceId,
      taskId,
      context.membershipId,
    );
    taskAccessPolicy.assertCanViewTask(toTaskSubject(existing));
    if (!existing) {
      throw new NotFoundError('Task not found');
    }
    taskAccessPolicy.assertProjectNotArchived(existing.project.archivedAt, 'delete comments');
    taskAccessPolicy.assertTaskNotArchived(existing.archivedAt, 'delete comments');

    const comment = await prisma.taskComment.findFirst({
      where: { id: commentId, workspaceId: context.workspaceId, taskId: existing.id, deletedAt: null },
    });
    if (!comment) {
      throw new NotFoundError('Comment not found');
    }

    const perms = await getTaskPermissions(
      context.userId,
      context.workspaceId,
      existing.projectId,
      existing.id,
    );
    const myRole = existing.project.memberships[0]?.role ?? null;
    if (
      comment.authorMembershipId !== context.membershipId &&
      myRole !== 'lead' &&
      !perms.canDelete
    ) {
      throw new ForbiddenError('You can only delete your own comments');
    }

    await prisma.taskComment.update({
      where: { id: comment.id },
      data: { deletedAt: new Date() },
    });
  },
};
