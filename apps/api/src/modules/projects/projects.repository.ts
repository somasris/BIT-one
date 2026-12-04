import { Prisma } from '@prisma/client';
import type { ListProjectMembersQuery, ListProjectsQuery } from '@bitone/shared';
import { prisma } from '../../lib/prisma.js';

const projectInclude = {
  ownerMembership: {
    include: {
      user: {
        select: {
          id: true,
          displayName: true,
          email: true,
        },
      },
    },
  },
  memberships: {
    where: {
      status: 'active',
    },
    select: {
      id: true,
      membershipId: true,
      role: true,
      status: true,
    },
  },
} satisfies Prisma.ProjectInclude;

export type ProjectWithMeta = Prisma.ProjectGetPayload<{
  include: typeof projectInclude;
}>;

export const projectsRepository = {
  async findById(workspaceId: string, projectId: string): Promise<ProjectWithMeta | null> {
    return prisma.project.findFirst({
      where: {
        id: projectId,
        workspaceId,
      },
      include: projectInclude,
    });
  },

  async findBySlug(workspaceId: string, slug: string) {
    return prisma.project.findUnique({
      where: {
        workspaceId_slug: {
          workspaceId,
          slug,
        },
      },
      select: { id: true, slug: true },
    });
  },

  async findWorkspaceMembership(workspaceId: string, membershipId: string) {
    return prisma.workspaceMembership.findFirst({
      where: {
        id: membershipId,
        workspaceId,
      },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            email: true,
            isActive: true,
          },
        },
      },
    });
  },

  async list(workspaceId: string, callerMembershipId: string, query: ListProjectsQuery) {
    const andConditions: Prisma.ProjectWhereInput[] = [
      { workspaceId },
      {
        OR: [
          { visibility: 'public' },
          {
            visibility: 'private',
            memberships: {
              some: {
                membershipId: callerMembershipId,
                status: 'active',
              },
            },
          },
        ],
      },
    ];

    if (query.archived === 'active') {
      andConditions.push({ archivedAt: null });
    } else if (query.archived === 'archived') {
      andConditions.push({ archivedAt: { not: null } });
    }

    if (query.status) {
      andConditions.push({ status: query.status });
    }

    if (query.visibility) {
      andConditions.push({ visibility: query.visibility });
    }

    if (query.ownerMembershipId) {
      andConditions.push({ ownerMembershipId: query.ownerMembershipId });
    }

    if (query.membership === 'mine') {
      andConditions.push({
        memberships: {
          some: {
            membershipId: callerMembershipId,
            status: 'active',
          },
        },
      });
    }

    if (query.q) {
      andConditions.push({
        OR: [
          { name: { contains: query.q, mode: 'insensitive' } },
          { slug: { contains: query.q, mode: 'insensitive' } },
          { description: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.ProjectWhereInput = { AND: andConditions };
    const skip = (query.page - 1) * query.limit;

    if (query.sortBy === 'memberCount') {
      const allMatching = await prisma.project.findMany({
        where,
        include: projectInclude,
      });
      allMatching.sort((a, b) => {
        const diff = a.memberships.length - b.memberships.length;
        if (diff !== 0) return query.sortOrder === 'asc' ? diff : -diff;
        return a.name.localeCompare(b.name);
      });
      return {
        total: allMatching.length,
        items: allMatching.slice(skip, skip + query.limit),
      };
    }

    const orderBy: Prisma.ProjectOrderByWithRelationInput =
      query.sortBy === 'createdAt'
        ? { createdAt: query.sortOrder }
        : query.sortBy === 'targetDate'
          ? { targetDate: query.sortOrder }
          : { name: query.sortOrder };

    const [total, items] = await prisma.$transaction([
      prisma.project.count({ where }),
      prisma.project.findMany({
        where,
        include: projectInclude,
        orderBy,
        skip,
        take: query.limit,
      }),
    ]);

    return { total, items };
  },

  async listMembers(workspaceId: string, projectId: string, query: ListProjectMembersQuery) {
    const where: Prisma.ProjectMembershipWhereInput = {
      workspaceId,
      projectId,
      status: query.status,
      ...(query.role ? { role: query.role } : {}),
      ...(query.q
        ? {
            workspaceMembership: {
              user: {
                OR: [
                  { displayName: { contains: query.q, mode: 'insensitive' } },
                  { email: { contains: query.q, mode: 'insensitive' } },
                ],
              },
            },
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [total, items] = await prisma.$transaction([
      prisma.projectMembership.count({ where }),
      prisma.projectMembership.findMany({
        where,
        include: {
          workspaceMembership: {
            include: {
              user: {
                select: {
                  id: true,
                  displayName: true,
                  email: true,
                },
              },
            },
          },
        },
        orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
        skip,
        take: query.limit,
      }),
    ]);

    return { total, items };
  },

  async listMemberProjects(
    workspaceId: string,
    targetMembershipId: string,
    callerMembershipId: string,
  ) {
    return prisma.project.findMany({
      where: {
        workspaceId,
        archivedAt: null,
        AND: [
          {
            memberships: {
              some: {
                membershipId: targetMembershipId,
                status: 'active',
              },
            },
          },
          {
            OR: [
              { visibility: 'public' },
              {
                visibility: 'private',
                memberships: {
                  some: {
                    membershipId: callerMembershipId,
                    status: 'active',
                  },
                },
              },
            ],
          },
        ],
      },
      include: projectInclude,
      orderBy: { name: 'asc' },
    });
  },

  async getProjectResponsibilitySummary(workspaceId: string, projectId: string) {
    const responsibilities = await prisma.responsibility.findMany({
      where: {
        workspaceId,
        scopeType: 'project',
        scopeId: projectId,
        status: 'active',
      },
      include: {
        assignments: {
          where: {
            status: 'active',
            isInCharge: true,
          },
          include: {
            workspaceMembership: {
              include: {
                user: {
                  select: {
                    id: true,
                    displayName: true,
                    email: true,
                  },
                },
              },
            },
          },
          take: 1,
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const firstInCharge = responsibilities.flatMap((r) => r.assignments)[0] ?? null;

    return {
      responsibilityCount: responsibilities.length,
      inChargeSummary: firstInCharge
        ? {
            assignmentId: firstInCharge.id,
            membershipId: firstInCharge.membershipId,
            userId: firstInCharge.workspaceMembership.user.id,
            displayName: firstInCharge.workspaceMembership.user.displayName,
            email: firstInCharge.workspaceMembership.user.email,
            membershipStatus: firstInCharge.workspaceMembership.status,
            isInCharge: firstInCharge.isInCharge,
            status: firstInCharge.status,
            startsAt: firstInCharge.startsAt.toISOString(),
            endsAt: firstInCharge.endsAt ? firstInCharge.endsAt.toISOString() : null,
          }
        : null,
    };
  },
};
