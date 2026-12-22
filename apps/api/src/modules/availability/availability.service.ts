import {
  addDaysToIsoDate,
  evaluateAvailabilityForRange,
  getLocalDateInTimezone,
  zonedDateStartToUtc,
  type AvailabilityConflictsQuery,
  type AvailabilityRangeQuery,
  type CreateAvailabilityExceptionInput,
  type ReplaceWeeklyScheduleInput,
  type UpdateAvailabilityExceptionInput,
  type WorkspaceAvailabilityCalendarQuery,
} from '@bitone/shared';
import type {
  AvailabilityConflictItemDto,
  AvailabilityConflictsResponseDto,
  AvailabilityDayOfWeek,
  AvailabilityExceptionDto,
  AvailabilityScheduleSlotDto,
  MemberAvailabilityOverviewDto,
  WorkspaceAvailabilityCalendarDto,
  WorkspaceContext,
} from '@bitone/types';
import { BadRequestError } from '../../errors/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { evaluatePermissions, hasPermission } from '../rbac/permission-evaluator.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import { availabilityAccessPolicy } from './availability-access.policy.js';
import { availabilityRepository } from './availability.repository.js';

function toDateOnlyString(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

function toDateOnlyValue(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

function mapScheduleSlot(row: {
  id: string;
  workspaceId: string;
  membershipId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  createdAt: Date;
  updatedAt: Date;
}): AvailabilityScheduleSlotDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    membershipId: row.membershipId,
    dayOfWeek: row.dayOfWeek as AvailabilityDayOfWeek,
    startTime: row.startTime,
    endTime: row.endTime,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapException(
  row: {
    id: string;
    workspaceId: string;
    membershipId: string;
    kind: string;
    isAllDay: boolean;
    allDayStartDate: Date | null;
    allDayEndDate: Date | null;
    startAt: Date | null;
    endAt: Date | null;
    reason: string | null;
    isReasonPrivate: boolean;
    createdAt: Date;
    updatedAt: Date;
  },
  callerMembershipId: string,
): AvailabilityExceptionDto {
  const redacted = availabilityAccessPolicy.shouldRedactReason(
    row.membershipId,
    callerMembershipId,
    row.isReasonPrivate,
  );
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    membershipId: row.membershipId,
    kind: row.kind,
    isAllDay: row.isAllDay,
    allDayStartDate: toDateOnlyString(row.allDayStartDate),
    allDayEndDate: toDateOnlyString(row.allDayEndDate),
    startAt: row.startAt ? row.startAt.toISOString() : null,
    endAt: row.endAt ? row.endAt.toISOString() : null,
    reason: redacted ? null : row.reason,
    isReasonPrivate: row.isReasonPrivate,
    isReasonRedacted: redacted && Boolean(row.reason),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function getAvailabilityPermissions(userId: string, workspaceId: string) {
  const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
  const evalResult = evaluatePermissions(userId, assignments, {
    scopeType: 'workspace',
    scopeId: workspaceId,
  });
  return {
    canRead: hasPermission(evalResult, 'availability:read'),
    canManageOwn: hasPermission(evalResult, 'availability:manage_own'),
  };
}

export const availabilityService = {
  async getMemberAvailability(
    context: WorkspaceContext,
    targetMembershipId: string,
    query: AvailabilityRangeQuery,
  ): Promise<MemberAvailabilityOverviewDto> {
    const [member, perms, timezone] = await Promise.all([
      availabilityRepository.findActiveMember(context.workspaceId, targetMembershipId),
      getAvailabilityPermissions(context.userId, context.workspaceId),
      availabilityRepository.getWorkspaceTimezone(context.workspaceId),
    ]);

    availabilityAccessPolicy.assertCanViewMemberAvailability(
      Boolean(member),
      targetMembershipId,
      context.membershipId,
      perms.canRead,
    );

    const todayLocal = getLocalDateInTimezone(new Date(), timezone);
    const from = query.from ?? todayLocal;
    const to = query.to ?? addDaysToIsoDate(from, 13);

    const toExclusive = addDaysToIsoDate(to, 1);
    const fromDateVal = toDateOnlyValue(from);
    const toExclusiveVal = toDateOnlyValue(toExclusive);
    const fromUtc = zonedDateStartToUtc(from, timezone);
    const toUtc = zonedDateStartToUtc(toExclusive, timezone);

    const [slotsRaw, rangeExceptionsRaw, upcomingExceptionsRaw] = await Promise.all([
      availabilityRepository.listScheduleSlots(context.workspaceId, [targetMembershipId]),
      availabilityRepository.listExceptionsOverlappingRange(
        context.workspaceId,
        [targetMembershipId],
        fromDateVal,
        toExclusiveVal,
        fromUtc,
        toUtc,
      ),
      availabilityRepository.listUpcomingExceptions(
        context.workspaceId,
        targetMembershipId,
        toDateOnlyValue(todayLocal),
        zonedDateStartToUtc(todayLocal, timezone),
      ),
    ]);

    const scheduleSlots = slotsRaw.map(mapScheduleSlot);
    const rangeExceptions = rangeExceptionsRaw.map((e) => mapException(e, context.membershipId));
    const upcomingExceptions = upcomingExceptionsRaw.map((e) =>
      mapException(e, context.membershipId),
    );

    const days = evaluateAvailabilityForRange({
      from,
      to,
      timezone,
      scheduleSlots,
      exceptions: rangeExceptions,
    });

    return {
      membershipId: member!.id,
      userId: member!.userId,
      displayName: member!.user.displayName,
      email: member!.user.email,
      jobTitle: member!.jobTitle,
      department: member!.department,
      timezone,
      hasConfiguredSchedule: scheduleSlots.length > 0,
      scheduleSlots,
      upcomingExceptions,
      days,
    };
  },

  async replaceMyWeeklySchedule(
    context: WorkspaceContext,
    input: ReplaceWeeklyScheduleInput,
    requestId?: string | null,
  ): Promise<AvailabilityScheduleSlotDto[]> {
    const perms = await getAvailabilityPermissions(context.userId, context.workspaceId);
    availabilityAccessPolicy.assertCanManageOwnAvailability(perms.canManageOwn);

    // Replace only weekly schedule slots; historical AvailabilityException records remain untouched
    const updated = await prisma.$transaction(async (tx) => {
      await tx.availabilityScheduleSlot.deleteMany({
        where: { workspaceId: context.workspaceId, membershipId: context.membershipId },
      });

      if (input.slots.length > 0) {
        await tx.availabilityScheduleSlot.createMany({
          data: input.slots.map((s) => ({
            workspaceId: context.workspaceId,
            membershipId: context.membershipId,
            dayOfWeek: s.dayOfWeek,
            startTime: s.startTime,
            endTime: s.endTime,
          })),
        });
      }

      return tx.availabilityScheduleSlot.findMany({
        where: { workspaceId: context.workspaceId, membershipId: context.membershipId },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'availability.schedule_updated',
      targetType: 'workspace_membership',
      targetId: context.membershipId,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: { slotCount: updated.length },
      requestId: requestId ?? null,
    });

    return updated.map(mapScheduleSlot);
  },

  async createMyException(
    context: WorkspaceContext,
    input: CreateAvailabilityExceptionInput,
    requestId?: string | null,
  ): Promise<AvailabilityExceptionDto> {
    const perms = await getAvailabilityPermissions(context.userId, context.workspaceId);
    availabilityAccessPolicy.assertCanManageOwnAvailability(perms.canManageOwn);

    const created = await prisma.availabilityException.create({
      data: {
        workspaceId: context.workspaceId,
        membershipId: context.membershipId,
        kind: input.kind,
        isAllDay: input.isAllDay,
        allDayStartDate: input.isAllDay ? toDateOnlyValue(input.allDayStartDate!) : null,
        allDayEndDate: input.isAllDay ? toDateOnlyValue(input.allDayEndDate!) : null,
        startAt: input.isAllDay ? null : new Date(input.startAt!),
        endAt: input.isAllDay ? null : new Date(input.endAt!),
        reason: input.reason ?? null,
        isReasonPrivate: input.isReasonPrivate,
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'availability.exception_created',
      targetType: 'availability_exception',
      targetId: created.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: { kind: input.kind, isAllDay: input.isAllDay },
      requestId: requestId ?? null,
    });

    return mapException(created, context.membershipId);
  },

  async updateMyException(
    context: WorkspaceContext,
    exceptionId: string,
    input: UpdateAvailabilityExceptionInput,
    requestId?: string | null,
  ): Promise<AvailabilityExceptionDto> {
    const [existing, perms] = await Promise.all([
      availabilityRepository.findExceptionById(context.workspaceId, exceptionId),
      getAvailabilityPermissions(context.userId, context.workspaceId),
    ]);
    availabilityAccessPolicy.assertCanModifyException(
      existing,
      context.membershipId,
      perms.canManageOwn,
    );

    const nextIsAllDay = input.isAllDay ?? existing!.isAllDay;
    let nextAllDayStart: Date | null;
    let nextAllDayEnd: Date | null;
    let nextStartAt: Date | null;
    let nextEndAt: Date | null;

    if (nextIsAllDay) {
      const sStr =
        input.allDayStartDate !== undefined
          ? input.allDayStartDate
          : toDateOnlyString(existing!.allDayStartDate);
      const eStr =
        input.allDayEndDate !== undefined
          ? input.allDayEndDate
          : toDateOnlyString(existing!.allDayEndDate);
      if (!sStr || !eStr || eStr <= sStr) {
        throw new BadRequestError('Valid allDayStartDate and exclusive allDayEndDate are required');
      }
      nextAllDayStart = toDateOnlyValue(sStr);
      nextAllDayEnd = toDateOnlyValue(eStr);
      nextStartAt = null;
      nextEndAt = null;
    } else {
      const sVal =
        input.startAt !== undefined
          ? input.startAt
            ? new Date(input.startAt)
            : null
          : existing!.startAt;
      const eVal =
        input.endAt !== undefined ? (input.endAt ? new Date(input.endAt) : null) : existing!.endAt;
      if (!sVal || !eVal || eVal.getTime() <= sVal.getTime()) {
        throw new BadRequestError('Valid startAt and endAt are required');
      }
      nextStartAt = sVal;
      nextEndAt = eVal;
      nextAllDayStart = null;
      nextAllDayEnd = null;
    }

    const updated = await prisma.availabilityException.update({
      where: { id: existing!.id },
      data: {
        ...(input.kind !== undefined ? { kind: input.kind } : {}),
        isAllDay: nextIsAllDay,
        allDayStartDate: nextAllDayStart,
        allDayEndDate: nextAllDayEnd,
        startAt: nextStartAt,
        endAt: nextEndAt,
        ...(input.reason !== undefined ? { reason: input.reason } : {}),
        ...(input.isReasonPrivate !== undefined ? { isReasonPrivate: input.isReasonPrivate } : {}),
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'availability.exception_updated',
      targetType: 'availability_exception',
      targetId: updated.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      requestId: requestId ?? null,
    });

    return mapException(updated, context.membershipId);
  },

  async deleteMyException(
    context: WorkspaceContext,
    exceptionId: string,
    requestId?: string | null,
  ): Promise<void> {
    const [existing, perms] = await Promise.all([
      availabilityRepository.findExceptionById(context.workspaceId, exceptionId),
      getAvailabilityPermissions(context.userId, context.workspaceId),
    ]);
    availabilityAccessPolicy.assertCanModifyException(
      existing,
      context.membershipId,
      perms.canManageOwn,
    );

    await prisma.availabilityException.delete({ where: { id: existing!.id } });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'availability.exception_deleted',
      targetType: 'availability_exception',
      targetId: existing!.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      requestId: requestId ?? null,
    });
  },

  async getWorkspaceAvailabilityCalendar(
    context: WorkspaceContext,
    query: WorkspaceAvailabilityCalendarQuery,
  ): Promise<WorkspaceAvailabilityCalendarDto> {
    const [timezone, members] = await Promise.all([
      availabilityRepository.getWorkspaceTimezone(context.workspaceId),
      availabilityRepository.listActiveMembersForCalendar(context.workspaceId, {
        membershipId: query.membershipId,
        groupId: query.groupId,
        department: query.department,
      }),
    ]);

    const membershipIds = members.map((m) => m.id);
    const toExclusive = addDaysToIsoDate(query.to, 1);
    const fromDateVal = toDateOnlyValue(query.from);
    const toExclusiveVal = toDateOnlyValue(toExclusive);
    const fromUtc = zonedDateStartToUtc(query.from, timezone);
    const toUtc = zonedDateStartToUtc(toExclusive, timezone);

    const [allSlotsRaw, allExceptionsRaw] = await Promise.all([
      availabilityRepository.listScheduleSlots(context.workspaceId, membershipIds),
      availabilityRepository.listExceptionsOverlappingRange(
        context.workspaceId,
        membershipIds,
        fromDateVal,
        toExclusiveVal,
        fromUtc,
        toUtc,
      ),
    ]);

    const memberOverviews: MemberAvailabilityOverviewDto[] = [];
    for (const m of members) {
      const mSlots = allSlotsRaw.filter((s) => s.membershipId === m.id).map(mapScheduleSlot);
      const mExceptions = allExceptionsRaw
        .filter((e) => e.membershipId === m.id)
        .map((e) => mapException(e, context.membershipId));

      const days = evaluateAvailabilityForRange({
        from: query.from,
        to: query.to,
        timezone,
        scheduleSlots: mSlots,
        exceptions: mExceptions,
      });

      if (query.status && !days.some((d) => d.status === query.status)) {
        continue;
      }

      memberOverviews.push({
        membershipId: m.id,
        userId: m.userId,
        displayName: m.user.displayName,
        email: m.user.email,
        jobTitle: m.jobTitle,
        department: m.department,
        timezone,
        hasConfiguredSchedule: mSlots.length > 0,
        scheduleSlots: mSlots,
        upcomingExceptions: mExceptions,
        days,
      });
    }

    return {
      timezone,
      from: query.from,
      to: query.to,
      members: memberOverviews,
    };
  },

  async checkConflicts(
    context: WorkspaceContext,
    query: AvailabilityConflictsQuery,
  ): Promise<AvailabilityConflictsResponseDto> {
    const timezone = await availabilityRepository.getWorkspaceTimezone(context.workspaceId);
    const members = await availabilityRepository.listActiveMembersForCalendar(context.workspaceId, {});
    const targetMembers = members.filter((m) => query.membershipIds.includes(m.id));
    const targetIds = targetMembers.map((m) => m.id);

    const toExclusive = addDaysToIsoDate(query.to, 1);
    const [allSlotsRaw, allExceptionsRaw] = await Promise.all([
      availabilityRepository.listScheduleSlots(context.workspaceId, targetIds),
      availabilityRepository.listExceptionsOverlappingRange(
        context.workspaceId,
        targetIds,
        toDateOnlyValue(query.from),
        toDateOnlyValue(toExclusive),
        zonedDateStartToUtc(query.from, timezone),
        zonedDateStartToUtc(toExclusive, timezone),
      ),
    ]);

    const conflicts: AvailabilityConflictItemDto[] = [];
    for (const m of targetMembers) {
      const mSlots = allSlotsRaw.filter((s) => s.membershipId === m.id).map(mapScheduleSlot);
      const mExceptions = allExceptionsRaw
        .filter((e) => e.membershipId === m.id)
        .map((e) => mapException(e, context.membershipId));

      const days = evaluateAvailabilityForRange({
        from: query.from,
        to: query.to,
        timezone,
        scheduleSlots: mSlots,
        exceptions: mExceptions,
      });

      for (const d of days) {
        if (d.status === 'unavailable' || d.status === 'limited') {
          const exReason = d.exceptions.find((e) => e.reason)?.reason ?? null;
          conflicts.push({
            membershipId: m.id,
            displayName: m.user.displayName,
            date: d.date,
            status: d.status,
            reason: exReason,
          });
        }
      }
    }

    return {
      timezone,
      hasConflicts: conflicts.length > 0,
      conflicts,
    };
  },
};
