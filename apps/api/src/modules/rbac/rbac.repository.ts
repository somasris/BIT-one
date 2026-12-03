import type { Prisma } from '@prisma/client';
import type { PermissionEffect, PermissionScopeType } from '@bitone/types';
import { prisma } from '../../lib/prisma.js';
import type { EvaluableRoleAssignment } from './permission-evaluator.js';

export const rbacRepository = {
  async findActiveUserAssignmentsWithPermissions(
    userId: string,
    now: Date = new Date(),
  ): Promise<EvaluableRoleAssignment[]> {
    const rows = await prisma.userRoleAssignment.findMany({
      where: {
        userId,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        role: { isActive: true },
      },
      include: {
        role: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      roleId: row.roleId,
      roleKey: row.role.key,
      roleName: row.role.name,
      scopeType: row.scopeType as PermissionScopeType,
      scopeId: row.scopeId,
      roleScopeType: row.role.scopeType as PermissionScopeType,
      roleIsActive: row.role.isActive,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      permissions: row.role.permissions.map((rp) => ({
        key: rp.permission.key,
        effect: rp.effect as PermissionEffect,
      })),
    }));
  },

  async listPermissions() {
    return prisma.permission.findMany({
      orderBy: [{ resource: 'asc' }, { action: 'asc' }],
    });
  },

  async findPermissionsByKeys(keys: readonly string[]) {
    if (keys.length === 0) return [];
    return prisma.permission.findMany({
      where: { key: { in: [...keys] } },
    });
  },

  async listRoles(filter: {
    scopeType?: PermissionScopeType;
    scopeId?: string;
    includeInactive?: boolean;
  }) {
    return prisma.role.findMany({
      where: {
        ...(filter.scopeType ? { scopeType: filter.scopeType } : {}),
        ...(filter.scopeId !== undefined ? { scopeId: filter.scopeId } : {}),
        ...(!filter.includeInactive ? { isActive: true } : {}),
      },
      include: {
        _count: {
          select: { permissions: true },
        },
      },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });
  },

  async findRoleById(id: string) {
    return prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: true },
          orderBy: { permission: { key: 'asc' } },
        },
      },
    });
  },

  async findRoleByScopeAndKey(scopeType: string, scopeId: string | null, key: string) {
    return prisma.role.findFirst({
      where: {
        scopeType,
        scopeId,
        key,
      },
    });
  },

  async createRoleWithPermissions(
    data: {
      key: string;
      name: string;
      description: string | null;
      scopeType: PermissionScopeType;
      scopeId: string | null;
    },
    permissionIds: Array<{ permissionId: string; effect: PermissionEffect }>,
  ) {
    return prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          key: data.key,
          name: data.name,
          description: data.description,
          scopeType: data.scopeType,
          scopeId: data.scopeId,
          isSystem: false,
          isActive: true,
        },
      });

      if (permissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: permissionIds.map((p) => ({
            roleId: role.id,
            permissionId: p.permissionId,
            effect: p.effect,
          })),
        });
      }

      return tx.role.findUniqueOrThrow({
        where: { id: role.id },
        include: {
          permissions: {
            include: { permission: true },
            orderBy: { permission: { key: 'asc' } },
          },
        },
      });
    });
  },

  async updateRole(
    id: string,
    data: { name?: string; description?: string | null; isActive?: boolean },
  ) {
    return prisma.role.update({
      where: { id },
      data,
      include: {
        permissions: {
          include: { permission: true },
          orderBy: { permission: { key: 'asc' } },
        },
      },
    });
  },

  async deleteRole(id: string) {
    return prisma.role.delete({
      where: { id },
    });
  },

  async replaceRolePermissions(
    roleId: string,
    mappings: Array<{ permissionId: string; effect: PermissionEffect }>,
  ) {
    return prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({
        where: { roleId },
      });

      if (mappings.length > 0) {
        await tx.rolePermission.createMany({
          data: mappings.map((m) => ({
            roleId,
            permissionId: m.permissionId,
            effect: m.effect,
          })),
        });
      }

      return tx.role.findUniqueOrThrow({
        where: { id: roleId },
        include: {
          permissions: {
            include: { permission: true },
            orderBy: { permission: { key: 'asc' } },
          },
        },
      });
    });
  },

  async findUserById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, displayName: true, isActive: true },
    });
  },

  async listUserRoleAssignments(userId: string) {
    return prisma.userRoleAssignment.findMany({
      where: { userId, revokedAt: null },
      include: {
        role: {
          select: { id: true, key: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findUserRoleAssignmentById(id: string) {
    return prisma.userRoleAssignment.findUnique({
      where: { id },
      include: {
        role: {
          select: { id: true, key: true, name: true, isSystem: true },
        },
      },
    });
  },

  async findActiveAssignment(
    userId: string,
    roleId: string,
    scopeType: string,
    scopeId: string | null,
  ) {
    return prisma.userRoleAssignment.findFirst({
      where: {
        userId,
        roleId,
        scopeType,
        scopeId,
        revokedAt: null,
      },
    });
  },

  async createUserRoleAssignment(data: {
    userId: string;
    roleId: string;
    scopeType: PermissionScopeType;
    scopeId: string | null;
    assignedByUserId: string;
    expiresAt: Date | null;
  }) {
    return prisma.userRoleAssignment.create({
      data,
      include: {
        role: {
          select: { id: true, key: true, name: true },
        },
      },
    });
  },

  async revokeUserRoleAssignment(id: string) {
    return prisma.userRoleAssignment.update({
      where: { id },
      data: { revokedAt: new Date() },
      include: {
        role: {
          select: { id: true, key: true, name: true },
        },
      },
    });
  },

  async countActiveHoldersByRoleKey(roleKey: string, now: Date = new Date()): Promise<number> {
    return prisma.userRoleAssignment.count({
      where: {
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        role: { key: roleKey, isActive: true },
        user: { isActive: true },
      },
    });
  },

  async createAuditLog(entry: {
    actorUserId: string | null;
    action: string;
    targetType: string;
    targetId: string | null;
    scopeType: string | null;
    scopeId: string | null;
    outcome: 'allowed' | 'denied' | 'mutated';
    metadata?: Prisma.InputJsonValue;
    requestId?: string | null;
  }) {
    return prisma.authorizationAuditLog.create({
      data: {
        actorUserId: entry.actorUserId,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        scopeType: entry.scopeType,
        scopeId: entry.scopeId,
        outcome: entry.outcome,
        metadata: entry.metadata ?? undefined,
        requestId: entry.requestId ?? null,
      },
    });
  },

  async listAuditLogs(query: {
    page: number;
    limit: number;
    action?: string;
    outcome?: string;
  }) {
    const where: Prisma.AuthorizationAuditLogWhereInput = {
      ...(query.action ? { action: query.action } : {}),
      ...(query.outcome ? { outcome: query.outcome } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.authorizationAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.authorizationAuditLog.count({ where }),
    ]);

    return { items, total };
  },
};
