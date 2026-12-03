import { prisma } from '../../lib/prisma.js';

export const workspaceRepository = {
  async listWorkspacesForUser(userId: string, includeInactive: boolean) {
    return prisma.workspace.findMany({
      where: {
        deletedAt: null,
        ...(includeInactive ? {} : { status: 'active' }),
        memberships: {
          some: {
            userId,
            status: 'active',
          },
        },
      },
      include: {
        memberships: {
          where: { userId },
          select: { id: true, status: true },
        },
        _count: {
          select: {
            memberships: {
              where: { status: 'active' },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  async listAllWorkspaces(userId: string, includeInactive: boolean) {
    return prisma.workspace.findMany({
      where: {
        deletedAt: null,
        ...(includeInactive ? {} : { status: 'active' }),
      },
      include: {
        memberships: {
          where: { userId },
          select: { id: true, status: true },
        },
        _count: {
          select: {
            memberships: {
              where: { status: 'active' },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  async findWorkspaceById(workspaceId: string, userId?: string) {
    return prisma.workspace.findFirst({
      where: { id: workspaceId, deletedAt: null },
      include: {
        settings: true,
        memberships: userId
          ? {
              where: { userId },
              select: { id: true, status: true },
            }
          : false,
        _count: {
          select: {
            memberships: {
              where: { status: 'active' },
            },
          },
        },
      },
    });
  },

  async findWorkspaceBySlug(slug: string) {
    return prisma.workspace.findUnique({
      where: { slug },
      select: { id: true, slug: true },
    });
  },

  async findSystemWorkspaceRole(key: string) {
    return prisma.role.findFirst({
      where: {
        key,
        scopeType: 'workspace',
        scopeId: null,
        isActive: true,
      },
    });
  },

  async findRoleById(roleId: string) {
    return prisma.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });
  },

  async findSettings(workspaceId: string) {
    return prisma.workspaceSettings.findUnique({
      where: { workspaceId },
    });
  },

  async listMembers(workspaceId: string) {
    return prisma.workspaceMembership.findMany({
      where: { workspaceId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
  },

  async listWorkspaceRoleAssignments(workspaceId: string) {
    return prisma.userRoleAssignment.findMany({
      where: {
        scopeType: 'workspace',
        scopeId: workspaceId,
        revokedAt: null,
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
  },

  async findMembershipById(workspaceId: string, membershipId: string) {
    return prisma.workspaceMembership.findFirst({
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
      },
    });
  },

  async findMembershipByUser(workspaceId: string, userId: string) {
    return prisma.workspaceMembership.findUnique({
      where: {
        workspaceId_userId: { workspaceId, userId },
      },
    });
  },

  async listInvitations(workspaceId: string) {
    return prisma.workspaceInvitation.findMany({
      where: { workspaceId },
      include: {
        role: { select: { id: true, key: true, name: true } },
        invitedBy: { select: { id: true, displayName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findInvitationById(workspaceId: string, invitationId: string) {
    return prisma.workspaceInvitation.findFirst({
      where: { id: invitationId, workspaceId },
      include: {
        workspace: { select: { id: true, name: true, slug: true, status: true } },
        role: { select: { id: true, key: true, name: true } },
        invitedBy: { select: { id: true, displayName: true } },
      },
    });
  },

  async findPendingInvitationsForEmail(email: string) {
    return prisma.workspaceInvitation.findMany({
      where: {
        email: email.toLowerCase(),
        status: 'pending',
        expiresAt: { gt: new Date() },
        workspace: {
          status: 'active',
          deletedAt: null,
        },
      },
      include: {
        workspace: { select: { id: true, name: true, slug: true } },
        role: { select: { id: true, key: true, name: true } },
        invitedBy: { select: { displayName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findInvitationByTokenHash(tokenHash: string) {
    return prisma.workspaceInvitation.findUnique({
      where: { tokenHash },
      include: {
        workspace: { select: { id: true, name: true, slug: true, status: true, deletedAt: true } },
        role: { select: { id: true, key: true, name: true } },
      },
    });
  },
};
