import type { Prisma } from '@prisma/client';
import type { ListMilestonesQuery } from '@bitone/shared';
import { prisma } from '../../lib/prisma.js';

const milestoneTaskAssigneeInclude = {
  where: { status: 'active' },
  orderBy: { assignedAt: 'asc' as const },
  include: {
    workspaceMembership: {
      include: {
        user: { select: { id: true, displayName: true, email: true } },
      },
    },
  },
};

const milestoneBaseInclude = (callerMembershipId: string) => ({
  project: {
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      visibility: true,
      archivedAt: true,
      startDate: true,
      targetDate: true,
      memberships: {
        where: { membershipId: callerMembershipId, status: 'active' },
        select: { role: true },
      },
    },
  },
  ownerMembership: {
    include: {
      user: { select: { id: true, displayName: true, email: true } },
    },
  },
  tasks: {
    where: { archivedAt: null },
    orderBy: [{ dueDate: 'asc' as const }, { createdAt: 'asc' as const }],
    include: {
      assignments: milestoneTaskAssigneeInclude,
    },
  },
});

export type MilestoneWithMeta = Prisma.MilestoneGetPayload<{
  include: ReturnType<typeof milestoneBaseInclude>;
}>;

function toDateOnlyValue(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

function utcTodayDate(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export const milestonesRepository = {
  async findProjectAccess(workspaceId: string, projectId: string, callerMembershipId: string) {
    return prisma.project.findFirst({
      where: { id: projectId, workspaceId },
      select: {
        id: true,
        workspaceId: true,
        name: true,
        slug: true,
        status: true,
        visibility: true,
        archivedAt: true,
        startDate: true,
        targetDate: true,
        memberships: {
          where: { membershipId: callerMembershipId, status: 'active' },
          select: { role: true },
        },
      },
    });
  },

  async findDetailById(
    workspaceId: string,
    milestoneId: string,
    callerMembershipId: string,
  ): Promise<MilestoneWithMeta | null> {
    return prisma.milestone.findFirst({
      where: { id: milestoneId, workspaceId },
      include: milestoneBaseInclude(callerMembershipId),
    });
  },

  async listMilestones(
    workspaceId: string,
    callerMembershipId: string,
    query: ListMilestonesQuery,
    scopedProjectId?: string,
  ): Promise<{ total: number; items: MilestoneWithMeta[] }> {
    const today = utcTodayDate();
    const effectiveProjectId = scopedProjectId ?? query.projectId;

    const where: Prisma.MilestoneWhereInput = {
      workspaceId,
      ...(effectiveProjectId ? { projectId: effectiveProjectId } : {}),
      ...(query.archived === 'active' ? { archivedAt: null } : {}),
      ...(query.archived === 'archived' ? { archivedAt: { not: null } } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.overdue
        ? {
            archivedAt: null,
            status: { notIn: ['completed', 'cancelled'] },
            targetDate: { lt: today },
          }
        : {}),
      ...(query.from ? { targetDate: { gte: toDateOnlyValue(query.from) } } : {}),
      ...(query.to ? { targetDate: { lte: toDateOnlyValue(query.to) } } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
      // Private project isolation (OD-7.1): non-members never see private project milestones
      project: {
        ...(query.archived === 'active' ? { archivedAt: null } : {}),
        OR: [
          { visibility: 'public' },
          {
            memberships: {
              some: { membershipId: callerMembershipId, status: 'active' },
            },
          },
        ],
      },
    };

    const [total, items] = await Promise.all([
      prisma.milestone.count({ where }),
      prisma.milestone.findMany({
        where,
        include: milestoneBaseInclude(callerMembershipId),
        orderBy: [{ targetDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return { total, items };
  },

  async listProjectMilestonesForTimeline(
    workspaceId: string,
    projectId: string,
    callerMembershipId: string,
    includeArchived: boolean,
  ): Promise<MilestoneWithMeta[]> {
    return prisma.milestone.findMany({
      where: {
        workspaceId,
        projectId,
        ...(includeArchived ? {} : { archivedAt: null }),
      },
      include: milestoneBaseInclude(callerMembershipId),
      orderBy: [
        { targetDate: { sort: 'asc', nulls: 'last' } },
        { startDate: { sort: 'asc', nulls: 'last' } },
        { createdAt: 'asc' },
      ],
    });
  },

  async listUnassignedProjectTasks(
    workspaceId: string,
    projectId: string,
    includeArchived: boolean,
  ) {
    return prisma.task.findMany({
      where: {
        workspaceId,
        projectId,
        milestoneId: null,
        ...(includeArchived ? {} : { archivedAt: null }),
      },
      orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
      include: {
        assignments: milestoneTaskAssigneeInclude,
      },
    });
  },
};
