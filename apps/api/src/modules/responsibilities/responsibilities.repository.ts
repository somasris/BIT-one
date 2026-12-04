import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

export interface ListResponsibilitiesFilter {
  workspaceId: string;
  callerMembershipId: string;
  page: number;
  limit: number;
  q?: string;
  category?: string;
  scopeType?: string;
  scopeId?: string;
  status?: string;
  unassignedOnly?: boolean;
  sortBy: 'name' | 'createdAt' | 'category';
  sortOrder: 'asc' | 'desc';
}

export const responsibilityAssignmentInclude = {
  responsibility: {
    select: {
      id: true,
      name: true,
      slug: true,
      category: true,
      scopeType: true,
      scopeId: true,
    },
  },
  workspaceMembership: {
    select: {
      id: true,
      userId: true,
      status: true,
      jobTitle: true,
      department: true,
      user: {
        select: {
          displayName: true,
          email: true,
        },
      },
    },
  },
} satisfies Prisma.ResponsibilityAssignmentInclude;

export const responsibilitiesRepository = {
  async findCallerVisibleGroupIds(
    workspaceId: string,
    callerMembershipId: string,
  ): Promise<Set<string>> {
    const memberships = await prisma.groupMembership.findMany({
      where: { workspaceId, membershipId: callerMembershipId },
      select: { groupId: true },
    });
    return new Set(memberships.map((m) => m.groupId));
  },

  async findGroupInWorkspace(workspaceId: string, groupId: string) {
    return prisma.group.findUnique({
      where: { workspaceId_id: { workspaceId, id: groupId } },
      select: {
        id: true,
        name: true,
        visibility: true,
        status: true,
      },
    });
  },

  async findGroupsByIds(workspaceId: string, groupIds: string[]) {
    if (groupIds.length === 0)
      return new Map<string, { id: string; name: string; visibility: string }>();
    const groups = await prisma.group.findMany({
      where: { workspaceId, id: { in: groupIds } },
      select: { id: true, name: true, visibility: true },
    });
    return new Map(groups.map((g) => [g.id, g]));
  },

  async findCallerVisibleProjectIds(
    workspaceId: string,
    callerMembershipId: string,
  ): Promise<Set<string>> {
    const memberships = await prisma.projectMembership.findMany({
      where: { workspaceId, membershipId: callerMembershipId, status: 'active' },
      select: { projectId: true },
    });
    return new Set(memberships.map((m) => m.projectId));
  },

  async findProjectInWorkspace(workspaceId: string, projectId: string) {
    return prisma.project.findUnique({
      where: { workspaceId_id: { workspaceId, id: projectId } },
      select: {
        id: true,
        name: true,
        visibility: true,
        status: true,
        archivedAt: true,
      },
    });
  },

  async findProjectsByIds(workspaceId: string, projectIds: string[]) {
    if (projectIds.length === 0)
      return new Map<string, { id: string; name: string; visibility: string }>();
    const projects = await prisma.project.findMany({
      where: { workspaceId, id: { in: projectIds } },
      select: { id: true, name: true, visibility: true },
    });
    return new Map(projects.map((p) => [p.id, p]));
  },

  async list(filter: ListResponsibilitiesFilter) {
    const callerGroupIds = await this.findCallerVisibleGroupIds(
      filter.workspaceId,
      filter.callerMembershipId,
    );

    const privateGroups = await prisma.group.findMany({
      where: { workspaceId: filter.workspaceId, visibility: 'private' },
      select: { id: true },
    });
    const hiddenPrivateGroupIds = privateGroups
      .map((g) => g.id)
      .filter((id) => !callerGroupIds.has(id));

    const callerProjectIds = await this.findCallerVisibleProjectIds(
      filter.workspaceId,
      filter.callerMembershipId,
    );
    const privateProjects = await prisma.project.findMany({
      where: { workspaceId: filter.workspaceId, visibility: 'private' },
      select: { id: true },
    });
    const hiddenPrivateProjectIds = privateProjects
      .map((p) => p.id)
      .filter((id) => !callerProjectIds.has(id));

    const visibilityExclusions: Prisma.ResponsibilityWhereInput[] = [];
    if (hiddenPrivateGroupIds.length > 0) {
      visibilityExclusions.push({
        NOT: { scopeType: 'group', scopeId: { in: hiddenPrivateGroupIds } },
      });
    }
    if (hiddenPrivateProjectIds.length > 0) {
      visibilityExclusions.push({
        NOT: { scopeType: 'project', scopeId: { in: hiddenPrivateProjectIds } },
      });
    }

    const where: Prisma.ResponsibilityWhereInput = {
      workspaceId: filter.workspaceId,
      ...(filter.category ? { category: filter.category } : {}),
      ...(filter.scopeType ? { scopeType: filter.scopeType } : {}),
      ...(filter.scopeId ? { scopeId: filter.scopeId } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.q
        ? {
            OR: [
              { name: { contains: filter.q, mode: 'insensitive' } },
              { description: { contains: filter.q, mode: 'insensitive' } },
              { typeLabel: { contains: filter.q, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(visibilityExclusions.length > 0 ? { AND: visibilityExclusions } : {}),
      ...(filter.unassignedOnly
        ? {
            assignments: {
              none: {
                status: { in: ['active', 'scheduled'] },
              },
            },
          }
        : {}),
    };

    const orderBy: Prisma.ResponsibilityOrderByWithRelationInput = {
      [filter.sortBy]: filter.sortOrder,
    };

    const [total, items] = await prisma.$transaction([
      prisma.responsibility.count({ where }),
      prisma.responsibility.findMany({
        where,
        orderBy,
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
        include: {
          assignments: {
            where: { status: { in: ['active', 'scheduled'] } },
            orderBy: [{ isInCharge: 'desc' }, { startsAt: 'asc' }],
            include: {
              workspaceMembership: {
                select: {
                  id: true,
                  userId: true,
                  status: true,
                  user: { select: { displayName: true, email: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    const groupIds = Array.from(
      new Set(
        items
          .filter((item) => item.scopeType === 'group' && item.scopeId)
          .map((item) => item.scopeId as string),
      ),
    );
    const groupMap = await this.findGroupsByIds(filter.workspaceId, groupIds);
    const projectIds = Array.from(
      new Set(
        items
          .filter((item) => item.scopeType === 'project' && item.scopeId)
          .map((item) => item.scopeId as string),
      ),
    );
    const projectMap = await this.findProjectsByIds(filter.workspaceId, projectIds);

    return { total, items, groupMap, projectMap };
  },

  async findById(workspaceId: string, responsibilityId: string) {
    return prisma.responsibility.findUnique({
      where: { workspaceId_id: { workspaceId, id: responsibilityId } },
      include: {
        assignments: {
          where: { status: { in: ['active', 'scheduled'] } },
          orderBy: [{ isInCharge: 'desc' }, { startsAt: 'asc' }],
          include: responsibilityAssignmentInclude,
        },
      },
    });
  },

  async findBySlug(workspaceId: string, slug: string) {
    return prisma.responsibility.findUnique({
      where: { workspaceId_slug: { workspaceId, slug } },
    });
  },

  async findActiveMembership(workspaceId: string, membershipId: string) {
    return prisma.workspaceMembership.findUnique({
      where: { workspaceId_id: { workspaceId, id: membershipId } },
      include: {
        user: { select: { id: true, displayName: true, email: true } },
      },
    });
  },

  async listAssignments(
    workspaceId: string,
    responsibilityId: string,
    page: number,
    limit: number,
    includeHistory: boolean,
  ) {
    const where: Prisma.ResponsibilityAssignmentWhereInput = {
      workspaceId,
      responsibilityId,
      ...(includeHistory ? {} : { status: { in: ['active', 'scheduled'] } }),
    };

    const [total, items] = await prisma.$transaction([
      prisma.responsibilityAssignment.count({ where }),
      prisma.responsibilityAssignment.findMany({
        where,
        orderBy: [{ isInCharge: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: responsibilityAssignmentInclude,
      }),
    ]);

    return { total, items };
  },

  async listMemberResponsibilities(
    workspaceId: string,
    membershipId: string,
    callerMembershipId: string,
    includeHistory: boolean,
  ) {
    const callerGroupIds = await this.findCallerVisibleGroupIds(workspaceId, callerMembershipId);
    const privateGroups = await prisma.group.findMany({
      where: { workspaceId, visibility: 'private' },
      select: { id: true },
    });
    const hiddenPrivateGroupIds = privateGroups
      .map((g) => g.id)
      .filter((id) => !callerGroupIds.has(id));

    const callerProjectIds = await this.findCallerVisibleProjectIds(
      workspaceId,
      callerMembershipId,
    );
    const privateProjects = await prisma.project.findMany({
      where: { workspaceId, visibility: 'private' },
      select: { id: true },
    });
    const hiddenPrivateProjectIds = privateProjects
      .map((p) => p.id)
      .filter((id) => !callerProjectIds.has(id));

    const respExclusions: Prisma.ResponsibilityWhereInput[] = [];
    if (hiddenPrivateGroupIds.length > 0) {
      respExclusions.push({
        NOT: { scopeType: 'group', scopeId: { in: hiddenPrivateGroupIds } },
      });
    }
    if (hiddenPrivateProjectIds.length > 0) {
      respExclusions.push({
        NOT: { scopeType: 'project', scopeId: { in: hiddenPrivateProjectIds } },
      });
    }

    const items = await prisma.responsibilityAssignment.findMany({
      where: {
        workspaceId,
        membershipId,
        ...(includeHistory ? {} : { status: { in: ['active', 'scheduled'] } }),
        ...(respExclusions.length > 0
          ? {
              responsibility: {
                AND: respExclusions,
              },
            }
          : {}),
      },
      orderBy: [{ isInCharge: 'desc' }, { createdAt: 'desc' }],
      include: responsibilityAssignmentInclude,
    });

    const groupIds = Array.from(
      new Set(
        items
          .filter(
            (item) => item.responsibility.scopeType === 'group' && item.responsibility.scopeId,
          )
          .map((item) => item.responsibility.scopeId as string),
      ),
    );
    const groupMap = await this.findGroupsByIds(workspaceId, groupIds);
    const projectIds = Array.from(
      new Set(
        items
          .filter(
            (item) => item.responsibility.scopeType === 'project' && item.responsibility.scopeId,
          )
          .map((item) => item.responsibility.scopeId as string),
      ),
    );
    const projectMap = await this.findProjectsByIds(workspaceId, projectIds);

    return { items, groupMap, projectMap };
  },
};
