import { Prisma } from '@prisma/client';
import {
  normalizeWorkspaceSlug,
  type AddWorkspaceMemberInput,
  type CreateWorkspaceInput,
  type CreateWorkspaceInvitationInput,
  type UpdateWorkspaceInput,
  type UpdateWorkspaceSettingsInput,
} from '@bitone/shared';
import type {
  UserPendingInvitationDto,
  WorkspaceContext,
  WorkspaceDetailDto,
  WorkspaceInvitationDto,
  WorkspaceMembershipDto,
  WorkspaceSettingsDto,
  WorkspaceSummaryDto,
  WorkspaceSwitchResponse,
} from '@bitone/types';
import { getEnv } from '../../config/env.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/app-error.js';
import { createEmailSender } from '../../lib/email.js';
import { prisma } from '../../lib/prisma.js';
import { generateOpaqueToken, hashToken } from '../../lib/tokens.js';
import {
  evaluatePermissions,
  getUndelegatablePermissions,
  hasPermission,
} from '../rbac/permission-evaluator.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import { workspaceRepository } from './workspace.repository.js';

function mapSettings(
  settings: NonNullable<Awaited<ReturnType<typeof workspaceRepository.findSettings>>>,
): WorkspaceSettingsDto {
  return {
    id: settings.id,
    workspaceId: settings.workspaceId,
    timezone: settings.timezone,
    defaultMemberRoleKey: settings.defaultMemberRoleKey,
    allowMemberInvites: settings.allowMemberInvites,
    metadata: (settings.metadata as Record<string, unknown> | null) ?? null,
    createdAt: settings.createdAt.toISOString(),
    updatedAt: settings.updatedAt.toISOString(),
  };
}

function mapWorkspaceSummary(
  ws: Awaited<ReturnType<typeof workspaceRepository.listWorkspacesForUser>>[number],
): WorkspaceSummaryDto {
  const membership = ws.memberships[0] ?? null;
  return {
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    description: ws.description,
    status: ws.status,
    membershipId: membership?.id ?? null,
    membershipStatus: membership?.status ?? null,
    memberCount: ws._count.memberships,
    createdAt: ws.createdAt.toISOString(),
    updatedAt: ws.updatedAt.toISOString(),
  };
}

function mapWorkspaceDetail(
  ws: NonNullable<Awaited<ReturnType<typeof workspaceRepository.findWorkspaceById>>>,
): WorkspaceDetailDto {
  const membership = Array.isArray(ws.memberships) ? (ws.memberships[0] ?? null) : null;
  return {
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    description: ws.description,
    status: ws.status,
    membershipId: membership?.id ?? null,
    membershipStatus: membership?.status ?? null,
    memberCount: ws._count.memberships,
    createdByUserId: ws.createdByUserId,
    deactivatedAt: ws.deactivatedAt ? ws.deactivatedAt.toISOString() : null,
    settings: ws.settings ? mapSettings(ws.settings) : null,
    createdAt: ws.createdAt.toISOString(),
    updatedAt: ws.updatedAt.toISOString(),
  };
}

function mapInvitation(
  inv: Awaited<ReturnType<typeof workspaceRepository.listInvitations>>[number],
): WorkspaceInvitationDto {
  const effectiveStatus =
    inv.status === 'pending' && inv.expiresAt <= new Date() ? 'expired' : inv.status;
  return {
    id: inv.id,
    workspaceId: inv.workspaceId,
    email: inv.email,
    roleId: inv.role.id,
    roleKey: inv.role.key,
    roleName: inv.role.name,
    invitedByUserId: inv.invitedByUserId,
    invitedByDisplayName: inv.invitedBy?.displayName ?? null,
    status: effectiveStatus,
    expiresAt: inv.expiresAt.toISOString(),
    respondedAt: inv.respondedAt ? inv.respondedAt.toISOString() : null,
    revokedAt: inv.revokedAt ? inv.revokedAt.toISOString() : null,
    createdAt: inv.createdAt.toISOString(),
  };
}

async function resolveTargetWorkspaceRole(
  actorUserId: string,
  workspaceId: string,
  requestedRoleId?: string,
) {
  const role = requestedRoleId
    ? await workspaceRepository.findRoleById(requestedRoleId)
    : await prisma.role.findFirst({
        where: { key: 'workspace_member', scopeType: 'workspace', scopeId: null, isActive: true },
        include: { permissions: { include: { permission: true } } },
      });

  if (!role || !role.isActive) {
    throw new NotFoundError('Target workspace role not found or inactive');
  }

  if (role.scopeType !== 'workspace' || (role.scopeId !== null && role.scopeId !== workspaceId)) {
    throw new BadRequestError('Role is not valid for this workspace');
  }

  // Prevent privilege escalation: actor must hold all permissions in the target role.
  const actorAssignments =
    await rbacRepository.findActiveUserAssignmentsWithPermissions(actorUserId);
  const actorEval = evaluatePermissions(actorUserId, actorAssignments, {
    scopeType: 'workspace',
    scopeId: workspaceId,
  });
  const targetPermKeys = role.permissions
    .filter((rp) => rp.effect === 'allow')
    .map((rp) => rp.permission.key);
  const undelegatable = getUndelegatablePermissions(actorEval, targetPermKeys);
  if (undelegatable.length > 0) {
    throw new ForbiddenError(
      `Cannot assign role containing permissions you do not hold: ${undelegatable.join(', ')}`,
    );
  }

  return role;
}

async function assertNotLastWorkspaceOwner(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  targetUserId: string,
): Promise<void> {
  const ownerAssignments = await tx.userRoleAssignment.findMany({
    where: {
      scopeType: 'workspace',
      scopeId: workspaceId,
      revokedAt: null,
      role: { key: 'workspace_owner' },
    },
    select: { userId: true },
  });

  if (!ownerAssignments.some((a) => a.userId === targetUserId)) {
    return;
  }

  const activeOwnerMemberships = await tx.workspaceMembership.count({
    where: {
      workspaceId,
      status: 'active',
      userId: { in: ownerAssignments.map((a) => a.userId) },
    },
  });

  if (activeOwnerMemberships <= 1) {
    throw new ConflictError('Cannot remove or deactivate the last active workspace owner');
  }
}

async function recordAudit(
  tx: Prisma.TransactionClient,
  params: {
    actorUserId: string;
    action: string;
    targetType: string;
    targetId: string;
    workspaceId: string;
    metadata?: Record<string, unknown>;
    requestId?: string | null;
  },
): Promise<void> {
  await tx.authorizationAuditLog.create({
    data: {
      actorUserId: params.actorUserId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      scopeType: 'workspace',
      scopeId: params.workspaceId,
      outcome: 'mutated',
      metadata: params.metadata ? (params.metadata as Prisma.InputJsonValue) : undefined,
      requestId: params.requestId ?? null,
    },
  });
}

function buildInvitationAcceptUrl(rawToken: string): string {
  const origin = getEnv().CORS_ORIGIN.split(',')[0]?.trim() || 'http://localhost:5173';
  return `${origin}/invitations/accept?token=${encodeURIComponent(rawToken)}`;
}

export const workspaceService = {
  async listWorkspaces(
    userId: string,
    options: { includeInactive?: boolean; includeAll?: boolean },
  ): Promise<WorkspaceSummaryDto[]> {
    const includeInactive = Boolean(options.includeInactive);

    if (options.includeAll) {
      const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
      const platformEval = evaluatePermissions(userId, assignments, {
        scopeType: 'platform',
        scopeId: null,
      });
      if (!hasPermission(platformEval, 'workspace:read')) {
        throw new ForbiddenError(
          'Platform-wide workspace listing requires workspace:read permission',
        );
      }
      const rows = await workspaceRepository.listAllWorkspaces(userId, includeInactive);
      return rows.map(mapWorkspaceSummary);
    }

    const rows = await workspaceRepository.listWorkspacesForUser(userId, includeInactive);
    return rows.map(mapWorkspaceSummary);
  },

  async createWorkspace(
    actorUserId: string,
    input: CreateWorkspaceInput,
    requestId?: string | null,
  ): Promise<WorkspaceDetailDto> {
    const slug = input.slug
      ? normalizeWorkspaceSlug(input.slug)
      : normalizeWorkspaceSlug(input.name);
    if (slug.length < 2) {
      throw new BadRequestError('Workspace slug must be at least 2 characters');
    }

    const existing = await workspaceRepository.findWorkspaceBySlug(slug);
    if (existing) {
      throw new ConflictError(`Workspace slug "${slug}" is already taken`);
    }

    const ownerRole = await workspaceRepository.findSystemWorkspaceRole('workspace_owner');
    if (!ownerRole) {
      throw new NotFoundError('System role workspace_owner is not seeded');
    }

    const createdId = await prisma.$transaction(async (tx) => {
      const ws = await tx.workspace.create({
        data: {
          name: input.name,
          slug,
          description: input.description ?? null,
          status: 'active',
          createdByUserId: actorUserId,
        },
      });

      await tx.workspaceSettings.create({
        data: {
          workspaceId: ws.id,
          timezone: input.timezone ?? 'UTC',
          defaultMemberRoleKey: 'workspace_member',
          allowMemberInvites: false,
        },
      });

      const membership = await tx.workspaceMembership.create({
        data: {
          workspaceId: ws.id,
          userId: actorUserId,
          status: 'active',
        },
      });

      await tx.userRoleAssignment.create({
        data: {
          userId: actorUserId,
          roleId: ownerRole.id,
          scopeType: 'workspace',
          scopeId: ws.id,
          assignedByUserId: actorUserId,
        },
      });

      await recordAudit(tx, {
        actorUserId,
        action: 'workspace.created',
        targetType: 'workspace',
        targetId: ws.id,
        workspaceId: ws.id,
        metadata: { slug, membershipId: membership.id },
        requestId,
      });

      return ws.id;
    });

    const full = await workspaceRepository.findWorkspaceById(createdId, actorUserId);
    if (!full) {
      throw new NotFoundError('Created workspace not found');
    }
    return mapWorkspaceDetail(full);
  },

  async switchWorkspace(
    actorUserId: string,
    workspaceId: string,
  ): Promise<WorkspaceSwitchResponse> {
    const membership = await workspaceRepository.findMembershipByUser(workspaceId, actorUserId);
    if (!membership || membership.status !== 'active') {
      throw new ForbiddenError('You do not have active membership in the target workspace');
    }

    const workspace = await workspaceRepository.findWorkspaceById(workspaceId, actorUserId);
    if (!workspace || workspace.status !== 'active') {
      throw new ForbiddenError('Target workspace is unavailable or inactive');
    }

    const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(actorUserId);
    const evaluation = evaluatePermissions(actorUserId, assignments, {
      scopeType: 'workspace',
      scopeId: workspaceId,
    });

    return {
      context: {
        workspaceId: workspace.id,
        userId: actorUserId,
        membershipId: membership.id,
      },
      workspace: mapWorkspaceDetail(workspace),
      permissions: evaluation.effectivePermissions,
      deniedPermissions: evaluation.deniedPermissions,
    };
  },

  async getWorkspaceDetail(context: WorkspaceContext): Promise<WorkspaceDetailDto> {
    const ws = await workspaceRepository.findWorkspaceById(context.workspaceId, context.userId);
    if (!ws) {
      throw new NotFoundError('Workspace not found');
    }
    return mapWorkspaceDetail(ws);
  },

  async updateWorkspace(
    context: WorkspaceContext,
    input: UpdateWorkspaceInput,
    requestId?: string | null,
  ): Promise<WorkspaceDetailDto> {
    if (input.slug) {
      const existing = await workspaceRepository.findWorkspaceBySlug(input.slug);
      if (existing && existing.id !== context.workspaceId) {
        throw new ConflictError(`Workspace slug "${input.slug}" is already taken`);
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspace.update({
        where: { id: context.workspaceId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
        },
      });

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.updated',
        targetType: 'workspace',
        targetId: context.workspaceId,
        workspaceId: context.workspaceId,
        metadata: { updatedFields: Object.keys(input) },
        requestId,
      });
    });

    return this.getWorkspaceDetail(context);
  },

  async getSettings(context: WorkspaceContext): Promise<WorkspaceSettingsDto> {
    const settings = await workspaceRepository.findSettings(context.workspaceId);
    if (!settings) {
      throw new NotFoundError('Workspace settings not found');
    }
    return mapSettings(settings);
  },

  async updateSettings(
    context: WorkspaceContext,
    input: UpdateWorkspaceSettingsInput,
    requestId?: string | null,
  ): Promise<WorkspaceSettingsDto> {
    if (input.defaultMemberRoleKey) {
      const role = await workspaceRepository.findSystemWorkspaceRole(input.defaultMemberRoleKey);
      if (!role) {
        throw new BadRequestError(`Invalid default workspace role "${input.defaultMemberRoleKey}"`);
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.workspaceSettings.upsert({
        where: { workspaceId: context.workspaceId },
        create: {
          workspaceId: context.workspaceId,
          timezone: input.timezone ?? 'UTC',
          defaultMemberRoleKey: input.defaultMemberRoleKey ?? 'workspace_member',
          allowMemberInvites: input.allowMemberInvites ?? false,
          metadata:
            input.metadata !== undefined ? (input.metadata as Prisma.InputJsonValue) : undefined,
        },
        update: {
          ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
          ...(input.defaultMemberRoleKey !== undefined
            ? { defaultMemberRoleKey: input.defaultMemberRoleKey }
            : {}),
          ...(input.allowMemberInvites !== undefined
            ? { allowMemberInvites: input.allowMemberInvites }
            : {}),
          ...(input.metadata !== undefined
            ? {
                metadata:
                  input.metadata === null
                    ? Prisma.JsonNull
                    : (input.metadata as Prisma.InputJsonValue),
              }
            : {}),
        },
      });

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.settings_updated',
        targetType: 'workspace_settings',
        targetId: row.id,
        workspaceId: context.workspaceId,
        metadata: { updatedFields: Object.keys(input) },
        requestId,
      });

      return row;
    });

    return mapSettings(updated);
  },

  async deactivateWorkspace(
    context: WorkspaceContext,
    requestId?: string | null,
  ): Promise<WorkspaceDetailDto> {
    await prisma.$transaction(async (tx) => {
      await tx.workspace.update({
        where: { id: context.workspaceId },
        data: {
          status: 'inactive',
          deactivatedAt: new Date(),
        },
      });

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.deactivated',
        targetType: 'workspace',
        targetId: context.workspaceId,
        workspaceId: context.workspaceId,
        requestId,
      });
    });

    return this.getWorkspaceDetail(context);
  },

  async activateWorkspace(
    context: WorkspaceContext,
    requestId?: string | null,
  ): Promise<WorkspaceDetailDto> {
    await prisma.$transaction(async (tx) => {
      await tx.workspace.update({
        where: { id: context.workspaceId },
        data: {
          status: 'active',
          deactivatedAt: null,
        },
      });

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.activated',
        targetType: 'workspace',
        targetId: context.workspaceId,
        workspaceId: context.workspaceId,
        requestId,
      });
    });

    return this.getWorkspaceDetail(context);
  },

  async listMembers(context: WorkspaceContext): Promise<WorkspaceMembershipDto[]> {
    const [members, assignments] = await Promise.all([
      workspaceRepository.listMembers(context.workspaceId),
      workspaceRepository.listWorkspaceRoleAssignments(context.workspaceId),
    ]);

    const rolesByUserId = new Map<
      string,
      Array<{ assignmentId: string; roleId: string; roleKey: string; roleName: string }>
    >();

    for (const a of assignments) {
      const list = rolesByUserId.get(a.userId) ?? [];
      list.push({
        assignmentId: a.id,
        roleId: a.role.id,
        roleKey: a.role.key,
        roleName: a.role.name,
      });
      rolesByUserId.set(a.userId, list);
    }

    return members.map((m) => ({
      id: m.id,
      workspaceId: m.workspaceId,
      userId: m.userId,
      email: m.user.email,
      displayName: m.user.displayName,
      status: m.status,
      roles: rolesByUserId.get(m.userId) ?? [],
      joinedAt: m.joinedAt.toISOString(),
      deactivatedAt: m.deactivatedAt ? m.deactivatedAt.toISOString() : null,
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
    }));
  },

  async addMember(
    context: WorkspaceContext,
    input: AddWorkspaceMemberInput,
    requestId?: string | null,
  ): Promise<WorkspaceMembershipDto> {
    const targetUser = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { id: true, email: true, displayName: true, isActive: true },
    });
    if (!targetUser || !targetUser.isActive) {
      throw new NotFoundError('Target user not found or inactive');
    }

    const existingMembership = await workspaceRepository.findMembershipByUser(
      context.workspaceId,
      input.userId,
    );
    if (existingMembership && existingMembership.status === 'active') {
      throw new ConflictError('User is already an active member of this workspace');
    }

    const role = await resolveTargetWorkspaceRole(
      context.userId,
      context.workspaceId,
      input.roleId,
    );

    const membershipId = await prisma.$transaction(async (tx) => {
      const m = await tx.workspaceMembership.upsert({
        where: {
          workspaceId_userId: {
            workspaceId: context.workspaceId,
            userId: input.userId,
          },
        },
        create: {
          workspaceId: context.workspaceId,
          userId: input.userId,
          status: 'active',
        },
        update: {
          status: 'active',
          deactivatedAt: null,
          joinedAt: new Date(),
        },
      });

      const existingRole = await tx.userRoleAssignment.findFirst({
        where: {
          userId: input.userId,
          roleId: role.id,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          revokedAt: null,
        },
      });
      if (!existingRole) {
        await tx.userRoleAssignment.create({
          data: {
            userId: input.userId,
            roleId: role.id,
            scopeType: 'workspace',
            scopeId: context.workspaceId,
            assignedByUserId: context.userId,
          },
        });
      }

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.member_added',
        targetType: 'workspace_membership',
        targetId: m.id,
        workspaceId: context.workspaceId,
        metadata: { targetUserId: input.userId, roleKey: role.key },
        requestId,
      });

      return m.id;
    });

    const members = await this.listMembers(context);
    const created = members.find((m) => m.id === membershipId);
    if (!created) {
      throw new NotFoundError('Membership not found after creation');
    }
    return created;
  },

  async updateMembershipStatus(
    context: WorkspaceContext,
    membershipId: string,
    status: 'active' | 'suspended',
    requestId?: string | null,
  ): Promise<WorkspaceMembershipDto> {
    const target = await workspaceRepository.findMembershipById(context.workspaceId, membershipId);
    if (!target) {
      throw new NotFoundError('Workspace membership not found');
    }

    await prisma.$transaction(async (tx) => {
      if (status === 'suspended') {
        await assertNotLastWorkspaceOwner(tx, context.workspaceId, target.userId);
      }

      await tx.workspaceMembership.update({
        where: { id: target.id },
        data: {
          status,
          deactivatedAt: status === 'suspended' ? new Date() : null,
        },
      });

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.member_status_updated',
        targetType: 'workspace_membership',
        targetId: target.id,
        workspaceId: context.workspaceId,
        metadata: { targetUserId: target.userId, status },
        requestId,
      });
    });

    const members = await this.listMembers(context);
    const updated = members.find((m) => m.id === membershipId);
    if (!updated) {
      throw new NotFoundError('Workspace membership not found');
    }
    return updated;
  },

  async removeMember(
    context: WorkspaceContext,
    membershipId: string,
    requestId?: string | null,
  ): Promise<void> {
    const target = await workspaceRepository.findMembershipById(context.workspaceId, membershipId);
    if (!target) {
      throw new NotFoundError('Workspace membership not found');
    }

    await prisma.$transaction(async (tx) => {
      await assertNotLastWorkspaceOwner(tx, context.workspaceId, target.userId);

      await tx.workspaceMembership.update({
        where: { id: target.id },
        data: {
          status: 'removed',
          deactivatedAt: new Date(),
        },
      });

      await tx.userRoleAssignment.updateMany({
        where: {
          userId: target.userId,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });

      await tx.groupMembership.deleteMany({
        where: {
          workspaceId: context.workspaceId,
          membershipId: target.id,
        },
      });

      const now = new Date();
      await tx.projectMembership.updateMany({
        where: {
          workspaceId: context.workspaceId,
          membershipId: target.id,
          status: 'active',
        },
        data: {
          status: 'removed',
          removedAt: now,
          removedByUserId: context.userId,
        },
      });

      await tx.project.updateMany({
        where: {
          workspaceId: context.workspaceId,
          ownerMembershipId: target.id,
        },
        data: {
          ownerMembershipId: null,
        },
      });

      await tx.responsibilityAssignment.updateMany({
        where: {
          workspaceId: context.workspaceId,
          membershipId: target.id,
          status: { in: ['active', 'scheduled'] },
        },
        data: {
          status: 'ended',
          endedAt: new Date(),
          endedByUserId: context.userId,
          endReason: 'member_removed',
        },
      });

      await tx.taskAssignment.updateMany({
        where: {
          workspaceId: context.workspaceId,
          membershipId: target.id,
          status: 'active',
        },
        data: {
          status: 'removed',
          removedAt: now,
          removedByUserId: context.userId,
        },
      });

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.member_removed',
        targetType: 'workspace_membership',
        targetId: target.id,
        workspaceId: context.workspaceId,
        metadata: { targetUserId: target.userId },
        requestId,
      });
    });
  },

  async leaveWorkspace(context: WorkspaceContext, requestId?: string | null): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await assertNotLastWorkspaceOwner(tx, context.workspaceId, context.userId);

      await tx.workspaceMembership.update({
        where: { id: context.membershipId },
        data: {
          status: 'left',
          deactivatedAt: new Date(),
        },
      });

      await tx.userRoleAssignment.updateMany({
        where: {
          userId: context.userId,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });

      await tx.groupMembership.deleteMany({
        where: {
          workspaceId: context.workspaceId,
          membershipId: context.membershipId,
        },
      });

      const now = new Date();
      await tx.projectMembership.updateMany({
        where: {
          workspaceId: context.workspaceId,
          membershipId: context.membershipId,
          status: 'active',
        },
        data: {
          status: 'removed',
          removedAt: now,
          removedByUserId: context.userId,
        },
      });

      await tx.project.updateMany({
        where: {
          workspaceId: context.workspaceId,
          ownerMembershipId: context.membershipId,
        },
        data: {
          ownerMembershipId: null,
        },
      });

      await tx.responsibilityAssignment.updateMany({
        where: {
          workspaceId: context.workspaceId,
          membershipId: context.membershipId,
          status: { in: ['active', 'scheduled'] },
        },
        data: {
          status: 'ended',
          endedAt: new Date(),
          endedByUserId: context.userId,
          endReason: 'member_left',
        },
      });

      await tx.taskAssignment.updateMany({
        where: {
          workspaceId: context.workspaceId,
          membershipId: context.membershipId,
          status: 'active',
        },
        data: {
          status: 'removed',
          removedAt: now,
          removedByUserId: context.userId,
        },
      });

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.member_left',
        targetType: 'workspace_membership',
        targetId: context.membershipId,
        workspaceId: context.workspaceId,
        requestId,
      });
    });
  },

  async listInvitations(context: WorkspaceContext): Promise<WorkspaceInvitationDto[]> {
    const rows = await workspaceRepository.listInvitations(context.workspaceId);
    return rows.map(mapInvitation);
  },

  async createInvitation(
    context: WorkspaceContext,
    input: CreateWorkspaceInvitationInput,
    requestId?: string | null,
  ): Promise<WorkspaceInvitationDto> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existingUser) {
      const existingMembership = await workspaceRepository.findMembershipByUser(
        context.workspaceId,
        existingUser.id,
      );
      if (existingMembership && existingMembership.status === 'active') {
        throw new ConflictError('User is already an active member of this workspace');
      }
    }

    const role = await resolveTargetWorkspaceRole(
      context.userId,
      context.workspaceId,
      input.roleId,
    );

    const workspace = await workspaceRepository.findWorkspaceById(context.workspaceId);
    const inviter = await prisma.user.findUnique({
      where: { id: context.userId },
      select: { displayName: true },
    });
    if (!workspace) {
      throw new NotFoundError('Workspace not found');
    }

    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);

    // Expire any stale pending invitation for the same email before creating a new one
    await prisma.workspaceInvitation.updateMany({
      where: {
        workspaceId: context.workspaceId,
        email: normalizedEmail,
        status: 'pending',
        expiresAt: { lte: new Date() },
      },
      data: { status: 'expired' },
    });

    let createdId: string;
    try {
      createdId = await prisma.$transaction(async (tx) => {
        const created = await tx.workspaceInvitation.create({
          data: {
            workspaceId: context.workspaceId,
            email: normalizedEmail,
            tokenHash,
            roleId: role.id,
            invitedByUserId: context.userId,
            status: 'pending',
            expiresAt,
          },
        });

        await recordAudit(tx, {
          actorUserId: context.userId,
          action: 'workspace.invitation_created',
          targetType: 'workspace_invitation',
          targetId: created.id,
          workspaceId: context.workspaceId,
          metadata: { email: normalizedEmail, roleKey: role.key },
          requestId,
        });

        return created.id;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError(
          `A pending invitation already exists for ${normalizedEmail} in this workspace`,
        );
      }
      throw err;
    }

    const emailSender = createEmailSender();
    await emailSender.sendWorkspaceInvitationEmail({
      to: normalizedEmail,
      workspaceName: workspace.name,
      roleName: role.name,
      inviterName: inviter?.displayName ?? 'A workspace administrator',
      token: rawToken,
      acceptUrl: buildInvitationAcceptUrl(rawToken),
      expiresAt: expiresAt.toISOString(),
    });

    const full = await workspaceRepository.findInvitationById(context.workspaceId, createdId);
    if (!full) {
      throw new NotFoundError('Created invitation not found');
    }
    return mapInvitation(full);
  },

  async revokeInvitation(
    context: WorkspaceContext,
    invitationId: string,
    requestId?: string | null,
  ): Promise<WorkspaceInvitationDto> {
    const invitation = await workspaceRepository.findInvitationById(
      context.workspaceId,
      invitationId,
    );
    if (!invitation) {
      throw new NotFoundError('Workspace invitation not found');
    }
    if (invitation.status !== 'pending') {
      throw new ConflictError(`Cannot revoke invitation with status "${invitation.status}"`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: {
          status: 'revoked',
          revokedAt: new Date(),
        },
      });

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.invitation_revoked',
        targetType: 'workspace_invitation',
        targetId: invitation.id,
        workspaceId: context.workspaceId,
        metadata: { email: invitation.email },
        requestId,
      });
    });

    const updated = await workspaceRepository.findInvitationById(context.workspaceId, invitationId);
    if (!updated) {
      throw new NotFoundError('Workspace invitation not found');
    }
    return mapInvitation(updated);
  },

  async resendInvitation(
    context: WorkspaceContext,
    invitationId: string,
    requestId?: string | null,
  ): Promise<WorkspaceInvitationDto> {
    const invitation = await workspaceRepository.findInvitationById(
      context.workspaceId,
      invitationId,
    );
    if (!invitation) {
      throw new NotFoundError('Workspace invitation not found');
    }
    if (invitation.status !== 'pending') {
      throw new ConflictError(`Cannot resend invitation with status "${invitation.status}"`);
    }

    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: {
          tokenHash,
          expiresAt,
        },
      });

      await recordAudit(tx, {
        actorUserId: context.userId,
        action: 'workspace.invitation_resent',
        targetType: 'workspace_invitation',
        targetId: invitation.id,
        workspaceId: context.workspaceId,
        metadata: { email: invitation.email },
        requestId,
      });
    });

    const inviter = await prisma.user.findUnique({
      where: { id: context.userId },
      select: { displayName: true },
    });
    const emailSender = createEmailSender();
    await emailSender.sendWorkspaceInvitationEmail({
      to: invitation.email,
      workspaceName: invitation.workspace.name,
      roleName: invitation.role.name,
      inviterName: inviter?.displayName ?? 'A workspace administrator',
      token: rawToken,
      acceptUrl: buildInvitationAcceptUrl(rawToken),
      expiresAt: expiresAt.toISOString(),
    });

    const updated = await workspaceRepository.findInvitationById(context.workspaceId, invitationId);
    if (!updated) {
      throw new NotFoundError('Workspace invitation not found');
    }
    return mapInvitation(updated);
  },

  async listMyPendingInvitations(userEmail: string): Promise<UserPendingInvitationDto[]> {
    const rows = await workspaceRepository.findPendingInvitationsForEmail(userEmail);
    return rows.map((inv) => ({
      id: inv.id,
      workspaceId: inv.workspace.id,
      workspaceName: inv.workspace.name,
      workspaceSlug: inv.workspace.slug,
      roleKey: inv.role.key,
      roleName: inv.role.name,
      invitedByDisplayName: inv.invitedBy?.displayName ?? null,
      expiresAt: inv.expiresAt.toISOString(),
      createdAt: inv.createdAt.toISOString(),
    }));
  },

  async acceptInvitation(
    actorUserId: string,
    actorEmail: string,
    rawToken: string,
    requestId?: string | null,
  ): Promise<WorkspaceDetailDto> {
    const tokenHash = hashToken(rawToken);
    const invitation = await workspaceRepository.findInvitationByTokenHash(tokenHash);
    if (!invitation) {
      throw new NotFoundError('Invitation token is invalid');
    }

    if (invitation.email.toLowerCase() !== actorEmail.toLowerCase()) {
      throw new ForbiddenError('This invitation was issued for a different email address');
    }

    if (invitation.status !== 'pending' || invitation.revokedAt !== null) {
      throw new ConflictError(`Invitation is no longer valid (status: ${invitation.status})`);
    }

    if (invitation.expiresAt <= new Date()) {
      await prisma.workspaceInvitation.updateMany({
        where: { id: invitation.id, status: 'pending' },
        data: { status: 'expired' },
      });
      throw new ConflictError('Invitation has expired');
    }

    if (invitation.workspace.status !== 'active' || invitation.workspace.deletedAt !== null) {
      throw new ForbiddenError('Target workspace is inactive or unavailable');
    }

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.workspaceInvitation.updateMany({
        where: {
          id: invitation.id,
          status: 'pending',
          expiresAt: { gt: new Date() },
        },
        data: {
          status: 'accepted',
          acceptedByUserId: actorUserId,
          respondedAt: new Date(),
        },
      });

      if (claimed.count === 0) {
        throw new ConflictError('Invitation has already been processed or expired');
      }

      const membership = await tx.workspaceMembership.upsert({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId: actorUserId,
          },
        },
        create: {
          workspaceId: invitation.workspaceId,
          userId: actorUserId,
          status: 'active',
        },
        update: {
          status: 'active',
          deactivatedAt: null,
          joinedAt: new Date(),
        },
      });

      const existingRole = await tx.userRoleAssignment.findFirst({
        where: {
          userId: actorUserId,
          roleId: invitation.roleId,
          scopeType: 'workspace',
          scopeId: invitation.workspaceId,
          revokedAt: null,
        },
      });

      if (!existingRole) {
        await tx.userRoleAssignment.create({
          data: {
            userId: actorUserId,
            roleId: invitation.roleId,
            scopeType: 'workspace',
            scopeId: invitation.workspaceId,
            assignedByUserId: invitation.invitedByUserId,
          },
        });
      }

      await recordAudit(tx, {
        actorUserId,
        action: 'workspace.invitation_accepted',
        targetType: 'workspace_invitation',
        targetId: invitation.id,
        workspaceId: invitation.workspaceId,
        metadata: { membershipId: membership.id, roleKey: invitation.role.key },
        requestId,
      });
    });

    const ws = await workspaceRepository.findWorkspaceById(invitation.workspaceId, actorUserId);
    if (!ws) {
      throw new NotFoundError('Workspace not found');
    }
    return mapWorkspaceDetail(ws);
  },

  async rejectInvitation(
    actorUserId: string,
    actorEmail: string,
    rawToken: string,
    requestId?: string | null,
  ): Promise<void> {
    const tokenHash = hashToken(rawToken);
    const invitation = await workspaceRepository.findInvitationByTokenHash(tokenHash);
    if (!invitation) {
      throw new NotFoundError('Invitation token is invalid');
    }

    if (invitation.email.toLowerCase() !== actorEmail.toLowerCase()) {
      throw new ForbiddenError('This invitation was issued for a different email address');
    }

    if (invitation.status !== 'pending') {
      throw new ConflictError(`Invitation is no longer valid (status: ${invitation.status})`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: {
          status: 'rejected',
          respondedAt: new Date(),
        },
      });

      await recordAudit(tx, {
        actorUserId,
        action: 'workspace.invitation_rejected',
        targetType: 'workspace_invitation',
        targetId: invitation.id,
        workspaceId: invitation.workspaceId,
        requestId,
      });
    });
  },
};
