import { Prisma } from '@prisma/client';
import { normalizeResponsibilitySlug } from '@bitone/shared';
import type {
  PaginationMeta,
  ResponsibilityAssigneeSummaryDto,
  ResponsibilityAssignmentDto,
  ResponsibilityDetailDto,
  ResponsibilitySummaryDto,
  WorkspaceContext,
} from '@bitone/types';
import { BadRequestError, ConflictError, NotFoundError } from '../../errors/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import {
  responsibilitiesRepository,
  responsibilityAssignmentInclude,
  type ListResponsibilitiesFilter,
} from './responsibilities.repository.js';
import {
  responsibilityAccessPolicy,
  type ResponsibilityAccessSubject,
} from './responsibility-access.policy.js';

function isPrismaUniqueError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

function mapAssignmentDto(
  row: Prisma.ResponsibilityAssignmentGetPayload<{
    include: typeof responsibilityAssignmentInclude;
  }>,
  scopeName: string | null,
): ResponsibilityAssignmentDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    responsibilityId: row.responsibilityId,
    responsibilityName: row.responsibility.name,
    responsibilitySlug: row.responsibility.slug,
    responsibilityCategory: row.responsibility.category,
    scopeType: row.responsibility.scopeType,
    scopeId: row.responsibility.scopeId,
    scopeName,
    membershipId: row.membershipId,
    userId: row.workspaceMembership.userId,
    displayName: row.workspaceMembership.user.displayName,
    email: row.workspaceMembership.user.email,
    jobTitle: row.workspaceMembership.jobTitle,
    department: row.workspaceMembership.department,
    membershipStatus: row.workspaceMembership.status,
    isInCharge: row.isInCharge,
    status: row.status,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    endReason: row.endReason,
    notes: row.notes,
    assignedByUserId: row.assignedByUserId,
    endedByUserId: row.endedByUserId,
    transferredFromAssignmentId: row.transferredFromAssignmentId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapAssigneeSummary(row: {
  id: string;
  membershipId: string;
  isInCharge: boolean;
  status: string;
  startsAt: Date;
  endsAt: Date | null;
  workspaceMembership: {
    userId: string;
    status: string;
    user: { displayName: string; email: string };
  };
}): ResponsibilityAssigneeSummaryDto {
  return {
    assignmentId: row.id,
    membershipId: row.membershipId,
    userId: row.workspaceMembership.userId,
    displayName: row.workspaceMembership.user.displayName,
    email: row.workspaceMembership.user.email,
    membershipStatus: row.workspaceMembership.status,
    isInCharge: row.isInCharge,
    status: row.status,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
  };
}

async function resolveScopeContext(
  workspaceId: string,
  callerMembershipId: string,
  scopeType: string,
  scopeId: string | null,
): Promise<{
  scopeName: string | null;
  groupVisibility: string | null;
  callerIsGroupMember: boolean;
  projectVisibility: string | null;
  callerIsProjectMember: boolean;
}> {
  if (scopeType === 'group' && scopeId) {
    const group = await responsibilitiesRepository.findGroupInWorkspace(workspaceId, scopeId);
    if (!group) {
      return {
        scopeName: null,
        groupVisibility: 'private',
        callerIsGroupMember: false,
        projectVisibility: null,
        callerIsProjectMember: true,
      };
    }

    const membership = await prisma.groupMembership.findUnique({
      where: {
        workspaceId_groupId_membershipId: {
          workspaceId,
          groupId: scopeId,
          membershipId: callerMembershipId,
        },
      },
      select: { id: true },
    });

    return {
      scopeName: group.name,
      groupVisibility: group.visibility,
      callerIsGroupMember: Boolean(membership),
      projectVisibility: null,
      callerIsProjectMember: true,
    };
  }

  if (scopeType === 'project' && scopeId) {
    const project = await responsibilitiesRepository.findProjectInWorkspace(workspaceId, scopeId);
    if (!project) {
      return {
        scopeName: null,
        groupVisibility: null,
        callerIsGroupMember: true,
        projectVisibility: 'private',
        callerIsProjectMember: false,
      };
    }

    const membership = await prisma.projectMembership.findFirst({
      where: {
        workspaceId,
        projectId: scopeId,
        membershipId: callerMembershipId,
        status: 'active',
      },
      select: { id: true },
    });

    return {
      scopeName: project.name,
      groupVisibility: null,
      callerIsGroupMember: true,
      projectVisibility: project.visibility,
      callerIsProjectMember: Boolean(membership),
    };
  }

  return {
    scopeName: null,
    groupVisibility: null,
    callerIsGroupMember: true,
    projectVisibility: null,
    callerIsProjectMember: true,
  };
}

async function loadVisibleResponsibility(context: WorkspaceContext, responsibilityId: string) {
  const row = await responsibilitiesRepository.findById(context.workspaceId, responsibilityId);
  if (!row) {
    throw new NotFoundError('Responsibility not found');
  }

  const scopeCtx = await resolveScopeContext(
    context.workspaceId,
    context.membershipId,
    row.scopeType,
    row.scopeId,
  );

  const subject: ResponsibilityAccessSubject = {
    status: row.status,
    scopeType: row.scopeType,
    groupVisibility: scopeCtx.groupVisibility,
    callerIsGroupMember: scopeCtx.callerIsGroupMember,
    projectVisibility: scopeCtx.projectVisibility,
    callerIsProjectMember: scopeCtx.callerIsProjectMember,
  };
  responsibilityAccessPolicy.assertCanView(subject);

  return { row, scopeCtx, subject };
}

export const responsibilitiesService = {
  async listResponsibilities(
    context: WorkspaceContext,
    query: Omit<ListResponsibilitiesFilter, 'workspaceId' | 'callerMembershipId'>,
  ): Promise<{ items: ResponsibilitySummaryDto[]; pagination: PaginationMeta }> {
    const { total, items, groupMap, projectMap } = await responsibilitiesRepository.list({
      ...query,
      workspaceId: context.workspaceId,
      callerMembershipId: context.membershipId,
    });

    const mapped: ResponsibilitySummaryDto[] = items.map((item) => {
      const inChargeRow =
        item.assignments.find((a) => a.isInCharge && a.status === 'active') ?? null;
      const scopeName =
        item.scopeType === 'group' && item.scopeId
          ? (groupMap.get(item.scopeId)?.name ?? null)
          : item.scopeType === 'project' && item.scopeId
            ? (projectMap.get(item.scopeId)?.name ?? null)
            : null;

      return {
        id: item.id,
        workspaceId: item.workspaceId,
        name: item.name,
        slug: item.slug,
        description: item.description,
        category: item.category,
        typeLabel: item.typeLabel,
        scopeType: item.scopeType,
        scopeId: item.scopeId,
        scopeName,
        status: item.status,
        allowMultipleAssignees: item.allowMultipleAssignees,
        activeAssigneeCount: item.assignments.length,
        inCharge: inChargeRow ? mapAssigneeSummary(inChargeRow) : null,
        archivedAt: item.archivedAt ? item.archivedAt.toISOString() : null,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      };
    });

    return {
      items: mapped,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async getResponsibility(
    context: WorkspaceContext,
    responsibilityId: string,
  ): Promise<ResponsibilityDetailDto> {
    const { row, scopeCtx } = await loadVisibleResponsibility(context, responsibilityId);
    const activeAssignments = row.assignments.map((a) => mapAssignmentDto(a, scopeCtx.scopeName));
    const inChargeRow = row.assignments.find((a) => a.isInCharge && a.status === 'active') ?? null;

    return {
      id: row.id,
      workspaceId: row.workspaceId,
      name: row.name,
      slug: row.slug,
      description: row.description,
      category: row.category,
      typeLabel: row.typeLabel,
      scopeType: row.scopeType,
      scopeId: row.scopeId,
      scopeName: scopeCtx.scopeName,
      status: row.status,
      allowMultipleAssignees: row.allowMultipleAssignees,
      activeAssigneeCount: row.assignments.length,
      inCharge: inChargeRow ? mapAssigneeSummary(inChargeRow) : null,
      archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
      createdByUserId: row.createdByUserId,
      activeAssignments,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  },

  async createResponsibility(
    context: WorkspaceContext,
    input: {
      name: string;
      slug?: string;
      description?: string | null;
      category: string;
      typeLabel?: string | null;
      scopeType: 'workspace' | 'group' | 'project';
      scopeId?: string | null;
      allowMultipleAssignees: boolean;
    },
    requestId?: string | null,
  ): Promise<ResponsibilityDetailDto> {
    const slug = input.slug ?? normalizeResponsibilitySlug(input.name);
    const existing = await responsibilitiesRepository.findBySlug(context.workspaceId, slug);
    if (existing) {
      throw new ConflictError(
        `A responsibility with slug '${slug}' already exists in this workspace`,
      );
    }

    if (input.scopeType === 'group') {
      if (!input.scopeId) {
        throw new BadRequestError('Group-scoped responsibilities require a scopeId');
      }
      const group = await responsibilitiesRepository.findGroupInWorkspace(
        context.workspaceId,
        input.scopeId,
      );
      if (!group) {
        throw new NotFoundError('Target group not found in this workspace');
      }
      if (group.visibility === 'private') {
        const callerMember = await prisma.groupMembership.findUnique({
          where: {
            workspaceId_groupId_membershipId: {
              workspaceId: context.workspaceId,
              groupId: group.id,
              membershipId: context.membershipId,
            },
          },
          select: { id: true },
        });
        if (!callerMember) {
          throw new NotFoundError('Target group not found in this workspace');
        }
      }
    } else if (input.scopeType === 'project') {
      if (!input.scopeId) {
        throw new BadRequestError('Project-scoped responsibilities require a scopeId');
      }
      const project = await responsibilitiesRepository.findProjectInWorkspace(
        context.workspaceId,
        input.scopeId,
      );
      if (!project) {
        throw new NotFoundError('Target project not found in this workspace');
      }
      if (project.visibility === 'private') {
        const callerMember = await prisma.projectMembership.findFirst({
          where: {
            workspaceId: context.workspaceId,
            projectId: project.id,
            membershipId: context.membershipId,
            status: 'active',
          },
          select: { id: true },
        });
        if (!callerMember) {
          throw new NotFoundError('Target project not found in this workspace');
        }
      }
    }

    const created = await prisma.responsibility.create({
      data: {
        workspaceId: context.workspaceId,
        name: input.name,
        slug,
        description: input.description ?? null,
        category: input.category,
        typeLabel: input.typeLabel ?? null,
        scopeType: input.scopeType,
        scopeId:
          input.scopeType === 'group' || input.scopeType === 'project'
            ? (input.scopeId ?? null)
            : null,
        status: 'active',
        allowMultipleAssignees: input.allowMultipleAssignees,
        createdByUserId: context.userId,
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'responsibility.created',
      targetType: 'responsibility',
      targetId: created.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: {
        name: created.name,
        scopeType: created.scopeType,
        scopeId: created.scopeId,
      },
      requestId: requestId ?? null,
    });

    return this.getResponsibility(context, created.id);
  },

  async updateResponsibility(
    context: WorkspaceContext,
    responsibilityId: string,
    input: {
      name?: string;
      slug?: string;
      description?: string | null;
      category?: string;
      typeLabel?: string | null;
      status?: 'active' | 'inactive';
      allowMultipleAssignees?: boolean;
    },
    requestId?: string | null,
  ): Promise<ResponsibilityDetailDto> {
    const { row } = await loadVisibleResponsibility(context, responsibilityId);

    if (row.status === 'archived') {
      throw new ConflictError('Archived responsibilities cannot be edited; unarchive first');
    }

    if (input.slug && input.slug !== row.slug) {
      const conflict = await responsibilitiesRepository.findBySlug(context.workspaceId, input.slug);
      if (conflict && conflict.id !== row.id) {
        throw new ConflictError(`A responsibility with slug '${input.slug}' already exists`);
      }
    }

    if (input.allowMultipleAssignees === false && row.assignments.length > 1) {
      throw new ConflictError(
        'Cannot disable multiple assignees while more than one active or scheduled assignment exists',
      );
    }

    await prisma.responsibility.update({
      where: { workspaceId_id: { workspaceId: context.workspaceId, id: row.id } },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.typeLabel !== undefined ? { typeLabel: input.typeLabel } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.allowMultipleAssignees !== undefined
          ? { allowMultipleAssignees: input.allowMultipleAssignees }
          : {}),
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'responsibility.updated',
      targetType: 'responsibility',
      targetId: row.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: { updatedFields: Object.keys(input) },
      requestId: requestId ?? null,
    });

    return this.getResponsibility(context, row.id);
  },

  async archiveResponsibility(
    context: WorkspaceContext,
    responsibilityId: string,
    requestId?: string | null,
  ): Promise<ResponsibilityDetailDto> {
    const { row } = await loadVisibleResponsibility(context, responsibilityId);
    if (row.status === 'archived') {
      throw new ConflictError('Responsibility is already archived');
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.responsibility.update({
        where: { workspaceId_id: { workspaceId: context.workspaceId, id: row.id } },
        data: { status: 'archived', archivedAt: now },
      });

      await tx.responsibilityAssignment.updateMany({
        where: {
          workspaceId: context.workspaceId,
          responsibilityId: row.id,
          status: { in: ['active', 'scheduled'] },
        },
        data: {
          status: 'ended',
          endedAt: now,
          endedByUserId: context.userId,
          endReason: 'responsibility_archived',
        },
      });
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'responsibility.archived',
      targetType: 'responsibility',
      targetId: row.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      requestId: requestId ?? null,
    });

    return this.getResponsibility(context, row.id);
  },

  async unarchiveResponsibility(
    context: WorkspaceContext,
    responsibilityId: string,
    requestId?: string | null,
  ): Promise<ResponsibilityDetailDto> {
    const { row } = await loadVisibleResponsibility(context, responsibilityId);
    if (row.status !== 'archived') {
      throw new ConflictError('Responsibility is not archived');
    }

    await prisma.responsibility.update({
      where: { workspaceId_id: { workspaceId: context.workspaceId, id: row.id } },
      data: { status: 'active', archivedAt: null },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'responsibility.unarchived',
      targetType: 'responsibility',
      targetId: row.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      requestId: requestId ?? null,
    });

    return this.getResponsibility(context, row.id);
  },

  async listAssignments(
    context: WorkspaceContext,
    responsibilityId: string,
    query: { page: number; limit: number; includeHistory: boolean },
  ): Promise<{ items: ResponsibilityAssignmentDto[]; pagination: PaginationMeta }> {
    const { scopeCtx } = await loadVisibleResponsibility(context, responsibilityId);
    const { total, items } = await responsibilitiesRepository.listAssignments(
      context.workspaceId,
      responsibilityId,
      query.page,
      query.limit,
      query.includeHistory,
    );

    return {
      items: items.map((item) => mapAssignmentDto(item, scopeCtx.scopeName)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async assignResponsibility(
    context: WorkspaceContext,
    responsibilityId: string,
    input: {
      membershipId: string;
      isInCharge: boolean;
      startsAt?: string;
      endsAt?: string | null;
      notes?: string | null;
    },
    requestId?: string | null,
  ): Promise<ResponsibilityAssignmentDto> {
    const { scopeCtx, subject } = await loadVisibleResponsibility(context, responsibilityId);
    responsibilityAccessPolicy.assertActiveForAssignment(subject);

    const startsAtDate = input.startsAt ? new Date(input.startsAt) : new Date();
    const endsAtDate = input.endsAt ? new Date(input.endsAt) : null;
    const isScheduled = startsAtDate.getTime() > Date.now() + 1000;
    const initialStatus = isScheduled ? 'scheduled' : 'active';

    try {
      const created = await prisma.$transaction(async (tx) => {
        // Serialize concurrent assignment/In-Charge mutations on this responsibility.
        await tx.$queryRaw`SELECT id FROM responsibilities WHERE id = ${responsibilityId}::uuid AND workspace_id = ${context.workspaceId}::uuid FOR UPDATE`;

        const resp = await tx.responsibility.findUnique({
          where: { workspaceId_id: { workspaceId: context.workspaceId, id: responsibilityId } },
        });
        if (!resp || resp.status !== 'active') {
          throw new ConflictError('Responsibility is not active');
        }

        const targetMember = await tx.workspaceMembership.findUnique({
          where: { workspaceId_id: { workspaceId: context.workspaceId, id: input.membershipId } },
        });
        if (!targetMember) {
          throw new NotFoundError('Target workspace member not found');
        }
        if (targetMember.status !== 'active') {
          throw new ConflictError(
            'Responsibilities can only be assigned to active workspace members',
          );
        }

        if (resp.scopeType === 'group' && resp.scopeId && scopeCtx.groupVisibility === 'private') {
          const isGroupMember = await tx.groupMembership.findUnique({
            where: {
              workspaceId_groupId_membershipId: {
                workspaceId: context.workspaceId,
                groupId: resp.scopeId,
                membershipId: input.membershipId,
              },
            },
            select: { id: true },
          });
          if (!isGroupMember) {
            throw new ConflictError(
              'Private-group responsibilities can only be assigned to members of that group',
            );
          }
        }

        if (resp.scopeType === 'project' && resp.scopeId) {
          const isProjectMember = await tx.projectMembership.findFirst({
            where: {
              workspaceId: context.workspaceId,
              projectId: resp.scopeId,
              membershipId: input.membershipId,
              status: 'active',
            },
            select: { id: true },
          });
          if (!isProjectMember) {
            throw new ConflictError(
              'Project responsibilities can only be assigned to active members of that project',
            );
          }
        }

        const activeCount = await tx.responsibilityAssignment.count({
          where: {
            workspaceId: context.workspaceId,
            responsibilityId,
            status: { in: ['active', 'scheduled'] },
          },
        });
        if (!resp.allowMultipleAssignees && activeCount >= 1) {
          throw new ConflictError(
            'This responsibility allows only a single active assignee; transfer or end the current assignment first',
          );
        }

        if (input.isInCharge && initialStatus === 'active') {
          const existingInCharge = await tx.responsibilityAssignment.findFirst({
            where: {
              workspaceId: context.workspaceId,
              responsibilityId,
              status: 'active',
              isInCharge: true,
            },
            select: { id: true },
          });
          if (existingInCharge) {
            throw new ConflictError(
              'This responsibility already has an active In-Charge; transfer or demote the existing In-Charge first',
            );
          }
        }

        return tx.responsibilityAssignment.create({
          data: {
            workspaceId: context.workspaceId,
            responsibilityId,
            membershipId: input.membershipId,
            isInCharge: input.isInCharge,
            status: initialStatus,
            startsAt: startsAtDate,
            endsAt: endsAtDate,
            notes: input.notes ?? null,
            assignedByUserId: context.userId,
          },
          include: responsibilityAssignmentInclude,
        });
      });

      await rbacRepository.createAuditLog({
        actorUserId: context.userId,
        action: 'responsibility.assigned',
        targetType: 'responsibility_assignment',
        targetId: created.id,
        scopeType: 'workspace',
        scopeId: context.workspaceId,
        outcome: 'mutated',
        metadata: {
          responsibilityId,
          membershipId: input.membershipId,
          isInCharge: input.isInCharge,
        },
        requestId: requestId ?? null,
      });

      return mapAssignmentDto(created, scopeCtx.scopeName);
    } catch (err) {
      if (isPrismaUniqueError(err)) {
        throw new ConflictError(
          'Member is already assigned to this responsibility or another active In-Charge exists',
        );
      }
      throw err;
    }
  },

  async updateAssignment(
    context: WorkspaceContext,
    responsibilityId: string,
    assignmentId: string,
    input: {
      isInCharge?: boolean;
      endsAt?: string | null;
      notes?: string | null;
    },
    requestId?: string | null,
  ): Promise<ResponsibilityAssignmentDto> {
    const { scopeCtx, subject } = await loadVisibleResponsibility(context, responsibilityId);
    responsibilityAccessPolicy.assertActiveForAssignment(subject);

    try {
      const updated = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM responsibilities WHERE id = ${responsibilityId}::uuid AND workspace_id = ${context.workspaceId}::uuid FOR UPDATE`;

        const existing = await tx.responsibilityAssignment.findFirst({
          where: {
            id: assignmentId,
            workspaceId: context.workspaceId,
            responsibilityId,
          },
        });
        if (!existing) {
          throw new NotFoundError('Responsibility assignment not found');
        }
        if (existing.status !== 'active' && existing.status !== 'scheduled') {
          throw new ConflictError('Only active or scheduled assignments can be updated');
        }

        if (input.endsAt) {
          const endMs = Date.parse(input.endsAt);
          if (endMs <= existing.startsAt.getTime()) {
            throw new BadRequestError('End date must be after start date');
          }
        }

        if (input.isInCharge === true && !existing.isInCharge && existing.status === 'active') {
          const otherInCharge = await tx.responsibilityAssignment.findFirst({
            where: {
              workspaceId: context.workspaceId,
              responsibilityId,
              status: 'active',
              isInCharge: true,
              id: { not: existing.id },
            },
            select: { id: true },
          });
          if (otherInCharge) {
            throw new ConflictError(
              'Another active In-Charge already exists for this responsibility',
            );
          }
        }

        return tx.responsibilityAssignment.update({
          where: { id: existing.id },
          data: {
            ...(input.isInCharge !== undefined ? { isInCharge: input.isInCharge } : {}),
            ...(input.endsAt !== undefined
              ? { endsAt: input.endsAt ? new Date(input.endsAt) : null }
              : {}),
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
          },
          include: responsibilityAssignmentInclude,
        });
      });

      await rbacRepository.createAuditLog({
        actorUserId: context.userId,
        action: 'responsibility.assignment_updated',
        targetType: 'responsibility_assignment',
        targetId: updated.id,
        scopeType: 'workspace',
        scopeId: context.workspaceId,
        outcome: 'mutated',
        metadata: { responsibilityId, updatedFields: Object.keys(input) },
        requestId: requestId ?? null,
      });

      return mapAssignmentDto(updated, scopeCtx.scopeName);
    } catch (err) {
      if (isPrismaUniqueError(err)) {
        throw new ConflictError('Another active In-Charge already exists for this responsibility');
      }
      throw err;
    }
  },

  async transferAssignment(
    context: WorkspaceContext,
    responsibilityId: string,
    assignmentId: string,
    input: {
      targetMembershipId: string;
      isInCharge?: boolean;
      startsAt?: string;
      endsAt?: string | null;
      notes?: string | null;
    },
    requestId?: string | null,
  ): Promise<ResponsibilityAssignmentDto> {
    const { scopeCtx, subject } = await loadVisibleResponsibility(context, responsibilityId);
    responsibilityAccessPolicy.assertActiveForAssignment(subject);

    const startsAtDate = input.startsAt ? new Date(input.startsAt) : new Date();
    const endsAtDate = input.endsAt ? new Date(input.endsAt) : null;
    const now = new Date();

    try {
      const created = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM responsibilities WHERE id = ${responsibilityId}::uuid AND workspace_id = ${context.workspaceId}::uuid FOR UPDATE`;

        const source = await tx.responsibilityAssignment.findFirst({
          where: {
            id: assignmentId,
            workspaceId: context.workspaceId,
            responsibilityId,
          },
        });
        if (!source) {
          throw new NotFoundError('Responsibility assignment not found');
        }
        if (source.membershipId === input.targetMembershipId) {
          throw new BadRequestError(
            'Cannot transfer a responsibility assignment to the same member',
          );
        }

        // Concurrency-safe conditional transition of source assignment.
        const closed = await tx.responsibilityAssignment.updateMany({
          where: {
            id: source.id,
            workspaceId: context.workspaceId,
            responsibilityId,
            status: { in: ['active', 'scheduled'] },
          },
          data: {
            status: 'transferred',
            endedAt: now,
            endedByUserId: context.userId,
            endReason: 'transferred',
          },
        });
        if (closed.count === 0) {
          throw new ConflictError('Assignment has already been ended or transferred');
        }

        const targetMember = await tx.workspaceMembership.findUnique({
          where: {
            workspaceId_id: { workspaceId: context.workspaceId, id: input.targetMembershipId },
          },
        });
        if (!targetMember) {
          throw new NotFoundError('Target workspace member not found');
        }
        if (targetMember.status !== 'active') {
          throw new ConflictError(
            'Cannot transfer responsibility to a non-active workspace member',
          );
        }

        const resp = await tx.responsibility.findUnique({
          where: { workspaceId_id: { workspaceId: context.workspaceId, id: responsibilityId } },
          select: { scopeType: true, scopeId: true },
        });
        if (resp?.scopeType === 'group' && resp.scopeId && scopeCtx.groupVisibility === 'private') {
          const isGroupMember = await tx.groupMembership.findUnique({
            where: {
              workspaceId_groupId_membershipId: {
                workspaceId: context.workspaceId,
                groupId: resp.scopeId,
                membershipId: input.targetMembershipId,
              },
            },
            select: { id: true },
          });
          if (!isGroupMember) {
            throw new ConflictError(
              'Private-group responsibilities can only be transferred to members of that group',
            );
          }
        }

        if (resp?.scopeType === 'project' && resp.scopeId) {
          const isProjectMember = await tx.projectMembership.findFirst({
            where: {
              workspaceId: context.workspaceId,
              projectId: resp.scopeId,
              membershipId: input.targetMembershipId,
              status: 'active',
            },
            select: { id: true },
          });
          if (!isProjectMember) {
            throw new ConflictError(
              'Project responsibilities can only be transferred to active members of that project',
            );
          }
        }

        const nextIsInCharge = input.isInCharge ?? source.isInCharge;
        const nextStatus = startsAtDate.getTime() > Date.now() + 1000 ? 'scheduled' : 'active';

        if (nextIsInCharge && nextStatus === 'active') {
          const otherInCharge = await tx.responsibilityAssignment.findFirst({
            where: {
              workspaceId: context.workspaceId,
              responsibilityId,
              status: 'active',
              isInCharge: true,
            },
            select: { id: true },
          });
          if (otherInCharge) {
            throw new ConflictError(
              'Another active In-Charge already exists for this responsibility',
            );
          }
        }

        return tx.responsibilityAssignment.create({
          data: {
            workspaceId: context.workspaceId,
            responsibilityId,
            membershipId: input.targetMembershipId,
            isInCharge: nextIsInCharge,
            status: nextStatus,
            startsAt: startsAtDate,
            endsAt: endsAtDate,
            notes: input.notes ?? null,
            assignedByUserId: context.userId,
            transferredFromAssignmentId: source.id,
          },
          include: responsibilityAssignmentInclude,
        });
      });

      await rbacRepository.createAuditLog({
        actorUserId: context.userId,
        action: 'responsibility.transferred',
        targetType: 'responsibility_assignment',
        targetId: created.id,
        scopeType: 'workspace',
        scopeId: context.workspaceId,
        outcome: 'mutated',
        metadata: {
          responsibilityId,
          fromAssignmentId: assignmentId,
          toMembershipId: input.targetMembershipId,
        },
        requestId: requestId ?? null,
      });

      return mapAssignmentDto(created, scopeCtx.scopeName);
    } catch (err) {
      if (isPrismaUniqueError(err)) {
        throw new ConflictError('Target member is already assigned to this responsibility');
      }
      throw err;
    }
  },

  async endAssignment(
    context: WorkspaceContext,
    responsibilityId: string,
    assignmentId: string,
    input: { reason: 'manual_end' | 'revoked'; notes?: string | null },
    requestId?: string | null,
  ): Promise<ResponsibilityAssignmentDto> {
    const { scopeCtx } = await loadVisibleResponsibility(context, responsibilityId);
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.responsibilityAssignment.findFirst({
        where: {
          id: assignmentId,
          workspaceId: context.workspaceId,
          responsibilityId,
        },
      });
      if (!existing) {
        throw new NotFoundError('Responsibility assignment not found');
      }
      if (existing.status !== 'active' && existing.status !== 'scheduled') {
        throw new ConflictError('Assignment is already ended or transferred');
      }

      return tx.responsibilityAssignment.update({
        where: { id: existing.id },
        data: {
          status: input.reason === 'revoked' ? 'revoked' : 'ended',
          endedAt: now,
          endedByUserId: context.userId,
          endReason: input.reason,
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
        include: responsibilityAssignmentInclude,
      });
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'responsibility.ended',
      targetType: 'responsibility_assignment',
      targetId: updated.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: { responsibilityId, reason: input.reason },
      requestId: requestId ?? null,
    });

    return mapAssignmentDto(updated, scopeCtx.scopeName);
  },

  async listMemberResponsibilities(
    context: WorkspaceContext,
    membershipId: string,
    includeHistory: boolean,
  ): Promise<ResponsibilityAssignmentDto[]> {
    const targetMember = await responsibilitiesRepository.findActiveMembership(
      context.workspaceId,
      membershipId,
    );
    if (!targetMember) {
      throw new NotFoundError('Workspace member not found');
    }

    const { items, groupMap, projectMap } =
      await responsibilitiesRepository.listMemberResponsibilities(
        context.workspaceId,
        membershipId,
        context.membershipId,
        includeHistory,
      );

    return items.map((item) => {
      const scopeName =
        item.responsibility.scopeType === 'group' && item.responsibility.scopeId
          ? (groupMap.get(item.responsibility.scopeId)?.name ?? null)
          : item.responsibility.scopeType === 'project' && item.responsibility.scopeId
            ? (projectMap.get(item.responsibility.scopeId)?.name ?? null)
            : null;
      return mapAssignmentDto(item, scopeName);
    });
  },
};
