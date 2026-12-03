import {
  createPaginationMeta,
  type AssignUserRoleInput,
  type CreateRoleInput,
  type SetRolePermissionsInput,
  type UpdateRoleInput,
} from '@bitone/shared';
import type {
  AuthorizationAuditLogDto,
  EffectivePermissionsResponse,
  PermissionDto,
  PermissionEffect,
  PermissionScopeType,
  RoleDetailDto,
  RoleSummaryDto,
  UserRoleAssignmentDto,
} from '@bitone/types';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/app-error.js';
import { logger } from '../../lib/logger.js';
import { evaluatePermissions, getUndelegatablePermissions } from './permission-evaluator.js';
import { rbacRepository } from './rbac.repository.js';

function mapRoleSummary(
  role: Awaited<ReturnType<typeof rbacRepository.listRoles>>[number],
): RoleSummaryDto {
  return {
    id: role.id,
    key: role.key,
    name: role.name,
    description: role.description,
    scopeType: role.scopeType as PermissionScopeType,
    scopeId: role.scopeId,
    isSystem: role.isSystem,
    isActive: role.isActive,
    permissionCount: role._count.permissions,
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}

function mapRoleDetail(
  role: NonNullable<Awaited<ReturnType<typeof rbacRepository.findRoleById>>>,
): RoleDetailDto {
  return {
    id: role.id,
    key: role.key,
    name: role.name,
    description: role.description,
    scopeType: role.scopeType as PermissionScopeType,
    scopeId: role.scopeId,
    isSystem: role.isSystem,
    isActive: role.isActive,
    permissionCount: role.permissions.length,
    permissions: role.permissions.map((rp) => ({
      id: rp.permission.id,
      key: rp.permission.key,
      resource: rp.permission.resource,
      action: rp.permission.action,
      description: rp.permission.description,
      effect: rp.effect as PermissionEffect,
    })),
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}

function mapAssignment(
  row: Awaited<ReturnType<typeof rbacRepository.listUserRoleAssignments>>[number],
): UserRoleAssignmentDto {
  return {
    id: row.id,
    userId: row.userId,
    roleId: row.roleId,
    roleKey: row.role.key,
    roleName: row.role.name,
    scopeType: row.scopeType as PermissionScopeType,
    scopeId: row.scopeId,
    assignedByUserId: row.assignedByUserId,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export const rbacService = {
  async listPermissions(): Promise<PermissionDto[]> {
    const rows = await rbacRepository.listPermissions();
    return rows.map((p) => ({
      id: p.id,
      key: p.key,
      resource: p.resource,
      action: p.action,
      description: p.description,
      scopeTypes: p.scopeTypes as PermissionScopeType[],
      isSystem: p.isSystem,
    }));
  },

  async listRoles(filter: {
    scopeType?: PermissionScopeType;
    scopeId?: string;
    includeInactive?: boolean;
  }): Promise<RoleSummaryDto[]> {
    const rows = await rbacRepository.listRoles(filter);
    return rows.map(mapRoleSummary);
  },

  async getRoleById(roleId: string): Promise<RoleDetailDto> {
    const role = await rbacRepository.findRoleById(roleId);
    if (!role) {
      throw new NotFoundError('Role not found');
    }
    return mapRoleDetail(role);
  },

  async createRole(
    actorUserId: string,
    input: CreateRoleInput,
    requestId?: string,
  ): Promise<RoleDetailDto> {
    const existing = await rbacRepository.findRoleByScopeAndKey(
      input.scopeType,
      input.scopeId ?? null,
      input.key,
    );
    if (existing) {
      throw new ConflictError('A role with this key already exists in the specified scope');
    }

    const uniqueKeys = Array.from(new Set(input.permissionKeys));
    const permissions = await rbacRepository.findPermissionsByKeys(uniqueKeys);
    if (permissions.length !== uniqueKeys.length) {
      throw new BadRequestError('One or more permission keys are invalid');
    }

    if (uniqueKeys.length > 0) {
      const actorAssignments =
        await rbacRepository.findActiveUserAssignmentsWithPermissions(actorUserId);
      const actorEval = evaluatePermissions(actorUserId, actorAssignments, {
        scopeType: input.scopeType,
        scopeId: input.scopeId ?? null,
      });
      const undelegatable = getUndelegatablePermissions(actorEval, uniqueKeys);
      if (undelegatable.length > 0) {
        throw new ForbiddenError('Cannot create a role with permissions you do not hold');
      }
    }

    const created = await rbacRepository.createRoleWithPermissions(
      {
        key: input.key,
        name: input.name,
        description: input.description ?? null,
        scopeType: input.scopeType,
        scopeId: input.scopeId ?? null,
      },
      permissions.map((p) => ({ permissionId: p.id, effect: 'allow' })),
    );

    await rbacRepository.createAuditLog({
      actorUserId,
      action: 'role.created',
      targetType: 'role',
      targetId: created.id,
      scopeType: created.scopeType,
      scopeId: created.scopeId,
      outcome: 'mutated',
      metadata: { key: created.key, permissionKeys: uniqueKeys },
      requestId,
    });
    logger.info('RBAC role created', {
      actorUserId,
      roleId: created.id,
      key: created.key,
      requestId,
    });

    return mapRoleDetail(created);
  },

  async updateRole(
    actorUserId: string,
    roleId: string,
    input: UpdateRoleInput,
    requestId?: string,
  ): Promise<RoleDetailDto> {
    const existing = await rbacRepository.findRoleById(roleId);
    if (!existing) {
      throw new NotFoundError('Role not found');
    }
    if (existing.isSystem) {
      throw new ForbiddenError('System roles cannot be modified');
    }

    const updated = await rbacRepository.updateRole(roleId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });

    await rbacRepository.createAuditLog({
      actorUserId,
      action: 'role.updated',
      targetType: 'role',
      targetId: updated.id,
      scopeType: updated.scopeType,
      scopeId: updated.scopeId,
      outcome: 'mutated',
      metadata: { changes: input },
      requestId,
    });

    return mapRoleDetail(updated);
  },

  async deleteRole(actorUserId: string, roleId: string, requestId?: string): Promise<void> {
    const existing = await rbacRepository.findRoleById(roleId);
    if (!existing) {
      throw new NotFoundError('Role not found');
    }
    if (existing.isSystem) {
      throw new ForbiddenError('System roles cannot be deleted');
    }

    await rbacRepository.deleteRole(roleId);

    await rbacRepository.createAuditLog({
      actorUserId,
      action: 'role.deleted',
      targetType: 'role',
      targetId: roleId,
      scopeType: existing.scopeType,
      scopeId: existing.scopeId,
      outcome: 'mutated',
      metadata: { key: existing.key },
      requestId,
    });
  },

  async setRolePermissions(
    actorUserId: string,
    roleId: string,
    input: SetRolePermissionsInput,
    requestId?: string,
  ): Promise<RoleDetailDto> {
    const existing = await rbacRepository.findRoleById(roleId);
    if (!existing) {
      throw new NotFoundError('Role not found');
    }
    if (existing.isSystem) {
      throw new ForbiddenError('System role permissions cannot be modified');
    }

    const deduped = new Map<string, PermissionEffect>();
    for (const item of input.permissions) {
      deduped.set(item.key, item.effect);
    }

    const requestedKeys = Array.from(deduped.keys());
    const permissions = await rbacRepository.findPermissionsByKeys(requestedKeys);
    if (permissions.length !== requestedKeys.length) {
      throw new BadRequestError('One or more permission keys are invalid');
    }

    if (requestedKeys.length > 0) {
      const actorAssignments =
        await rbacRepository.findActiveUserAssignmentsWithPermissions(actorUserId);
      const actorEval = evaluatePermissions(actorUserId, actorAssignments, {
        scopeType: existing.scopeType as PermissionScopeType,
        scopeId: existing.scopeId,
      });
      const undelegatable = getUndelegatablePermissions(actorEval, requestedKeys);
      if (undelegatable.length > 0) {
        throw new ForbiddenError('Cannot delegate permissions you do not hold');
      }
    }

    const permissionByKey = new Map(permissions.map((p) => [p.key, p.id]));
    const mappings = requestedKeys.map((key) => ({
      permissionId: permissionByKey.get(key)!,
      effect: deduped.get(key)!,
    }));

    const updated = await rbacRepository.replaceRolePermissions(roleId, mappings);

    await rbacRepository.createAuditLog({
      actorUserId,
      action: 'role.permissions_updated',
      targetType: 'role',
      targetId: roleId,
      scopeType: existing.scopeType,
      scopeId: existing.scopeId,
      outcome: 'mutated',
      metadata: { permissions: input.permissions },
      requestId,
    });

    return mapRoleDetail(updated);
  },

  async listUserRoles(targetUserId: string): Promise<UserRoleAssignmentDto[]> {
    const user = await rbacRepository.findUserById(targetUserId);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    const rows = await rbacRepository.listUserRoleAssignments(targetUserId);
    return rows.map(mapAssignment);
  },

  async assignUserRole(
    actorUserId: string,
    targetUserId: string,
    input: AssignUserRoleInput,
    requestId?: string,
  ): Promise<UserRoleAssignmentDto> {
    const targetUser = await rbacRepository.findUserById(targetUserId);
    if (!targetUser) {
      throw new NotFoundError('User not found');
    }

    const role = await rbacRepository.findRoleById(input.roleId);
    if (!role) {
      throw new NotFoundError('Role not found');
    }
    if (!role.isActive) {
      throw new BadRequestError('Cannot assign an inactive role');
    }

    const targetScopeId = input.scopeId ?? null;
    if (role.scopeType !== input.scopeType) {
      throw new BadRequestError('Role scope type does not match assignment scope type');
    }
    if (role.scopeId !== null && role.scopeId !== targetScopeId) {
      throw new ForbiddenError('Cannot assign a role outside its defined scope');
    }

    // Privilege escalation prevention: actor must hold all 'allow' permissions of the role being assigned.
    const roleAllowKeys = role.permissions
      .filter((rp) => rp.effect === 'allow')
      .map((rp) => rp.permission.key);

    if (roleAllowKeys.length > 0) {
      const actorAssignments =
        await rbacRepository.findActiveUserAssignmentsWithPermissions(actorUserId);
      const actorEval = evaluatePermissions(actorUserId, actorAssignments, {
        scopeType: input.scopeType,
        scopeId: targetScopeId,
      });
      const undelegatable = getUndelegatablePermissions(actorEval, roleAllowKeys);
      if (undelegatable.length > 0) {
        throw new ForbiddenError('Cannot assign a role containing permissions you do not hold');
      }
    }

    const duplicate = await rbacRepository.findActiveAssignment(
      targetUserId,
      role.id,
      input.scopeType,
      targetScopeId,
    );
    if (duplicate) {
      throw new ConflictError('User already holds this role in the specified scope');
    }

    const created = await rbacRepository.createUserRoleAssignment({
      userId: targetUserId,
      roleId: role.id,
      scopeType: input.scopeType,
      scopeId: targetScopeId,
      assignedByUserId: actorUserId,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    });

    await rbacRepository.createAuditLog({
      actorUserId,
      action: 'user_role.assigned',
      targetType: 'user',
      targetId: targetUserId,
      scopeType: input.scopeType,
      scopeId: targetScopeId,
      outcome: 'mutated',
      metadata: { roleId: role.id, roleKey: role.key, assignmentId: created.id },
      requestId,
    });

    return mapAssignment(created);
  },

  async revokeUserRole(
    actorUserId: string,
    targetUserId: string,
    assignmentId: string,
    requestId?: string,
  ): Promise<void> {
    const existing = await rbacRepository.findUserRoleAssignmentById(assignmentId);
    if (!existing || existing.userId !== targetUserId || existing.revokedAt !== null) {
      throw new NotFoundError('Role assignment not found');
    }

    if (existing.role.key === 'platform_admin') {
      const activeAdmins = await rbacRepository.countActiveHoldersByRoleKey('platform_admin');
      if (activeAdmins <= 1) {
        throw new ConflictError('Cannot revoke the last active platform_admin assignment');
      }
    }

    await rbacRepository.revokeUserRoleAssignment(assignmentId);

    await rbacRepository.createAuditLog({
      actorUserId,
      action: 'user_role.revoked',
      targetType: 'user',
      targetId: targetUserId,
      scopeType: existing.scopeType,
      scopeId: existing.scopeId,
      outcome: 'mutated',
      metadata: { roleId: existing.roleId, roleKey: existing.role.key, assignmentId },
      requestId,
    });
  },

  async getEffectivePermissions(
    userId: string,
    query: { scopeType: PermissionScopeType; scopeId?: string },
  ): Promise<EffectivePermissionsResponse> {
    const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
    const scopeId = query.scopeId ?? null;
    const evaluation = evaluatePermissions(userId, assignments, {
      scopeType: query.scopeType,
      scopeId,
    });

    const userAssignments = await rbacRepository.listUserRoleAssignments(userId);

    return {
      userId,
      scopeType: query.scopeType,
      scopeId,
      permissions: evaluation.effectivePermissions,
      deniedPermissions: evaluation.deniedPermissions,
      assignments: userAssignments.map(mapAssignment),
    };
  },

  async listAuditLogs(query: {
    page: number;
    limit: number;
    action?: string;
    outcome?: 'allowed' | 'denied' | 'mutated';
  }) {
    const { items, total } = await rbacRepository.listAuditLogs(query);
    const data: AuthorizationAuditLogDto[] = items.map((item) => ({
      id: item.id,
      actorUserId: item.actorUserId,
      action: item.action,
      targetType: item.targetType,
      targetId: item.targetId,
      scopeType: (item.scopeType as PermissionScopeType | null) ?? null,
      scopeId: item.scopeId,
      outcome: item.outcome as 'allowed' | 'denied' | 'mutated',
      metadata: (item.metadata as Record<string, unknown> | null) ?? null,
      requestId: item.requestId,
      createdAt: item.createdAt.toISOString(),
    }));

    return {
      data,
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },
};
