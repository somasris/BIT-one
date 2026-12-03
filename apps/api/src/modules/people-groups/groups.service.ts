import { Prisma } from '@prisma/client';
import {
  createPaginationMeta,
  normalizeGroupSlug,
  type AddGroupMemberInput,
  type CreateGroupInput,
  type ListGroupMembersQuery,
  type ListGroupsQuery,
  type UpdateGroupInput,
  type UpdateGroupMemberRoleInput,
} from '@bitone/shared';
import type {
  GroupDetailDto,
  GroupMemberRole,
  GroupMembershipDto,
  GroupSummaryDto,
  PaginationMeta,
  WorkspaceContext,
} from '@bitone/types';
import { BadRequestError, ConflictError, NotFoundError } from '../../errors/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { evaluatePermissions, hasPermission } from '../rbac/permission-evaluator.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import { groupAccessPolicy, type GroupAccessSubject } from './group-access.policy.js';
import { groupsRepository } from './groups.repository.js';

type GroupWithMemberships = NonNullable<Awaited<ReturnType<typeof groupsRepository.findGroupById>>>;

function mapGroupSummary(g: GroupWithMemberships, callerMembershipId: string): GroupSummaryDto {
  const myMembership = g.memberships.find((m) => m.membershipId === callerMembershipId);
  const leaderCount = g.memberships.filter((m) => m.role === 'leader').length;
  return {
    id: g.id,
    workspaceId: g.workspaceId,
    name: g.name,
    slug: g.slug,
    description: g.description,
    visibility: g.visibility,
    status: g.status,
    memberCount: g.memberships.length,
    leaderCount,
    myGroupRole: (myMembership?.role as GroupMemberRole | undefined) ?? null,
    archivedAt: g.archivedAt ? g.archivedAt.toISOString() : null,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
  };
}

function mapGroupDetail(g: GroupWithMemberships, callerMembershipId: string): GroupDetailDto {
  return {
    ...mapGroupSummary(g, callerMembershipId),
    createdByUserId: g.createdByUserId,
  };
}

function toSubject(
  g: GroupWithMemberships | null,
  callerMembershipId: string,
): GroupAccessSubject | null {
  if (!g) return null;
  const myMembership = g.memberships.find((m) => m.membershipId === callerMembershipId);
  return {
    visibility: g.visibility,
    status: g.status,
    myGroupRole: (myMembership?.role as GroupMemberRole | undefined) ?? null,
  };
}

async function getWorkspaceAuthContext(userId: string, workspaceId: string) {
  const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
  const evaluation = evaluatePermissions(userId, assignments, {
    scopeType: 'workspace',
    scopeId: workspaceId,
  });
  const workspaceAssignments = assignments.filter(
    (a) => a.scopeType === 'workspace' && a.scopeId === workspaceId && a.revokedAt === null,
  );
  // OD-5.1: workspace_viewer (when it is the user's only workspace role) cannot self-join public groups.
  const hasNonViewerWorkspaceRole =
    workspaceAssignments.length > 0
      ? workspaceAssignments.some((a) => a.roleKey !== 'workspace_viewer')
      : hasPermission(evaluation, 'task:create');

  return {
    evaluation,
    hasNonViewerWorkspaceRole,
  };
}

async function assertNotLastLeaderInActiveGroup(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  groupId: string,
  targetMembershipId: string,
): Promise<void> {
  const group = await tx.group.findFirst({
    where: { id: groupId, workspaceId },
    select: { status: true },
  });
  if (!group) {
    throw new NotFoundError('Group not found');
  }
  if (group.status === 'archived') {
    throw new ConflictError('Archived groups are read-only for membership changes');
  }

  const target = await tx.groupMembership.findUnique({
    where: {
      workspaceId_groupId_membershipId: {
        workspaceId,
        groupId,
        membershipId: targetMembershipId,
      },
    },
    select: { id: true, role: true },
  });
  if (!target) {
    throw new NotFoundError('Group membership not found');
  }

  if (target.role === 'leader') {
    const leaderCount = await tx.groupMembership.count({
      where: {
        workspaceId,
        groupId,
        role: 'leader',
      },
    });
    if (leaderCount <= 1) {
      throw new ConflictError(
        'The last leader cannot leave or be removed from an active group. Promote another leader or archive the group first.',
      );
    }
  }
}

export const groupsService = {
  async listGroups(
    context: WorkspaceContext,
    query: ListGroupsQuery,
  ): Promise<{ items: GroupSummaryDto[]; meta: PaginationMeta }> {
    const { total, rows } = await groupsRepository.listGroups(
      context.workspaceId,
      query,
      context.membershipId,
    );

    return {
      items: rows.map((g) => mapGroupSummary(g, context.membershipId)),
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async createGroup(
    context: WorkspaceContext,
    input: CreateGroupInput,
    requestId?: string | null,
  ): Promise<GroupDetailDto> {
    const slug = input.slug ? normalizeGroupSlug(input.slug) : normalizeGroupSlug(input.name);
    if (slug.length < 2) {
      throw new BadRequestError('Group slug must be at least 2 characters');
    }

    const existing = await groupsRepository.findGroupBySlug(context.workspaceId, slug);
    if (existing) {
      throw new ConflictError(`Group slug "${slug}" already exists in this workspace`);
    }

    const createdId = await prisma.$transaction(async (tx) => {
      const group = await tx.group.create({
        data: {
          workspaceId: context.workspaceId,
          name: input.name,
          slug,
          description: input.description ?? null,
          visibility: input.visibility,
          status: 'active',
          createdByUserId: context.userId,
        },
      });

      await tx.groupMembership.create({
        data: {
          workspaceId: context.workspaceId,
          groupId: group.id,
          membershipId: context.membershipId,
          role: 'leader',
          addedByUserId: context.userId,
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'group.created',
          targetType: 'group',
          targetId: group.id,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          metadata: { slug, visibility: input.visibility } as Prisma.InputJsonValue,
          requestId: requestId ?? null,
        },
      });

      return group.id;
    });

    const full = await groupsRepository.findGroupById(context.workspaceId, createdId);
    if (!full) {
      throw new NotFoundError('Created group not found');
    }
    return mapGroupDetail(full, context.membershipId);
  },

  async getGroup(context: WorkspaceContext, groupId: string): Promise<GroupDetailDto> {
    const group = await groupsRepository.findGroupById(context.workspaceId, groupId);
    groupAccessPolicy.assertCanView(toSubject(group, context.membershipId));
    return mapGroupDetail(group!, context.membershipId);
  },

  async updateGroup(
    context: WorkspaceContext,
    groupId: string,
    input: UpdateGroupInput,
    requestId?: string | null,
  ): Promise<GroupDetailDto> {
    const [group, authCtx] = await Promise.all([
      groupsRepository.findGroupById(context.workspaceId, groupId),
      getWorkspaceAuthContext(context.userId, context.workspaceId),
    ]);

    const subject = toSubject(group, context.membershipId);
    groupAccessPolicy.assertCanUpdateMetadata(
      subject!,
      hasPermission(authCtx.evaluation, 'group:update'),
    );

    let nextSlug: string | undefined;
    if (input.slug !== undefined) {
      nextSlug = normalizeGroupSlug(input.slug);
      if (nextSlug.length < 2) {
        throw new BadRequestError('Group slug must be at least 2 characters');
      }
      if (nextSlug !== group!.slug) {
        const collision = await groupsRepository.findGroupBySlug(context.workspaceId, nextSlug);
        if (collision) {
          throw new ConflictError(`Group slug "${nextSlug}" already exists in this workspace`);
        }
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.group.update({
        where: {
          workspaceId_id: {
            workspaceId: context.workspaceId,
            id: groupId,
          },
        },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'group.updated',
          targetType: 'group',
          targetId: groupId,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          metadata: { fields: Object.keys(input) } as Prisma.InputJsonValue,
          requestId: requestId ?? null,
        },
      });
    });

    const updated = await groupsRepository.findGroupById(context.workspaceId, groupId);
    return mapGroupDetail(updated!, context.membershipId);
  },

  async archiveGroup(
    context: WorkspaceContext,
    groupId: string,
    requestId?: string | null,
  ): Promise<GroupDetailDto> {
    const [group, authCtx] = await Promise.all([
      groupsRepository.findGroupById(context.workspaceId, groupId),
      getWorkspaceAuthContext(context.userId, context.workspaceId),
    ]);

    const subject = toSubject(group, context.membershipId);
    groupAccessPolicy.assertCanArchive(subject!, hasPermission(authCtx.evaluation, 'group:delete'));

    if (group!.status === 'archived') {
      throw new ConflictError('Group is already archived');
    }

    await prisma.$transaction(async (tx) => {
      await tx.group.update({
        where: {
          workspaceId_id: {
            workspaceId: context.workspaceId,
            id: groupId,
          },
        },
        data: {
          status: 'archived',
          archivedAt: new Date(),
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'group.archived',
          targetType: 'group',
          targetId: groupId,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          requestId: requestId ?? null,
        },
      });
    });

    const updated = await groupsRepository.findGroupById(context.workspaceId, groupId);
    return mapGroupDetail(updated!, context.membershipId);
  },

  async unarchiveGroup(
    context: WorkspaceContext,
    groupId: string,
    requestId?: string | null,
  ): Promise<GroupDetailDto> {
    const [group, authCtx] = await Promise.all([
      groupsRepository.findGroupById(context.workspaceId, groupId),
      getWorkspaceAuthContext(context.userId, context.workspaceId),
    ]);

    const subject = toSubject(group, context.membershipId);
    groupAccessPolicy.assertCanArchive(subject!, hasPermission(authCtx.evaluation, 'group:delete'));

    if (group!.status === 'active') {
      throw new ConflictError('Group is already active');
    }

    await prisma.$transaction(async (tx) => {
      await tx.group.update({
        where: {
          workspaceId_id: {
            workspaceId: context.workspaceId,
            id: groupId,
          },
        },
        data: {
          status: 'active',
          archivedAt: null,
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'group.unarchived',
          targetType: 'group',
          targetId: groupId,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          requestId: requestId ?? null,
        },
      });
    });

    const updated = await groupsRepository.findGroupById(context.workspaceId, groupId);
    return mapGroupDetail(updated!, context.membershipId);
  },

  async listGroupMembers(
    context: WorkspaceContext,
    groupId: string,
    query: ListGroupMembersQuery,
  ): Promise<{ items: GroupMembershipDto[]; meta: PaginationMeta }> {
    const group = await groupsRepository.findGroupById(context.workspaceId, groupId);
    groupAccessPolicy.assertCanView(toSubject(group, context.membershipId));

    const { total, rows } = await groupsRepository.listGroupMembers(
      context.workspaceId,
      groupId,
      query,
    );

    const items: GroupMembershipDto[] = rows.map((gm) => ({
      id: gm.id,
      workspaceId: gm.workspaceId,
      groupId: gm.groupId,
      membershipId: gm.membershipId,
      userId: gm.workspaceMembership.user.id,
      displayName: gm.workspaceMembership.user.displayName,
      email: gm.workspaceMembership.user.email,
      jobTitle: gm.workspaceMembership.jobTitle,
      department: gm.workspaceMembership.department,
      role: gm.role,
      addedByUserId: gm.addedByUserId,
      joinedAt: gm.joinedAt.toISOString(),
      createdAt: gm.createdAt.toISOString(),
      updatedAt: gm.updatedAt.toISOString(),
    }));

    return {
      items,
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async addGroupMember(
    context: WorkspaceContext,
    groupId: string,
    input: AddGroupMemberInput,
    requestId?: string | null,
  ): Promise<GroupMembershipDto> {
    const [group, authCtx] = await Promise.all([
      groupsRepository.findGroupById(context.workspaceId, groupId),
      getWorkspaceAuthContext(context.userId, context.workspaceId),
    ]);

    const subject = toSubject(group, context.membershipId);
    groupAccessPolicy.assertCanManageMembers(
      subject!,
      hasPermission(authCtx.evaluation, 'group:manage_members'),
    );

    const targetWsMember = await prisma.workspaceMembership.findFirst({
      where: {
        id: input.membershipId,
        workspaceId: context.workspaceId,
        status: 'active',
      },
      include: {
        user: { select: { id: true, displayName: true, email: true } },
      },
    });
    if (!targetWsMember) {
      throw new NotFoundError('Active workspace member not found');
    }

    const existingGroupMember = await prisma.groupMembership.findUnique({
      where: {
        workspaceId_groupId_membershipId: {
          workspaceId: context.workspaceId,
          groupId,
          membershipId: input.membershipId,
        },
      },
    });
    if (existingGroupMember) {
      throw new ConflictError('Member is already in this group');
    }

    const created = await prisma.$transaction(async (tx) => {
      const gm = await tx.groupMembership.create({
        data: {
          workspaceId: context.workspaceId,
          groupId,
          membershipId: input.membershipId,
          role: input.role,
          addedByUserId: context.userId,
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'group.member_added',
          targetType: 'group_membership',
          targetId: gm.id,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          metadata: {
            groupId,
            membershipId: input.membershipId,
            role: input.role,
          } as Prisma.InputJsonValue,
          requestId: requestId ?? null,
        },
      });

      return gm;
    });

    return {
      id: created.id,
      workspaceId: created.workspaceId,
      groupId: created.groupId,
      membershipId: created.membershipId,
      userId: targetWsMember.user.id,
      displayName: targetWsMember.user.displayName,
      email: targetWsMember.user.email,
      jobTitle: targetWsMember.jobTitle,
      department: targetWsMember.department,
      role: created.role,
      addedByUserId: created.addedByUserId,
      joinedAt: created.joinedAt.toISOString(),
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  },

  async joinGroup(
    context: WorkspaceContext,
    groupId: string,
    requestId?: string | null,
  ): Promise<GroupDetailDto> {
    const [group, authCtx] = await Promise.all([
      groupsRepository.findGroupById(context.workspaceId, groupId),
      getWorkspaceAuthContext(context.userId, context.workspaceId),
    ]);

    const subject = toSubject(group, context.membershipId);
    groupAccessPolicy.assertCanSelfJoin(subject!, authCtx.hasNonViewerWorkspaceRole);

    await prisma.$transaction(async (tx) => {
      await tx.groupMembership.create({
        data: {
          workspaceId: context.workspaceId,
          groupId,
          membershipId: context.membershipId,
          role: 'member',
          addedByUserId: context.userId,
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'group.member_joined',
          targetType: 'group',
          targetId: groupId,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          requestId: requestId ?? null,
        },
      });
    });

    const updated = await groupsRepository.findGroupById(context.workspaceId, groupId);
    return mapGroupDetail(updated!, context.membershipId);
  },

  async leaveGroup(
    context: WorkspaceContext,
    groupId: string,
    requestId?: string | null,
  ): Promise<void> {
    const group = await groupsRepository.findGroupById(context.workspaceId, groupId);
    const subject = toSubject(group, context.membershipId);
    groupAccessPolicy.assertCanView(subject);
    groupAccessPolicy.assertActiveForMembershipChange(subject!);

    if (subject!.myGroupRole === null) {
      throw new NotFoundError('You are not a member of this group');
    }

    await prisma.$transaction(async (tx) => {
      await assertNotLastLeaderInActiveGroup(
        tx,
        context.workspaceId,
        groupId,
        context.membershipId,
      );

      await tx.groupMembership.delete({
        where: {
          workspaceId_groupId_membershipId: {
            workspaceId: context.workspaceId,
            groupId,
            membershipId: context.membershipId,
          },
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'group.member_left',
          targetType: 'group',
          targetId: groupId,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          requestId: requestId ?? null,
        },
      });
    });
  },

  async updateGroupMemberRole(
    context: WorkspaceContext,
    groupId: string,
    targetMembershipId: string,
    input: UpdateGroupMemberRoleInput,
    requestId?: string | null,
  ): Promise<GroupMembershipDto> {
    const [group, authCtx] = await Promise.all([
      groupsRepository.findGroupById(context.workspaceId, groupId),
      getWorkspaceAuthContext(context.userId, context.workspaceId),
    ]);

    const subject = toSubject(group, context.membershipId);
    groupAccessPolicy.assertCanManageMembers(
      subject!,
      hasPermission(authCtx.evaluation, 'group:manage_members'),
    );

    const updated = await prisma.$transaction(async (tx) => {
      if (input.role === 'member') {
        await assertNotLastLeaderInActiveGroup(
          tx,
          context.workspaceId,
          groupId,
          targetMembershipId,
        );
      }

      const existing = await tx.groupMembership.findUnique({
        where: {
          workspaceId_groupId_membershipId: {
            workspaceId: context.workspaceId,
            groupId,
            membershipId: targetMembershipId,
          },
        },
      });
      if (!existing) {
        throw new NotFoundError('Group membership not found');
      }

      const gm = await tx.groupMembership.update({
        where: { id: existing.id },
        data: { role: input.role },
        include: {
          workspaceMembership: {
            include: {
              user: { select: { id: true, displayName: true, email: true } },
            },
          },
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'group.member_role_updated',
          targetType: 'group_membership',
          targetId: gm.id,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          metadata: {
            groupId,
            membershipId: targetMembershipId,
            role: input.role,
          } as Prisma.InputJsonValue,
          requestId: requestId ?? null,
        },
      });

      return gm;
    });

    return {
      id: updated.id,
      workspaceId: updated.workspaceId,
      groupId: updated.groupId,
      membershipId: updated.membershipId,
      userId: updated.workspaceMembership.user.id,
      displayName: updated.workspaceMembership.user.displayName,
      email: updated.workspaceMembership.user.email,
      jobTitle: updated.workspaceMembership.jobTitle,
      department: updated.workspaceMembership.department,
      role: updated.role,
      addedByUserId: updated.addedByUserId,
      joinedAt: updated.joinedAt.toISOString(),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  },

  async removeGroupMember(
    context: WorkspaceContext,
    groupId: string,
    targetMembershipId: string,
    requestId?: string | null,
  ): Promise<void> {
    const [group, authCtx] = await Promise.all([
      groupsRepository.findGroupById(context.workspaceId, groupId),
      getWorkspaceAuthContext(context.userId, context.workspaceId),
    ]);

    const subject = toSubject(group, context.membershipId);
    groupAccessPolicy.assertCanManageMembers(
      subject!,
      hasPermission(authCtx.evaluation, 'group:manage_members'),
    );

    await prisma.$transaction(async (tx) => {
      await assertNotLastLeaderInActiveGroup(tx, context.workspaceId, groupId, targetMembershipId);

      await tx.groupMembership.delete({
        where: {
          workspaceId_groupId_membershipId: {
            workspaceId: context.workspaceId,
            groupId,
            membershipId: targetMembershipId,
          },
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'group.member_removed',
          targetType: 'group_membership',
          targetId: targetMembershipId,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          metadata: { groupId, membershipId: targetMembershipId } as Prisma.InputJsonValue,
          requestId: requestId ?? null,
        },
      });
    });
  },
};
