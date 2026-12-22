import {
  createPaginationMeta,
  type CreateMilestoneInput,
  type ListMilestonesQuery,
  type UpdateMilestoneInput,
} from '@bitone/shared';
import type {
  MilestoneDetailDto,
  MilestoneOwnerSummaryDto,
  MilestoneProgressDto,
  MilestoneSummaryDto,
  MilestoneTaskItemDto,
  PaginationMeta,
  ProjectMemberRole,
  ProjectTimelineDto,
  TaskAssigneeSummaryDto,
  WorkspaceContext,
} from '@bitone/types';
import { BadRequestError, NotFoundError } from '../../errors/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { evaluatePermissions, hasPermission } from '../rbac/permission-evaluator.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import {
  milestoneAccessPolicy,
  type MilestoneAccessSubject,
  type ProjectMilestoneScopeSubject,
} from './milestone-access.policy.js';
import { milestonesRepository, type MilestoneWithMeta } from './milestones.repository.js';

function toDateOnlyString(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

function toDateOnlyValue(s: string | null | undefined): Date | null | undefined {
  if (s === undefined) return undefined;
  if (s === null) return null;
  return new Date(`${s}T00:00:00.000Z`);
}

function isMilestoneOverdue(
  targetDate: Date | null,
  status: string,
  archivedAt: Date | null,
): boolean {
  if (!targetDate || archivedAt !== null) return false;
  if (status === 'completed' || status === 'cancelled') return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return toDateOnlyString(targetDate)! < todayStr;
}

function isTaskOverdue(dueDate: Date | null, status: string, archivedAt: Date | null): boolean {
  if (!dueDate || archivedAt !== null) return false;
  if (status === 'completed' || status === 'cancelled') return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return toDateOnlyString(dueDate)! < todayStr;
}

function isTaskOutOfMilestoneBounds(
  taskStart: Date | null,
  taskDue: Date | null,
  milestoneStart: Date | null,
  milestoneTarget: Date | null,
): boolean {
  const tStart = toDateOnlyString(taskStart);
  const tDue = toDateOnlyString(taskDue);
  const mStart = toDateOnlyString(milestoneStart);
  const mTarget = toDateOnlyString(milestoneTarget);

  if (mStart) {
    if (tStart && tStart < mStart) return true;
    if (tDue && tDue < mStart) return true;
  }
  if (mTarget) {
    if (tStart && tStart > mTarget) return true;
    if (tDue && tDue > mTarget) return true;
  }
  return false;
}

/**
 * OD-9.4: Dynamic progress = completed eligible tasks / total eligible tasks * 100.
 * Excludes archived and cancelled tasks. Returns 0% when 0 eligible tasks exist.
 */
function calculateMilestoneProgress(
  tasks: Array<{ status: string; archivedAt: Date | null }>,
): MilestoneProgressDto {
  const eligible = tasks.filter((t) => t.archivedAt === null && t.status !== 'cancelled');
  const totalTaskCount = eligible.length;
  const completedTaskCount = eligible.filter((t) => t.status === 'completed').length;
  const progressPercent =
    totalTaskCount === 0 ? 0 : Math.round((completedTaskCount / totalTaskCount) * 100);
  return { totalTaskCount, completedTaskCount, progressPercent };
}

function mapAssignees(
  assignments: MilestoneWithMeta['tasks'][number]['assignments'],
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

function mapOwner(m: MilestoneWithMeta['ownerMembership']): MilestoneOwnerSummaryDto | null {
  if (!m) return null;
  return {
    membershipId: m.id,
    userId: m.user.id,
    displayName: m.user.displayName,
    email: m.user.email,
    workspaceMembershipStatus: m.status,
  };
}

function mapMilestoneSummary(m: MilestoneWithMeta): MilestoneSummaryDto {
  const myRole = (m.project.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;
  const progress = calculateMilestoneProgress(m.tasks);
  const outOfBoundsTaskCount = m.tasks.filter(
    (t) =>
      t.archivedAt === null &&
      t.status !== 'cancelled' &&
      isTaskOutOfMilestoneBounds(t.startDate, t.dueDate, m.startDate, m.targetDate),
  ).length;

  return {
    id: m.id,
    workspaceId: m.workspaceId,
    projectId: m.projectId,
    title: m.title,
    description: m.description,
    status: m.status,
    isArchived: m.archivedAt !== null,
    isOverdue: isMilestoneOverdue(m.targetDate, m.status, m.archivedAt),
    hasDateConflict: outOfBoundsTaskCount > 0,
    outOfBoundsTaskCount,
    startDate: toDateOnlyString(m.startDate),
    targetDate: toDateOnlyString(m.targetDate),
    completedAt: m.completedAt ? m.completedAt.toISOString() : null,
    archivedAt: m.archivedAt ? m.archivedAt.toISOString() : null,
    ownerMembershipId: m.ownerMembershipId,
    owner: mapOwner(m.ownerMembership),
    createdByUserId: m.createdByUserId,
    project: {
      id: m.project.id,
      name: m.project.name,
      slug: m.project.slug,
      visibility: m.project.visibility,
      isArchived: m.project.archivedAt !== null,
      myProjectRole: myRole,
    },
    progress,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

function mapMilestoneDetail(m: MilestoneWithMeta): MilestoneDetailDto {
  const summary = mapMilestoneSummary(m);
  const tasks: MilestoneTaskItemDto[] = m.tasks.map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    isArchived: t.archivedAt !== null,
    isOverdue: isTaskOverdue(t.dueDate, t.status, t.archivedAt),
    isOutOfMilestoneBounds: isTaskOutOfMilestoneBounds(
      t.startDate,
      t.dueDate,
      m.startDate,
      m.targetDate,
    ),
    startDate: toDateOnlyString(t.startDate),
    dueDate: toDateOnlyString(t.dueDate),
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    assignees: mapAssignees(t.assignments),
  }));
  return { ...summary, tasks };
}

function toMilestoneSubject(m: MilestoneWithMeta | null): MilestoneAccessSubject | null {
  if (!m) return null;
  const myRole = (m.project.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;
  return {
    projectVisibility: m.project.visibility,
    projectArchivedAt: m.project.archivedAt,
    milestoneArchivedAt: m.archivedAt,
    myProjectRole: myRole,
  };
}

async function getMilestonePermissions(userId: string, workspaceId: string, projectId: string) {
  const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
  const evalResult = evaluatePermissions(userId, assignments, {
    scopeType: 'project',
    scopeId: projectId,
    parentScopes: { workspace: workspaceId },
  });
  return {
    canRead: hasPermission(evalResult, 'milestone:read'),
    canCreate: hasPermission(evalResult, 'milestone:create'),
    canUpdate: hasPermission(evalResult, 'milestone:update'),
    canDelete: hasPermission(evalResult, 'milestone:delete'),
  };
}

async function validateMilestoneOwner(
  workspaceId: string,
  projectId: string,
  ownerMembershipId: string,
) {
  const member = await prisma.projectMembership.findFirst({
    where: {
      workspaceId,
      projectId,
      membershipId: ownerMembershipId,
      status: 'active',
      workspaceMembership: { status: 'active' },
    },
    select: { id: true },
  });
  if (!member) {
    throw new BadRequestError(
      'Milestone owner must be an active member of the project',
    );
  }
}

export const milestonesService = {
  async listWorkspaceMilestones(
    context: WorkspaceContext,
    query: ListMilestonesQuery,
  ): Promise<{ items: MilestoneSummaryDto[]; meta: PaginationMeta }> {
    const { total, items } = await milestonesRepository.listMilestones(
      context.workspaceId,
      context.membershipId,
      query,
    );
    return {
      items: items.map(mapMilestoneSummary),
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async listProjectMilestones(
    context: WorkspaceContext,
    projectId: string,
    query: ListMilestonesQuery,
  ): Promise<{ items: MilestoneSummaryDto[]; meta: PaginationMeta }> {
    const project = await milestonesRepository.findProjectAccess(
      context.workspaceId,
      projectId,
      context.membershipId,
    );
    const subject: ProjectMilestoneScopeSubject | null = project
      ? {
          visibility: project.visibility,
          archivedAt: project.archivedAt,
          myProjectRole: (project.memberships[0]?.role as ProjectMemberRole | undefined) ?? null,
        }
      : null;
    milestoneAccessPolicy.assertCanViewProject(subject);

    const { total, items } = await milestonesRepository.listMilestones(
      context.workspaceId,
      context.membershipId,
      query,
      projectId,
    );
    return {
      items: items.map(mapMilestoneSummary),
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async getMilestone(context: WorkspaceContext, milestoneId: string): Promise<MilestoneDetailDto> {
    const milestone = await milestonesRepository.findDetailById(
      context.workspaceId,
      milestoneId,
      context.membershipId,
    );
    milestoneAccessPolicy.assertCanViewMilestone(toMilestoneSubject(milestone));
    if (!milestone) {
      throw new NotFoundError('Milestone not found');
    }
    return mapMilestoneDetail(milestone);
  },

  async createMilestone(
    context: WorkspaceContext,
    projectId: string,
    input: CreateMilestoneInput,
    requestId?: string | null,
  ): Promise<MilestoneDetailDto> {
    const project = await milestonesRepository.findProjectAccess(
      context.workspaceId,
      projectId,
      context.membershipId,
    );
    const subject: ProjectMilestoneScopeSubject | null = project
      ? {
          visibility: project.visibility,
          archivedAt: project.archivedAt,
          myProjectRole: (project.memberships[0]?.role as ProjectMemberRole | undefined) ?? null,
        }
      : null;
    const perms = await getMilestonePermissions(context.userId, context.workspaceId, projectId);
    milestoneAccessPolicy.assertCanCreateInProject(subject, perms.canCreate);

    if (input.ownerMembershipId) {
      await validateMilestoneOwner(context.workspaceId, projectId, input.ownerMembershipId);
    }

    const completedAt = input.status === 'completed' ? new Date() : null;
    const created = await prisma.milestone.create({
      data: {
        workspaceId: context.workspaceId,
        projectId,
        title: input.title,
        description: input.description ?? null,
        status: input.status,
        startDate: toDateOnlyValue(input.startDate) ?? null,
        targetDate: toDateOnlyValue(input.targetDate) ?? null,
        completedAt,
        ownerMembershipId: input.ownerMembershipId ?? null,
        createdByUserId: context.userId,
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'milestone.created',
      targetType: 'milestone',
      targetId: created.id,
      scopeType: 'project',
      scopeId: projectId,
      outcome: 'mutated',
      metadata: { title: input.title, status: input.status },
      requestId: requestId ?? null,
    });

    return this.getMilestone(context, created.id);
  },

  async updateMilestone(
    context: WorkspaceContext,
    milestoneId: string,
    input: UpdateMilestoneInput,
    requestId?: string | null,
  ): Promise<MilestoneDetailDto> {
    const existing = await milestonesRepository.findDetailById(
      context.workspaceId,
      milestoneId,
      context.membershipId,
    );
    const perms = existing
      ? await getMilestonePermissions(context.userId, context.workspaceId, existing.projectId)
      : { canRead: false, canCreate: false, canUpdate: false, canDelete: false };
    milestoneAccessPolicy.assertCanUpdateMilestone(toMilestoneSubject(existing), perms.canUpdate);
    if (!existing) {
      throw new NotFoundError('Milestone not found');
    }

    const effectiveStart =
      input.startDate !== undefined ? input.startDate : toDateOnlyString(existing.startDate);
    const effectiveTarget =
      input.targetDate !== undefined ? input.targetDate : toDateOnlyString(existing.targetDate);
    if (effectiveStart && effectiveTarget && effectiveTarget < effectiveStart) {
      throw new BadRequestError('Target date must be on or after start date');
    }

    if (input.ownerMembershipId) {
      await validateMilestoneOwner(
        context.workspaceId,
        existing.projectId,
        input.ownerMembershipId,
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

    await prisma.milestone.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.startDate !== undefined
          ? { startDate: toDateOnlyValue(input.startDate) ?? null }
          : {}),
        ...(input.targetDate !== undefined
          ? { targetDate: toDateOnlyValue(input.targetDate) ?? null }
          : {}),
        ...(input.ownerMembershipId !== undefined
          ? { ownerMembershipId: input.ownerMembershipId }
          : {}),
        ...(nextCompletedAt !== undefined ? { completedAt: nextCompletedAt } : {}),
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'milestone.updated',
      targetType: 'milestone',
      targetId: existing.id,
      scopeType: 'project',
      scopeId: existing.projectId,
      outcome: 'mutated',
      metadata: { updatedFields: Object.keys(input) },
      requestId: requestId ?? null,
    });

    return this.getMilestone(context, existing.id);
  },

  async completeMilestone(
    context: WorkspaceContext,
    milestoneId: string,
    requestId?: string | null,
  ): Promise<MilestoneDetailDto> {
    return this.updateMilestone(context, milestoneId, { status: 'completed' }, requestId);
  },

  async reopenMilestone(
    context: WorkspaceContext,
    milestoneId: string,
    requestId?: string | null,
  ): Promise<MilestoneDetailDto> {
    return this.updateMilestone(context, milestoneId, { status: 'in_progress' }, requestId);
  },

  async archiveMilestone(
    context: WorkspaceContext,
    milestoneId: string,
    requestId?: string | null,
  ): Promise<MilestoneDetailDto> {
    const existing = await milestonesRepository.findDetailById(
      context.workspaceId,
      milestoneId,
      context.membershipId,
    );
    const perms = existing
      ? await getMilestonePermissions(context.userId, context.workspaceId, existing.projectId)
      : { canRead: false, canCreate: false, canUpdate: false, canDelete: false };
    milestoneAccessPolicy.assertCanArchiveOrRestore(
      toMilestoneSubject(existing),
      perms.canDelete,
      'archive',
    );
    if (!existing) {
      throw new NotFoundError('Milestone not found');
    }

    await prisma.milestone.update({
      where: { id: existing.id },
      data: { archivedAt: new Date() },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'milestone.archived',
      targetType: 'milestone',
      targetId: existing.id,
      scopeType: 'project',
      scopeId: existing.projectId,
      outcome: 'mutated',
      requestId: requestId ?? null,
    });

    return this.getMilestone(context, existing.id);
  },

  async restoreMilestone(
    context: WorkspaceContext,
    milestoneId: string,
    requestId?: string | null,
  ): Promise<MilestoneDetailDto> {
    const existing = await milestonesRepository.findDetailById(
      context.workspaceId,
      milestoneId,
      context.membershipId,
    );
    const perms = existing
      ? await getMilestonePermissions(context.userId, context.workspaceId, existing.projectId)
      : { canRead: false, canCreate: false, canUpdate: false, canDelete: false };
    milestoneAccessPolicy.assertCanArchiveOrRestore(
      toMilestoneSubject(existing),
      perms.canDelete,
      'restore',
    );
    if (!existing) {
      throw new NotFoundError('Milestone not found');
    }

    await prisma.milestone.update({
      where: { id: existing.id },
      data: { archivedAt: null },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'milestone.restored',
      targetType: 'milestone',
      targetId: existing.id,
      scopeType: 'project',
      scopeId: existing.projectId,
      outcome: 'mutated',
      requestId: requestId ?? null,
    });

    return this.getMilestone(context, existing.id);
  },

  async getProjectTimeline(
    context: WorkspaceContext,
    projectId: string,
    includeArchived = false,
  ): Promise<ProjectTimelineDto> {
    const project = await milestonesRepository.findProjectAccess(
      context.workspaceId,
      projectId,
      context.membershipId,
    );
    const myRole = (project?.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;
    milestoneAccessPolicy.assertCanViewProject(
      project
        ? {
            visibility: project.visibility,
            archivedAt: project.archivedAt,
            myProjectRole: myRole,
          }
        : null,
    );
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    const [milestonesRaw, unassignedRaw] = await Promise.all([
      milestonesRepository.listProjectMilestonesForTimeline(
        context.workspaceId,
        projectId,
        context.membershipId,
        includeArchived,
      ),
      milestonesRepository.listUnassignedProjectTasks(
        context.workspaceId,
        projectId,
        includeArchived,
      ),
    ]);

    const milestones = milestonesRaw.map(mapMilestoneDetail);
    const unassignedTasks: MilestoneTaskItemDto[] = unassignedRaw.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      isArchived: t.archivedAt !== null,
      isOverdue: isTaskOverdue(t.dueDate, t.status, t.archivedAt),
      isOutOfMilestoneBounds: false,
      startDate: toDateOnlyString(t.startDate),
      dueDate: toDateOnlyString(t.dueDate),
      completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      assignees: mapAssignees(t.assignments),
    }));

    const activeMilestones = milestones.filter((m) => !m.isArchived);
    const completedMilestones = activeMilestones.filter((m) => m.status === 'completed').length;
    const overdueMilestones = activeMilestones.filter((m) => m.isOverdue).length;
    const upcomingMilestones = activeMilestones.filter(
      (m) => m.status !== 'completed' && m.status !== 'cancelled' && !m.isOverdue && m.targetDate,
    ).length;

    const totalTasks = activeMilestones.reduce((sum, m) => sum + m.progress.totalTaskCount, 0);
    const completedTasks = activeMilestones.reduce(
      (sum, m) => sum + m.progress.completedTaskCount,
      0,
    );
    const overallProgressPercent =
      totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    return {
      project: {
        id: project.id,
        name: project.name,
        slug: project.slug,
        status: project.status,
        visibility: project.visibility,
        isArchived: project.archivedAt !== null,
        startDate: toDateOnlyString(project.startDate),
        targetDate: toDateOnlyString(project.targetDate),
        myProjectRole: myRole,
      },
      milestones,
      unassignedTasks,
      summary: {
        totalMilestones: activeMilestones.length,
        completedMilestones,
        overdueMilestones,
        upcomingMilestones,
        overallProgressPercent,
      },
    };
  },
};
