import type { Prisma } from '@prisma/client';
import type { PeopleDirectoryQuery, UpdateMemberProfileInput } from '@bitone/shared';
import { prisma } from '../../lib/prisma.js';

export const peopleRepository = {
  async isGroupVisibleToMember(
    workspaceId: string,
    groupId: string,
    callerMembershipId: string,
  ): Promise<boolean> {
    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        workspaceId,
        OR: [
          { visibility: 'public' },
          {
            visibility: 'private',
            memberships: {
              some: {
                workspaceId,
                membershipId: callerMembershipId,
              },
            },
          },
        ],
      },
      select: { id: true },
    });
    return group !== null;
  },

  async listPeople(workspaceId: string, query: PeopleDirectoryQuery, callerMembershipId: string) {
    const statusFilter = query.status ?? 'active';

    const where: Prisma.WorkspaceMembershipWhereInput = {
      workspaceId,
      status: statusFilter,
    };

    if (query.q && query.q.trim().length > 0) {
      const term = query.q.trim();
      where.OR = [
        { user: { displayName: { contains: term, mode: 'insensitive' } } },
        { user: { email: { contains: term, mode: 'insensitive' } } },
        { jobTitle: { contains: term, mode: 'insensitive' } },
        { department: { contains: term, mode: 'insensitive' } },
      ];
    }

    if (query.groupId) {
      where.groupMemberships = {
        some: {
          workspaceId,
          groupId: query.groupId,
        },
      };
    }

    if (query.roleId) {
      where.user = {
        ...(where.user as Prisma.UserWhereInput | undefined),
        roleAssignments: {
          some: {
            scopeType: 'workspace',
            scopeId: workspaceId,
            roleId: query.roleId,
            revokedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        },
      };
    }

    const orderBy: Prisma.WorkspaceMembershipOrderByWithRelationInput =
      query.sortBy === 'joinedAt'
        ? { joinedAt: query.sortOrder }
        : { user: { displayName: query.sortOrder } };

    const skip = (query.page - 1) * query.limit;

    const [total, rows, assignments] = await Promise.all([
      prisma.workspaceMembership.count({ where }),
      prisma.workspaceMembership.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
            },
          },
          groupMemberships: {
            where: {
              group: {
                OR: [
                  { visibility: 'public' },
                  {
                    visibility: 'private',
                    memberships: {
                      some: {
                        workspaceId,
                        membershipId: callerMembershipId,
                      },
                    },
                  },
                ],
              },
            },
            select: { id: true },
          },
        },
      }),
      prisma.userRoleAssignment.findMany({
        where: {
          scopeType: 'workspace',
          scopeId: workspaceId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        include: {
          role: {
            select: {
              id: true,
              key: true,
              name: true,
            },
          },
        },
      }),
    ]);

    return { total, rows, assignments };
  },

  async findPersonProfile(
    workspaceId: string,
    membershipId: string,
    callerMembershipId: string,
  ) {
    const member = await prisma.workspaceMembership.findFirst({
      where: {
        id: membershipId,
        workspaceId,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
          },
        },
        groupMemberships: {
          where: {
            group: {
              OR: [
                { visibility: 'public' },
                {
                  visibility: 'private',
                  memberships: {
                    some: {
                      workspaceId,
                      membershipId: callerMembershipId,
                    },
                  },
                },
              ],
            },
          },
          include: {
            group: {
              select: {
                id: true,
                name: true,
                slug: true,
                visibility: true,
                status: true,
              },
            },
          },
          orderBy: {
            group: { name: 'asc' },
          },
        },
      },
    });

    if (!member) {
      return null;
    }

    const assignments = await prisma.userRoleAssignment.findMany({
      where: {
        userId: member.userId,
        scopeType: 'workspace',
        scopeId: workspaceId,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      include: {
        role: {
          select: {
            id: true,
            key: true,
            name: true,
          },
        },
      },
    });

    return { member, assignments };
  },

  async updateMemberProfile(
    workspaceId: string,
    membershipId: string,
    input: UpdateMemberProfileInput,
  ) {
    return prisma.workspaceMembership.update({
      where: {
        workspaceId_id: {
          workspaceId,
          id: membershipId,
        },
      },
      data: {
        ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
        ...(input.department !== undefined ? { department: input.department } : {}),
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
        ...(input.location !== undefined ? { location: input.location } : {}),
      },
    });
  },
};
