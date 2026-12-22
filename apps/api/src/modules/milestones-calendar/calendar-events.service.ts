import type { CreateCalendarEventInput, UpdateCalendarEventInput } from '@bitone/shared';
import type { CalendarEventDto, ProjectMemberRole, WorkspaceContext } from '@bitone/types';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { evaluatePermissions, hasPermission } from '../rbac/permission-evaluator.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import { calendarAccessPolicy, type CalendarEventAccessSubject } from './calendar-access.policy.js';
import { calendarEventsRepository, type CalendarEventWithMeta } from './calendar-events.repository.js';
import { milestonesRepository } from './milestones.repository.js';

function toDateOnlyString(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

function toDateOnlyValue(s: string | null | undefined): Date | null | undefined {
  if (s === undefined) return undefined;
  if (s === null) return null;
  return new Date(`${s}T00:00:00.000Z`);
}

function toEventSubject(e: CalendarEventWithMeta | null): CalendarEventAccessSubject | null {
  if (!e) return null;
  const myRole = (e.project?.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;
  return {
    scopeType: e.scopeType,
    visibility: e.visibility,
    ownerMembershipId: e.ownerMembershipId,
    projectVisibility: e.project?.visibility ?? null,
    projectArchivedAt: e.project?.archivedAt ?? null,
    myProjectRole: myRole,
  };
}

function mapCalendarEventDto(
  e: CalendarEventWithMeta,
  callerMembershipId: string,
  canUpdatePerm: boolean,
  canDeletePerm: boolean,
): CalendarEventDto {
  const subject = toEventSubject(e);
  const myRole = (e.project?.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;

  return {
    id: e.id,
    workspaceId: e.workspaceId,
    scopeType: e.scopeType,
    projectId: e.projectId,
    project: e.project
      ? {
          id: e.project.id,
          name: e.project.name,
          slug: e.project.slug,
          visibility: e.project.visibility,
          isArchived: e.project.archivedAt !== null,
          myProjectRole: myRole,
        }
      : null,
    title: e.title,
    description: e.description,
    isAllDay: e.isAllDay,
    startAt: e.startAt ? e.startAt.toISOString() : null,
    endAt: e.endAt ? e.endAt.toISOString() : null,
    allDayStartDate: toDateOnlyString(e.allDayStartDate),
    allDayEndDate: toDateOnlyString(e.allDayEndDate),
    visibility: e.visibility,
    ownerMembershipId: e.ownerMembershipId,
    owner: e.ownerMembership
      ? {
          membershipId: e.ownerMembership.id,
          userId: e.ownerMembership.user.id,
          displayName: e.ownerMembership.user.displayName,
          email: e.ownerMembership.user.email,
          workspaceMembershipStatus: e.ownerMembership.status,
        }
      : null,
    createdByUserId: e.createdByUserId,
    canEdit: calendarAccessPolicy.canEditEvent(subject, callerMembershipId, canUpdatePerm),
    canDelete: calendarAccessPolicy.canDeleteEvent(subject, callerMembershipId, canDeletePerm),
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

async function getCalendarPermissions(userId: string, workspaceId: string, projectId: string | null) {
  const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
  const evalResult = evaluatePermissions(
    userId,
    assignments,
    projectId
      ? { scopeType: 'project', scopeId: projectId, parentScopes: { workspace: workspaceId } }
      : { scopeType: 'workspace', scopeId: workspaceId },
  );
  return {
    canRead: hasPermission(evalResult, 'calendar:read'),
    canCreate: hasPermission(evalResult, 'calendar:create'),
    canUpdate: hasPermission(evalResult, 'calendar:update'),
    canDelete: hasPermission(evalResult, 'calendar:delete'),
  };
}

export const calendarEventsService = {
  async getEvent(context: WorkspaceContext, eventId: string): Promise<CalendarEventDto> {
    const event = await calendarEventsRepository.findById(
      context.workspaceId,
      eventId,
      context.membershipId,
    );
    const perms = await getCalendarPermissions(
      context.userId,
      context.workspaceId,
      event?.projectId ?? null,
    );
    calendarAccessPolicy.assertCanViewEvent(
      toEventSubject(event),
      context.membershipId,
      perms.canRead,
    );
    if (!event) {
      throw new NotFoundError('Calendar event not found');
    }
    return mapCalendarEventDto(event, context.membershipId, perms.canUpdate, perms.canDelete);
  },

  async createEvent(
    context: WorkspaceContext,
    input: CreateCalendarEventInput,
    requestId?: string | null,
  ): Promise<CalendarEventDto> {
    let projectRole: ProjectMemberRole | null = null;
    if (input.scopeType === 'project' && input.projectId) {
      const project = await milestonesRepository.findProjectAccess(
        context.workspaceId,
        input.projectId,
        context.membershipId,
      );
      projectRole = (project?.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;
      if (!project || (project.visibility === 'private' && projectRole === null)) {
        throw new NotFoundError('Project not found');
      }
      if (project.archivedAt !== null) {
        throw new ConflictError('Archived projects are read-only; cannot create calendar events');
      }
      if (projectRole === 'viewer') {
        throw new ForbiddenError('Project viewers have read-only access and cannot create events');
      }
    }

    const perms = await getCalendarPermissions(
      context.userId,
      context.workspaceId,
      input.projectId ?? null,
    );
    if (projectRole !== 'lead' && !perms.canCreate) {
      throw new ForbiddenError('Missing calendar:create permission');
    }

    const created = await prisma.calendarEvent.create({
      data: {
        workspaceId: context.workspaceId,
        scopeType: input.scopeType,
        projectId: input.scopeType === 'project' ? (input.projectId ?? null) : null,
        title: input.title,
        description: input.description ?? null,
        visibility: input.visibility,
        isAllDay: input.isAllDay,
        startAt: input.isAllDay ? null : new Date(input.startAt!),
        endAt: input.isAllDay ? null : new Date(input.endAt!),
        allDayStartDate: input.isAllDay ? toDateOnlyValue(input.allDayStartDate)! : null,
        allDayEndDate: input.isAllDay ? toDateOnlyValue(input.allDayEndDate)! : null,
        ownerMembershipId: context.membershipId,
        createdByUserId: context.userId,
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'calendar_event.created',
      targetType: 'calendar_event',
      targetId: created.id,
      scopeType: input.scopeType === 'project' ? 'project' : 'workspace',
      scopeId: input.scopeType === 'project' ? (input.projectId ?? null) : context.workspaceId,
      outcome: 'mutated',
      metadata: { title: input.title, visibility: input.visibility, isAllDay: input.isAllDay },
      requestId: requestId ?? null,
    });

    return this.getEvent(context, created.id);
  },

  async updateEvent(
    context: WorkspaceContext,
    eventId: string,
    input: UpdateCalendarEventInput,
    requestId?: string | null,
  ): Promise<CalendarEventDto> {
    const existing = await calendarEventsRepository.findById(
      context.workspaceId,
      eventId,
      context.membershipId,
    );
    const perms = await getCalendarPermissions(
      context.userId,
      context.workspaceId,
      existing?.projectId ?? null,
    );
    calendarAccessPolicy.assertCanUpdateEvent(
      toEventSubject(existing),
      context.membershipId,
      perms.canUpdate,
    );
    if (!existing) {
      throw new NotFoundError('Calendar event not found');
    }

    const nextIsAllDay = input.isAllDay ?? existing.isAllDay;
    let nextStartAt: Date | null;
    let nextEndAt: Date | null;
    let nextAllDayStart: Date | null;
    let nextAllDayEnd: Date | null;

    if (nextIsAllDay) {
      const startStr =
        input.allDayStartDate !== undefined
          ? input.allDayStartDate
          : toDateOnlyString(existing.allDayStartDate);
      const endStr =
        input.allDayEndDate !== undefined
          ? input.allDayEndDate
          : toDateOnlyString(existing.allDayEndDate);
      if (!startStr || !endStr) {
        throw new BadRequestError('allDayStartDate and allDayEndDate are required for all-day events');
      }
      if (endStr <= startStr) {
        throw new BadRequestError('allDayEndDate (exclusive) must be after allDayStartDate');
      }
      nextAllDayStart = toDateOnlyValue(startStr)!;
      nextAllDayEnd = toDateOnlyValue(endStr)!;
      nextStartAt = null;
      nextEndAt = null;
    } else {
      const startVal =
        input.startAt !== undefined
          ? input.startAt
            ? new Date(input.startAt)
            : null
          : existing.startAt;
      const endVal =
        input.endAt !== undefined
          ? input.endAt
            ? new Date(input.endAt)
            : null
          : existing.endAt;
      if (!startVal || !endVal) {
        throw new BadRequestError('startAt and endAt are required for timed events');
      }
      if (endVal.getTime() <= startVal.getTime()) {
        throw new BadRequestError('endAt must be after startAt');
      }
      nextStartAt = startVal;
      nextEndAt = endVal;
      nextAllDayStart = null;
      nextAllDayEnd = null;
    }

    await prisma.calendarEvent.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        isAllDay: nextIsAllDay,
        startAt: nextStartAt,
        endAt: nextEndAt,
        allDayStartDate: nextAllDayStart,
        allDayEndDate: nextAllDayEnd,
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'calendar_event.updated',
      targetType: 'calendar_event',
      targetId: existing.id,
      scopeType: existing.scopeType === 'project' ? 'project' : 'workspace',
      scopeId: existing.projectId ?? context.workspaceId,
      outcome: 'mutated',
      metadata: { updatedFields: Object.keys(input) },
      requestId: requestId ?? null,
    });

    return this.getEvent(context, existing.id);
  },

  async deleteEvent(
    context: WorkspaceContext,
    eventId: string,
    requestId?: string | null,
  ): Promise<void> {
    const existing = await calendarEventsRepository.findById(
      context.workspaceId,
      eventId,
      context.membershipId,
    );
    const perms = await getCalendarPermissions(
      context.userId,
      context.workspaceId,
      existing?.projectId ?? null,
    );
    calendarAccessPolicy.assertCanDeleteEvent(
      toEventSubject(existing),
      context.membershipId,
      perms.canDelete,
    );
    if (!existing) {
      throw new NotFoundError('Calendar event not found');
    }

    await prisma.calendarEvent.delete({
      where: { id: existing.id },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'calendar_event.deleted',
      targetType: 'calendar_event',
      targetId: existing.id,
      scopeType: existing.scopeType === 'project' ? 'project' : 'workspace',
      scopeId: existing.projectId ?? context.workspaceId,
      outcome: 'mutated',
      requestId: requestId ?? null,
    });
  },
};
