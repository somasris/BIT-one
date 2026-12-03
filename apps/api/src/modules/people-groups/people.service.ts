import { Prisma } from '@prisma/client';
import {
  createPaginationMeta,
  type PeopleDirectoryQuery,
  type UpdateMemberProfileInput,
} from '@bitone/shared';
import type {
  PaginationMeta,
  PersonDirectoryItemDto,
  PersonProfileDto,
  PersonRoleSummaryDto,
  WorkspaceContext,
} from '@bitone/types';
import { ForbiddenError, NotFoundError } from '../../errors/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { evaluatePermissions, hasAnyPermission } from '../rbac/permission-evaluator.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import { peopleRepository } from './people.repository.js';

async function hasWorkspacePermission(
  userId: string,
  workspaceId: string,
  permissions: readonly string[],
): Promise<boolean> {
  const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
  const evaluation = evaluatePermissions(userId, assignments, {
    scopeType: 'workspace',
    scopeId: workspaceId,
  });
  return hasAnyPermission(evaluation, permissions);
}

export const peopleService = {
  async listPeople(
    context: WorkspaceContext,
    query: PeopleDirectoryQuery,
  ): Promise<{ items: PersonDirectoryItemDto[]; meta: PaginationMeta }> {
    if (query.status && query.status !== 'active') {
      const canViewNonActive = await hasWorkspacePermission(context.userId, context.workspaceId, [
        'workspace:manage_members',
      ]);
      if (!canViewNonActive) {
        throw new ForbiddenError('Viewing non-active members requires workspace:manage_members');
      }
    }

    if (query.groupId) {
      const visible = await peopleRepository.isGroupVisibleToMember(
        context.workspaceId,
        query.groupId,
        context.membershipId,
      );
      if (!visible) {
        return {
          items: [],
          meta: createPaginationMeta(query.page, query.limit, 0),
        };
      }
    }

    const { total, rows, assignments } = await peopleRepository.listPeople(
      context.workspaceId,
      query,
      context.membershipId,
    );

    const rolesByUserId = new Map<string, PersonRoleSummaryDto[]>();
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

    const items: PersonDirectoryItemDto[] = rows.map((m) => ({
      membershipId: m.id,
      workspaceId: m.workspaceId,
      userId: m.userId,
      email: m.user.email,
      displayName: m.user.displayName,
      status: m.status,
      jobTitle: m.jobTitle,
      department: m.department,
      location: m.location,
      roles: rolesByUserId.get(m.userId) ?? [],
      groupCount: m.groupMemberships.length,
      joinedAt: m.joinedAt.toISOString(),
    }));

    return {
      items,
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async getPersonProfile(
    context: WorkspaceContext,
    targetMembershipId: string,
  ): Promise<PersonProfileDto> {
    const result = await peopleRepository.findPersonProfile(
      context.workspaceId,
      targetMembershipId,
      context.membershipId,
    );
    if (!result) {
      throw new NotFoundError('Workspace member not found');
    }

    const { member, assignments } = result;
    if (member.status !== 'active' && member.id !== context.membershipId) {
      const canViewNonActive = await hasWorkspacePermission(context.userId, context.workspaceId, [
        'workspace:manage_members',
      ]);
      if (!canViewNonActive) {
        throw new NotFoundError('Workspace member not found');
      }
    }

    return {
      membershipId: member.id,
      workspaceId: member.workspaceId,
      userId: member.userId,
      email: member.user.email,
      displayName: member.user.displayName,
      status: member.status,
      jobTitle: member.jobTitle,
      department: member.department,
      bio: member.bio,
      location: member.location,
      roles: assignments.map((a) => ({
        assignmentId: a.id,
        roleId: a.role.id,
        roleKey: a.role.key,
        roleName: a.role.name,
      })),
      groupCount: member.groupMemberships.length,
      groups: member.groupMemberships.map((gm) => ({
        id: gm.group.id,
        name: gm.group.name,
        slug: gm.group.slug,
        visibility: gm.group.visibility,
        status: gm.group.status,
        groupRole: gm.role,
      })),
      joinedAt: member.joinedAt.toISOString(),
      deactivatedAt: member.deactivatedAt ? member.deactivatedAt.toISOString() : null,
      createdAt: member.createdAt.toISOString(),
      updatedAt: member.updatedAt.toISOString(),
    };
  },

  async updatePersonProfile(
    context: WorkspaceContext,
    targetMembershipId: string,
    input: UpdateMemberProfileInput,
    requestId?: string | null,
  ): Promise<PersonProfileDto> {
    const isSelf = targetMembershipId === context.membershipId;
    if (!isSelf) {
      const canUpdateOthers = await hasWorkspacePermission(context.userId, context.workspaceId, [
        'user:update',
        'workspace:manage_members',
      ]);
      if (!canUpdateOthers) {
        throw new ForbiddenError('You do not have permission to update this member profile');
      }
    }

    const existing = await prisma.workspaceMembership.findFirst({
      where: {
        id: targetMembershipId,
        workspaceId: context.workspaceId,
      },
      select: { id: true, userId: true, status: true },
    });
    if (!existing) {
      throw new NotFoundError('Workspace member not found');
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspaceMembership.update({
        where: {
          workspaceId_id: {
            workspaceId: context.workspaceId,
            id: targetMembershipId,
          },
        },
        data: {
          ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
          ...(input.department !== undefined ? { department: input.department } : {}),
          ...(input.bio !== undefined ? { bio: input.bio } : {}),
          ...(input.location !== undefined ? { location: input.location } : {}),
        },
      });

      await tx.authorizationAuditLog.create({
        data: {
          actorUserId: context.userId,
          action: 'workspace.member_profile_updated',
          targetType: 'workspace_membership',
          targetId: targetMembershipId,
          scopeType: 'workspace',
          scopeId: context.workspaceId,
          outcome: 'mutated',
          metadata: {
            isSelf,
            fields: Object.keys(input),
          } as Prisma.InputJsonValue,
          requestId: requestId ?? null,
        },
      });
    });

    return this.getPersonProfile(context, targetMembershipId);
  },
};
