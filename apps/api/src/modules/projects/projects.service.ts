import { Prisma } from '@prisma/client';
import {
  createPaginationMeta,
  normalizeProjectSlug,
  type AddProjectMemberInput,
  type CreateProjectInput,
  type ListProjectMembersQuery,
  type ListProjectsQuery,
  type TransferProjectOwnershipInput,
  type UpdateProjectInput,
  type UpdateProjectMemberRoleInput,
} from '@bitone/shared';
import type {
  PaginationMeta,
  ProjectDetailDto,
  ProjectMemberRole,
  ProjectMembershipDto,
  ProjectSummaryDto,
  WorkspaceContext,
} from '@bitone/types';
import { BadRequestError, ConflictError, NotFoundError } from '../../errors/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { evaluatePermissions, hasPermission } from '../rbac/permission-evaluator.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import { projectAccessPolicy, type ProjectAccessSubject } from './project-access.policy.js';
import { projectsRepository, type ProjectWithMeta } from './projects.repository.js';

function toDateOnlyString(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

function toDateOnlyValue(s: string | null | undefined): Date | null | undefined {
  if (s === undefined) return undefined;
  if (s === null) return null;
  return new Date(`${s}T00:00:00.000Z`);
}

function mapProjectSummary(p: ProjectWithMeta, callerMembershipId: string): ProjectSummaryDto {
  const myMembership = p.memberships.find((m) => m.membershipId === callerMembershipId);
  const leadCount = p.memberships.filter((m) => m.role === 'lead').length;

  return {
    id: p.id,
    workspaceId: p.workspaceId,
    name: p.name,
    slug: p.slug,
    description: p.description,
    visibility: p.visibility,
    status: p.status,
    isArchived: p.archivedAt !== null,
    startDate: toDateOnlyString(p.startDate),
    targetDate: toDateOnlyString(p.targetDate),
    completedAt: p.completedAt ? p.completedAt.toISOString() : null,
    archivedAt: p.archivedAt ? p.archivedAt.toISOString() : null,
    owner: p.ownerMembership
      ? {
          membershipId: p.ownerMembership.id,
          userId: p.ownerMembership.user.id,
          displayName: p.ownerMembership.user.displayName,
          email: p.ownerMembership.user.email,
          status: p.ownerMembership.status,
        }
      : null,
    memberCount: p.memberships.length,
    leadCount,
    myProjectRole: (myMembership?.role as ProjectMemberRole | undefined) ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function toSubject(
  p: ProjectWithMeta | null,
  callerMembershipId: string,
): ProjectAccessSubject | null {
  if (!p) return null;
  const myMembership = p.memberships.find((m) => m.membershipId === callerMembershipId);
  return {
    visibility: p.visibility,
    archivedAt: p.archivedAt,
    ownerMembershipId: p.ownerMembershipId,
    myProjectRole: (myMembership?.role as ProjectMemberRole | undefined) ?? null,
  };
}

async function getProjectWorkspacePermissions(
  userId: string,
  workspaceId: string,
  projectId?: string,
) {
  const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
  const evaluation = evaluatePermissions(userId, assignments, {
    scopeType: projectId ? 'project' : 'workspace',
    scopeId: projectId ?? workspaceId,
    ...(projectId ? { parentScopes: { workspace: workspaceId } } : {}),
  });
  return {
    canUpdate: hasPermission(evaluation, 'project:update'),
    canDelete: hasPermission(evaluation, 'project:delete'),
    canManageMembers: hasPermission(evaluation, 'project:manage_members'),
  };
}

async function ensureUniqueSlug(workspaceId: string, baseSlug: string): Promise<string> {
  const candidate = normalizeProjectSlug(baseSlug);
  const existing = await projectsRepository.findBySlug(workspaceId, candidate);
  if (!existing) return candidate;

  for (let i = 2; i <= 25; i++) {
    const suffixed = `${candidate.slice(0, 58)}-${i}`;
    const clash = await projectsRepository.findBySlug(workspaceId, suffixed);
    if (!clash) return suffixed;
  }
  return `${candidate.slice(0, 52)}-${Date.now().toString(36)}`;
}

async function assertActiveWorkspaceMember(workspaceId: string, membershipId: string) {
  const wm = await projectsRepository.findWorkspaceMembership(workspaceId, membershipId);
  if (!wm) {
    throw new NotFoundError('Workspace member not found');
  }
  if (wm.status !== 'active' || !wm.user.isActive) {
    throw new BadRequestError('Only active workspace members can be assigned to a project');
  }
  return wm;
}

export const projectsService = {
  async listProjects(
    context: WorkspaceContext,
    query: ListProjectsQuery,
  ): Promise<{ items: ProjectSummaryDto[]; meta: PaginationMeta }> {
    const { total, items } = await projectsRepository.list(
      context.workspaceId,
      context.membershipId,
      query,
    );
    return {
      items: items.map((p) => mapProjectSummary(p, context.membershipId)),
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async getProject(context: WorkspaceContext, projectId: string): Promise<ProjectDetailDto> {
    const project = await projectsRepository.findById(context.workspaceId, projectId);
    projectAccessPolicy.assertCanView(toSubject(project, context.membershipId));
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    const respSummary = await projectsRepository.getProjectResponsibilitySummary(
      context.workspaceId,
      project.id,
    );

    return {
      ...mapProjectSummary(project, context.membershipId),
      createdByUserId: project.createdByUserId,
      responsibilityCount: respSummary.responsibilityCount,
      inChargeSummary: respSummary.inChargeSummary,
    };
  },

  async createProject(
    context: WorkspaceContext,
    input: CreateProjectInput,
    requestId?: string | null,
  ): Promise<ProjectDetailDto> {
    const targetOwnerMembershipId = input.ownerMembershipId ?? context.membershipId;
    await assertActiveWorkspaceMember(context.workspaceId, targetOwnerMembershipId);

    const slug = input.slug ? input.slug : await ensureUniqueSlug(context.workspaceId, input.name);

    if (input.slug) {
      const existing = await projectsRepository.findBySlug(context.workspaceId, input.slug);
      if (existing) {
        throw new ConflictError(`A project with slug '${input.slug}' already exists`);
      }
    }

    const now = new Date();
    const completedAt = input.status === 'completed' ? now : null;

    let createdId: string;
    try {
      createdId = await prisma.$transaction(async (tx) => {
        const created = await tx.project.create({
          data: {
            workspaceId: context.workspaceId,
            name: input.name,
            slug,
            description: input.description ?? null,
            visibility: input.visibility,
            status: input.status,
            startDate: toDateOnlyValue(input.startDate) ?? null,
            targetDate: toDateOnlyValue(input.targetDate) ?? null,
            completedAt,
            ownerMembershipId: targetOwnerMembershipId,
            createdByUserId: context.userId,
          },
        });

        await tx.projectMembership.create({
          data: {
            workspaceId: context.workspaceId,
            projectId: created.id,
            membershipId: context.membershipId,
            role: 'lead',
            status: 'active',
            addedByUserId: context.userId,
          },
        });

        if (targetOwnerMembershipId !== context.membershipId) {
          await tx.projectMembership.create({
            data: {
              workspaceId: context.workspaceId,
              projectId: created.id,
              membershipId: targetOwnerMembershipId,
              role: 'lead',
              status: 'active',
              addedByUserId: context.userId,
            },
          });
        }

        return created.id;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('A project with this slug already exists in the workspace');
      }
      throw err;
    }

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'project.created',
      targetType: 'project',
      targetId: createdId,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: {
        name: input.name,
        slug,
        visibility: input.visibility,
        status: input.status,
        ownerMembershipId: targetOwnerMembershipId,
      },
      requestId: requestId ?? null,
    });

    return this.getProject(context, createdId);
  },

  async updateProject(
    context: WorkspaceContext,
    projectId: string,
    input: UpdateProjectInput,
    requestId?: string | null,
  ): Promise<ProjectDetailDto> {
    const existing = await projectsRepository.findById(context.workspaceId, projectId);
    const perms = await getProjectWorkspacePermissions(
      context.userId,
      context.workspaceId,
      projectId,
    );
    projectAccessPolicy.assertCanUpdateMetadata(
      toSubject(existing, context.membershipId),
      perms.canUpdate,
    );
    if (!existing) {
      throw new NotFoundError('Project not found');
    }

    const effectiveStart =
      input.startDate !== undefined ? input.startDate : toDateOnlyString(existing.startDate);
    const effectiveTarget =
      input.targetDate !== undefined ? input.targetDate : toDateOnlyString(existing.targetDate);
    if (effectiveStart && effectiveTarget && effectiveTarget < effectiveStart) {
      throw new BadRequestError('Target completion date must be on or after start date');
    }

    if (input.slug && input.slug !== existing.slug) {
      const clash = await projectsRepository.findBySlug(context.workspaceId, input.slug);
      if (clash && clash.id !== existing.id) {
        throw new ConflictError(`A project with slug '${input.slug}' already exists`);
      }
    }

    let nextCompletedAt: Date | null | undefined = undefined;
    if (input.status !== undefined) {
      if (input.status === 'completed' && existing.status !== 'completed') {
        nextCompletedAt = new Date();
      } else if (input.status !== 'completed' && existing.status === 'completed') {
        nextCompletedAt = null;
      }
    }

    try {
      await prisma.project.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.startDate !== undefined
            ? { startDate: toDateOnlyValue(input.startDate) ?? null }
            : {}),
          ...(input.targetDate !== undefined
            ? { targetDate: toDateOnlyValue(input.targetDate) ?? null }
            : {}),
          ...(nextCompletedAt !== undefined ? { completedAt: nextCompletedAt } : {}),
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('A project with this slug already exists in the workspace');
      }
      throw err;
    }

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'project.updated',
      targetType: 'project',
      targetId: existing.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: { updatedFields: Object.keys(input) },
      requestId: requestId ?? null,
    });

    return this.getProject(context, existing.id);
  },

  async transferOwnership(
    context: WorkspaceContext,
    projectId: string,
    input: TransferProjectOwnershipInput,
    requestId?: string | null,
  ): Promise<ProjectDetailDto> {
    const existing = await projectsRepository.findById(context.workspaceId, projectId);
    const perms = await getProjectWorkspacePermissions(
      context.userId,
      context.workspaceId,
      projectId,
    );
    projectAccessPolicy.assertCanTransferOwnership(
      toSubject(existing, context.membershipId),
      context.membershipId,
      perms.canUpdate,
    );
    if (!existing) {
      throw new NotFoundError('Project not found');
    }

    await assertActiveWorkspaceMember(context.workspaceId, input.ownerMembershipId);

    await prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<Array<{ id: string; archived_at: Date | null }>>`
        SELECT id, archived_at
        FROM projects
        WHERE id = ${existing.id}::uuid AND workspace_id = ${context.workspaceId}::uuid
        FOR UPDATE
      `;
      const locked = lockedRows[0];
      if (!locked) {
        throw new NotFoundError('Project not found');
      }
      if (locked.archived_at !== null) {
        throw new ConflictError('Archived projects are read-only; cannot transfer ownership');
      }

      const activeTargetMembership = await tx.projectMembership.findFirst({
        where: {
          workspaceId: context.workspaceId,
          projectId: existing.id,
          membershipId: input.ownerMembershipId,
          status: 'active',
        },
      });

      if (!activeTargetMembership) {
        await tx.projectMembership.create({
          data: {
            workspaceId: context.workspaceId,
            projectId: existing.id,
            membershipId: input.ownerMembershipId,
            role: 'lead',
            status: 'active',
            addedByUserId: context.userId,
          },
        });
      } else if (activeTargetMembership.role !== 'lead') {
        await tx.projectMembership.update({
          where: { id: activeTargetMembership.id },
          data: { role: 'lead' },
        });
      }

      await tx.project.update({
        where: { id: existing.id },
        data: { ownerMembershipId: input.ownerMembershipId },
      });
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'project.ownership_transferred',
      targetType: 'project',
      targetId: existing.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: {
        previousOwnerMembershipId: existing.ownerMembershipId,
        newOwnerMembershipId: input.ownerMembershipId,
      },
      requestId: requestId ?? null,
    });

    return this.getProject(context, existing.id);
  },

  async archiveProject(
    context: WorkspaceContext,
    projectId: string,
    requestId?: string | null,
  ): Promise<ProjectDetailDto> {
    const existing = await projectsRepository.findById(context.workspaceId, projectId);
    const perms = await getProjectWorkspacePermissions(
      context.userId,
      context.workspaceId,
      projectId,
    );
    projectAccessPolicy.assertCanArchiveOrRestore(
      toSubject(existing, context.membershipId),
      perms.canDelete,
    );
    if (!existing) {
      throw new NotFoundError('Project not found');
    }
    if (existing.archivedAt !== null) {
      throw new ConflictError('Project is already archived');
    }

    await prisma.project.update({
      where: { id: existing.id },
      data: { archivedAt: new Date() },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'project.archived',
      targetType: 'project',
      targetId: existing.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: { status: existing.status },
      requestId: requestId ?? null,
    });

    return this.getProject(context, existing.id);
  },

  async restoreProject(
    context: WorkspaceContext,
    projectId: string,
    requestId?: string | null,
  ): Promise<ProjectDetailDto> {
    const existing = await projectsRepository.findById(context.workspaceId, projectId);
    const perms = await getProjectWorkspacePermissions(
      context.userId,
      context.workspaceId,
      projectId,
    );
    projectAccessPolicy.assertCanArchiveOrRestore(
      toSubject(existing, context.membershipId),
      perms.canDelete,
    );
    if (!existing) {
      throw new NotFoundError('Project not found');
    }
    if (existing.archivedAt === null) {
      throw new ConflictError('Project is not archived');
    }

    await prisma.project.update({
      where: { id: existing.id },
      data: { archivedAt: null },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'project.restored',
      targetType: 'project',
      targetId: existing.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: { restoredStatus: existing.status },
      requestId: requestId ?? null,
    });

    return this.getProject(context, existing.id);
  },

  async listMembers(
    context: WorkspaceContext,
    projectId: string,
    query: ListProjectMembersQuery,
  ): Promise<{ items: ProjectMembershipDto[]; meta: PaginationMeta }> {
    const existing = await projectsRepository.findById(context.workspaceId, projectId);
    projectAccessPolicy.assertCanView(toSubject(existing, context.membershipId));

    const { total, items } = await projectsRepository.listMembers(
      context.workspaceId,
      projectId,
      query,
    );

    return {
      items: items.map((m) => ({
        id: m.id,
        workspaceId: m.workspaceId,
        projectId: m.projectId,
        membershipId: m.membershipId,
        userId: m.workspaceMembership.user.id,
        displayName: m.workspaceMembership.user.displayName,
        email: m.workspaceMembership.user.email,
        jobTitle: m.workspaceMembership.jobTitle,
        department: m.workspaceMembership.department,
        workspaceMembershipStatus: m.workspaceMembership.status,
        role: m.role,
        status: m.status,
        addedByUserId: m.addedByUserId,
        removedByUserId: m.removedByUserId,
        joinedAt: m.joinedAt.toISOString(),
        removedAt: m.removedAt ? m.removedAt.toISOString() : null,
        createdAt: m.createdAt.toISOString(),
        updatedAt: m.updatedAt.toISOString(),
      })),
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async addMember(
    context: WorkspaceContext,
    projectId: string,
    input: AddProjectMemberInput,
    requestId?: string | null,
  ): Promise<ProjectMembershipDto> {
    const existing = await projectsRepository.findById(context.workspaceId, projectId);
    const perms = await getProjectWorkspacePermissions(
      context.userId,
      context.workspaceId,
      projectId,
    );
    projectAccessPolicy.assertCanManageMembers(
      toSubject(existing, context.membershipId),
      perms.canManageMembers,
    );
    if (!existing) {
      throw new NotFoundError('Project not found');
    }

    const wm = await assertActiveWorkspaceMember(context.workspaceId, input.membershipId);

    let created;
    try {
      created = await prisma.projectMembership.create({
        data: {
          workspaceId: context.workspaceId,
          projectId: existing.id,
          membershipId: input.membershipId,
          role: input.role,
          status: 'active',
          addedByUserId: context.userId,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('Member is already an active member of this project');
      }
      throw err;
    }

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'project.member_added',
      targetType: 'project_membership',
      targetId: created.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: {
        projectId: existing.id,
        membershipId: input.membershipId,
        role: input.role,
      },
      requestId: requestId ?? null,
    });

    return {
      id: created.id,
      workspaceId: created.workspaceId,
      projectId: created.projectId,
      membershipId: created.membershipId,
      userId: wm.user.id,
      displayName: wm.user.displayName,
      email: wm.user.email,
      jobTitle: wm.jobTitle,
      department: wm.department,
      workspaceMembershipStatus: wm.status,
      role: created.role,
      status: created.status,
      addedByUserId: created.addedByUserId,
      removedByUserId: created.removedByUserId,
      joinedAt: created.joinedAt.toISOString(),
      removedAt: null,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  },

  async updateMemberRole(
    context: WorkspaceContext,
    projectId: string,
    membershipId: string,
    input: UpdateProjectMemberRoleInput,
    requestId?: string | null,
  ): Promise<ProjectMembershipDto> {
    const existing = await projectsRepository.findById(context.workspaceId, projectId);
    const perms = await getProjectWorkspacePermissions(
      context.userId,
      context.workspaceId,
      projectId,
    );
    projectAccessPolicy.assertCanManageMembers(
      toSubject(existing, context.membershipId),
      perms.canManageMembers,
    );
    if (!existing) {
      throw new NotFoundError('Project not found');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; owner_membership_id: string | null; archived_at: Date | null }>
      >`
        SELECT id, owner_membership_id, archived_at
        FROM projects
        WHERE id = ${existing.id}::uuid AND workspace_id = ${context.workspaceId}::uuid
        FOR UPDATE
      `;
      const locked = lockedRows[0];
      if (!locked) {
        throw new NotFoundError('Project not found');
      }
      if (locked.archived_at !== null) {
        throw new ConflictError('Archived projects are read-only; cannot update member roles');
      }

      const targetMember = await tx.projectMembership.findFirst({
        where: {
          workspaceId: context.workspaceId,
          projectId: existing.id,
          membershipId,
          status: 'active',
        },
        include: {
          workspaceMembership: {
            include: {
              user: { select: { id: true, displayName: true, email: true } },
            },
          },
        },
      });
      if (!targetMember) {
        throw new NotFoundError('Active project member not found');
      }

      if (targetMember.role === 'lead' && input.role !== 'lead') {
        if (locked.owner_membership_id === membershipId) {
          throw new ConflictError(
            'Project owner must remain an active lead; transfer ownership first',
          );
        }
        const activeLeadCount = await tx.projectMembership.count({
          where: {
            workspaceId: context.workspaceId,
            projectId: existing.id,
            role: 'lead',
            status: 'active',
          },
        });
        if (activeLeadCount <= 1) {
          throw new ConflictError('Cannot demote the last active lead of this project');
        }
      }

      return tx.projectMembership.update({
        where: { id: targetMember.id },
        data: { role: input.role },
        include: {
          workspaceMembership: {
            include: {
              user: { select: { id: true, displayName: true, email: true } },
            },
          },
        },
      });
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'project.member_role_updated',
      targetType: 'project_membership',
      targetId: updated.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: {
        projectId: existing.id,
        membershipId,
        role: input.role,
      },
      requestId: requestId ?? null,
    });

    return {
      id: updated.id,
      workspaceId: updated.workspaceId,
      projectId: updated.projectId,
      membershipId: updated.membershipId,
      userId: updated.workspaceMembership.user.id,
      displayName: updated.workspaceMembership.user.displayName,
      email: updated.workspaceMembership.user.email,
      jobTitle: updated.workspaceMembership.jobTitle,
      department: updated.workspaceMembership.department,
      workspaceMembershipStatus: updated.workspaceMembership.status,
      role: updated.role,
      status: updated.status,
      addedByUserId: updated.addedByUserId,
      removedByUserId: updated.removedByUserId,
      joinedAt: updated.joinedAt.toISOString(),
      removedAt: updated.removedAt ? updated.removedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  },

  async removeMember(
    context: WorkspaceContext,
    projectId: string,
    membershipId: string,
    requestId?: string | null,
  ): Promise<void> {
    const existing = await projectsRepository.findById(context.workspaceId, projectId);
    const perms = await getProjectWorkspacePermissions(
      context.userId,
      context.workspaceId,
      projectId,
    );
    projectAccessPolicy.assertCanManageMembers(
      toSubject(existing, context.membershipId),
      perms.canManageMembers,
    );
    if (!existing) {
      throw new NotFoundError('Project not found');
    }

    await removeProjectMemberTx(context, existing.id, membershipId, 'removed', requestId);
  },

  async leaveProject(
    context: WorkspaceContext,
    projectId: string,
    requestId?: string | null,
  ): Promise<void> {
    const existing = await projectsRepository.findById(context.workspaceId, projectId);
    projectAccessPolicy.assertCanLeave(toSubject(existing, context.membershipId));
    if (!existing) {
      throw new NotFoundError('Project not found');
    }

    await removeProjectMemberTx(context, existing.id, context.membershipId, 'left', requestId);
  },

  async listMemberProjects(
    context: WorkspaceContext,
    targetMembershipId: string,
  ): Promise<ProjectSummaryDto[]> {
    const targetMember = await projectsRepository.findWorkspaceMembership(
      context.workspaceId,
      targetMembershipId,
    );
    if (!targetMember) {
      throw new NotFoundError('Workspace member not found');
    }

    const projects = await projectsRepository.listMemberProjects(
      context.workspaceId,
      targetMembershipId,
      context.membershipId,
    );
    return projects.map((p) => mapProjectSummary(p, context.membershipId));
  },
};

async function removeProjectMemberTx(
  context: WorkspaceContext,
  projectId: string,
  targetMembershipId: string,
  mode: 'removed' | 'left',
  requestId?: string | null,
): Promise<void> {
  const removedMembershipId = await prisma.$transaction(async (tx) => {
    const lockedRows = await tx.$queryRaw<
      Array<{ id: string; owner_membership_id: string | null; archived_at: Date | null }>
    >`
      SELECT id, owner_membership_id, archived_at
      FROM projects
      WHERE id = ${projectId}::uuid AND workspace_id = ${context.workspaceId}::uuid
      FOR UPDATE
    `;
    const locked = lockedRows[0];
    if (!locked) {
      throw new NotFoundError('Project not found');
    }
    if (locked.archived_at !== null) {
      throw new ConflictError('Archived projects are read-only; cannot remove members');
    }

    const targetMember = await tx.projectMembership.findFirst({
      where: {
        workspaceId: context.workspaceId,
        projectId,
        membershipId: targetMembershipId,
        status: 'active',
      },
    });
    if (!targetMember) {
      throw new NotFoundError('Active project member not found');
    }

    if (locked.owner_membership_id === targetMembershipId) {
      throw new ConflictError('Project owner cannot leave or be removed; transfer ownership first');
    }

    if (targetMember.role === 'lead') {
      const activeLeadCount = await tx.projectMembership.count({
        where: {
          workspaceId: context.workspaceId,
          projectId,
          role: 'lead',
          status: 'active',
        },
      });
      if (activeLeadCount <= 1) {
        throw new ConflictError(
          'The last active lead cannot leave or be removed until another lead is appointed',
        );
      }
    }

    const now = new Date();
    await tx.projectMembership.update({
      where: { id: targetMember.id },
      data: {
        status: 'removed',
        removedAt: now,
        removedByUserId: context.userId,
      },
    });

    // OD-7.6: End active/scheduled assignments on responsibilities scoped to this project
    await tx.responsibilityAssignment.updateMany({
      where: {
        workspaceId: context.workspaceId,
        membershipId: targetMembershipId,
        status: { in: ['active', 'scheduled'] },
        responsibility: {
          workspaceId: context.workspaceId,
          scopeType: 'project',
          scopeId: projectId,
        },
      },
      data: {
        status: 'ended',
        endedAt: now,
        endReason: 'project_member_removed',
        endedByUserId: context.userId,
      },
    });

    // Module 8: End active task assignments in this project when member is removed or leaves
    await tx.taskAssignment.updateMany({
      where: {
        workspaceId: context.workspaceId,
        membershipId: targetMembershipId,
        status: 'active',
        task: {
          workspaceId: context.workspaceId,
          projectId,
        },
      },
      data: {
        status: 'removed',
        removedAt: now,
        removedByUserId: context.userId,
      },
    });

    return targetMember.id;
  });

  await rbacRepository.createAuditLog({
    actorUserId: context.userId,
    action: mode === 'left' ? 'project.member_left' : 'project.member_removed',
    targetType: 'project_membership',
    targetId: removedMembershipId,
    scopeType: 'workspace',
    scopeId: context.workspaceId,
    outcome: 'mutated',
    metadata: {
      projectId,
      membershipId: targetMembershipId,
    },
    requestId: requestId ?? null,
  });
}
