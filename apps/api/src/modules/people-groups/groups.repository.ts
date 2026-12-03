import type { Prisma } from '@prisma/client';
import type { ListGroupMembersQuery, ListGroupsQuery } from '@bitone/shared';
import { prisma } from '../../lib/prisma.js';

export const groupsRepository = {
  async listGroups(workspaceId: string, query: ListGroupsQuery, callerMembershipId: string) {
    const visibilityAccessFilter: Prisma.GroupWhereInput = {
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
    };

    const andConditions: Prisma.GroupWhereInput[] = [
      { workspaceId },
      { status: query.status },
      visibilityAccessFilter,
    ];

    if (query.visibility) {
      andConditions.push({ visibility: query.visibility });
    }

    if (query.membership === 'mine') {
      andConditions.push({
        memberships: {
          some: {
            workspaceId,
            membershipId: callerMembershipId,
          },
        },
      });
    }

    if (query.q && query.q.trim().length > 0) {
      const term = query.q.trim();
      andConditions.push({
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { slug: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.GroupWhereInput = { AND: andConditions };

    const orderBy: Prisma.GroupOrderByWithRelationInput =
      query.sortBy === 'createdAt'
        ? { createdAt: query.sortOrder }
        : query.sortBy === 'memberCount'
          ? { memberships: { _count: query.sortOrder } }
          : { name: query.sortOrder };

    const skip = (query.page - 1) * query.limit;

    const [total, rows] = await Promise.all([
      prisma.group.count({ where }),
      prisma.group.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
        include: {
          memberships: {
            where: { workspaceId },
            select: {
              membershipId: true,
              role: true,
            },
          },
        },
      }),
    ]);

    return { total, rows };
  },

  async findGroupById(workspaceId: string, groupId: string) {
    return prisma.group.findFirst({
      where: {
        id: groupId,
        workspaceId,
      },
      include: {
        memberships: {
          where: { workspaceId },
          select: {
            membershipId: true,
            role: true,
          },
        },
      },
    });
  },

  async findGroupBySlug(workspaceId: string, slug: string) {
    return prisma.group.findUnique({
      where: {
        workspaceId_slug: {
          workspaceId,
          slug,
        },
      },
      select: { id: true },
    });
  },

  async listGroupMembers(workspaceId: string, groupId: string, query: ListGroupMembersQuery) {
    const where: Prisma.GroupMembershipWhereInput = {
      workspaceId,
      groupId,
    };

    if (query.role) {
      where.role = query.role;
    }

    if (query.q && query.q.trim().length > 0) {
      const term = query.q.trim();
      where.workspaceMembership = {
        OR: [
          { user: { displayName: { contains: term, mode: 'insensitive' } } },
          { user: { email: { contains: term, mode: 'insensitive' } } },
          { jobTitle: { contains: term, mode: 'insensitive' } },
          { department: { contains: term, mode: 'insensitive' } },
        ],
      };
    }

    const skip = (query.page - 1) * query.limit;

    const [total, rows] = await Promise.all([
      prisma.groupMembership.count({ where }),
      prisma.groupMembership.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ role: 'asc' }, { workspaceMembership: { user: { displayName: 'asc' } } }],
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
      }),
    ]);

    return { total, rows };
  },
};
