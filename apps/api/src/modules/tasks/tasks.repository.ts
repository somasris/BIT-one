import type { Prisma } from '@prisma/client';
import type { ListMyTasksQuery, ListProjectTasksQuery } from '@bitone/shared';
import { prisma } from '../../lib/prisma.js';

const assigneeInclude = {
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

const taskListInclude = (callerMembershipId: string) => ({
  project: {
    select: {
      id: true,
      name: true,
      slug: true,
      visibility: true,
      archivedAt: true,
      memberships: {
        where: { membershipId: callerMembershipId, status: 'active' },
        select: { role: true },
      },
    },
  },
  milestone: {
    select: {
      id: true,
      title: true,
      status: true,
      targetDate: true,
      archivedAt: true,
    },
  },
  createdByMembership: {
    include: {
      user: { select: { displayName: true } },
    },
  },
  createdBy: {
    select: { displayName: true },
  },
  assignments: assigneeInclude,
  subtasks: {
    where: { archivedAt: null },
    select: { id: true, status: true },
  },
  _count: {
    select: {
      comments: { where: { deletedAt: null } },
    },
  },
});

export type TaskWithListMeta = Prisma.TaskGetPayload<{
  include: ReturnType<typeof taskListInclude>;
}>;

const taskDetailInclude = (callerMembershipId: string) => ({
  ...taskListInclude(callerMembershipId),
  parentTask: {
    select: { id: true, title: true },
  },
  subtasks: {
    where: { archivedAt: null },
    orderBy: [{ createdAt: 'asc' as const }],
    include: {
      assignments: assigneeInclude,
    },
  },
});

export type TaskWithDetailMeta = Prisma.TaskGetPayload<{
  include: ReturnType<typeof taskDetailInclude>;
}>;

function utcTodayDate(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function utcPlusDaysDate(days: number): Date {
  const d = utcTodayDate();
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function buildOrderBy(
  sortBy: string,
  sortOrder: 'asc' | 'desc',
): Prisma.TaskOrderByWithRelationInput[] {
  if (sortBy === 'dueDate') {
    return [{ dueDate: { sort: sortOrder, nulls: 'last' } }, { createdAt: 'desc' }];
  }
  if (sortBy === 'priority') {
    return [{ priority: sortOrder }, { createdAt: 'desc' }];
  }
  if (sortBy === 'status') {
    return [{ status: sortOrder }, { createdAt: 'desc' }];
  }
  if (sortBy === 'title') {
    return [{ title: sortOrder }];
  }
  if (sortBy === 'updatedAt') {
    return [{ updatedAt: sortOrder }];
  }
  return [{ createdAt: sortOrder }];
}

export const tasksRepository = {
  async findProjectAccess(workspaceId: string, projectId: string, callerMembershipId: string) {
    return prisma.project.findFirst({
      where: { id: projectId, workspaceId },
      select: {
        id: true,
        workspaceId: true,
        name: true,
        visibility: true,
        archivedAt: true,
        memberships: {
          where: { membershipId: callerMembershipId, status: 'active' },
          select: { role: true },
        },
      },
    });
  },

  async findDetailById(
    workspaceId: string,
    taskId: string,
    callerMembershipId: string,
  ): Promise<TaskWithDetailMeta | null> {
    return prisma.task.findFirst({
      where: { id: taskId, workspaceId },
      include: taskDetailInclude(callerMembershipId),
    });
  },

  async listProjectTasks(
    workspaceId: string,
    projectId: string,
    callerMembershipId: string,
    query: ListProjectTasksQuery,
  ): Promise<{ total: number; items: TaskWithListMeta[] }> {
    const today = utcTodayDate();
    const soon = utcPlusDaysDate(7);

    const where: Prisma.TaskWhereInput = {
      workspaceId,
      projectId,
      ...(query.archived === 'active' ? { archivedAt: null } : {}),
      ...(query.archived === 'archived' ? { archivedAt: { not: null } } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.milestoneId ? { milestoneId: query.milestoneId } : {}),
      ...(query.createdByMe ? { createdByMembershipId: callerMembershipId } : {}),
      ...(query.parentTaskId
        ? { parentTaskId: query.parentTaskId }
        : query.includeSubtasks
          ? {}
          : { parentTaskId: null }),
      ...(query.assigneeMembershipId
        ? {
            assignments: {
              some: {
                membershipId: query.assigneeMembershipId,
                status: 'active',
              },
            },
          }
        : {}),
      ...(query.overdue
        ? {
            archivedAt: null,
            status: { notIn: ['completed', 'cancelled'] },
            dueDate: { lt: today },
          }
        : {}),
      ...(query.dueSoon
        ? {
            archivedAt: null,
            status: { notIn: ['completed', 'cancelled'] },
            dueDate: { gte: today, lte: soon },
          }
        : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.task.count({ where }),
      prisma.task.findMany({
        where,
        include: taskListInclude(callerMembershipId),
        orderBy: buildOrderBy(query.sortBy, query.sortOrder),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return { total, items };
  },

  async listMyTasks(
    workspaceId: string,
    callerMembershipId: string,
    query: ListMyTasksQuery,
  ): Promise<{ total: number; items: TaskWithListMeta[] }> {
    const today = utcTodayDate();
    const soon = utcPlusDaysDate(7);

    const scopeFilter: Prisma.TaskWhereInput =
      query.scope === 'assigned'
        ? { assignments: { some: { membershipId: callerMembershipId, status: 'active' } } }
        : query.scope === 'created'
          ? { createdByMembershipId: callerMembershipId }
          : {
              OR: [
                { assignments: { some: { membershipId: callerMembershipId, status: 'active' } } },
                { createdByMembershipId: callerMembershipId },
              ],
            };

    const where: Prisma.TaskWhereInput = {
      workspaceId,
      ...(query.projectId ? { projectId: query.projectId } : {}),
      project: {
        OR: [
          { visibility: 'public' },
          { memberships: { some: { membershipId: callerMembershipId, status: 'active' } } },
        ],
      },
      AND: [
        scopeFilter,
        ...(query.archived === 'active' ? [{ archivedAt: null }] : []),
        ...(query.archived === 'archived' ? [{ archivedAt: { not: null } }] : []),
        ...(query.status ? [{ status: query.status }] : []),
        ...(query.priority ? [{ priority: query.priority }] : []),
        ...(query.overdue
          ? [
              {
                archivedAt: null,
                status: { notIn: ['completed', 'cancelled'] },
                dueDate: { lt: today },
              },
            ]
          : []),
        ...(query.dueSoon
          ? [
              {
                archivedAt: null,
                status: { notIn: ['completed', 'cancelled'] },
                dueDate: { gte: today, lte: soon },
              },
            ]
          : []),
        ...(query.q
          ? [
              {
                OR: [
                  { title: { contains: query.q, mode: 'insensitive' as const } },
                  { description: { contains: query.q, mode: 'insensitive' as const } },
                ],
              },
            ]
          : []),
      ],
    };

    const [total, items] = await Promise.all([
      prisma.task.count({ where }),
      prisma.task.findMany({
        where,
        include: taskListInclude(callerMembershipId),
        orderBy: buildOrderBy(query.sortBy, query.sortOrder),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return { total, items };
  },

  async listMemberTasks(
    workspaceId: string,
    targetMembershipId: string,
    callerMembershipId: string,
  ): Promise<TaskWithListMeta[]> {
    return prisma.task.findMany({
      where: {
        workspaceId,
        archivedAt: null,
        assignments: {
          some: { membershipId: targetMembershipId, status: 'active' },
        },
        project: {
          OR: [
            { visibility: 'public' },
            { memberships: { some: { membershipId: callerMembershipId, status: 'active' } } },
          ],
        },
      },
      include: taskListInclude(callerMembershipId),
      orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 50,
    });
  },

  async listAssignments(
    workspaceId: string,
    taskId: string,
    status: 'active' | 'removed' | 'all',
  ) {
    return prisma.taskAssignment.findMany({
      where: {
        workspaceId,
        taskId,
        ...(status === 'all' ? {} : { status }),
      },
      include: {
        workspaceMembership: {
          include: {
            user: { select: { id: true, displayName: true, email: true } },
          },
        },
      },
      orderBy: [{ status: 'asc' }, { assignedAt: 'desc' }],
    });
  },

  async listComments(workspaceId: string, taskId: string) {
    return prisma.taskComment.findMany({
      where: {
        workspaceId,
        taskId,
        deletedAt: null,
      },
      include: {
        authorMembership: {
          include: {
            user: { select: { id: true, displayName: true, email: true } },
          },
        },
        author: {
          select: { id: true, displayName: true, email: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  },
};
