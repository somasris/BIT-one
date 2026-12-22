import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

export const availabilityRepository = {
  async getWorkspaceTimezone(workspaceId: string): Promise<string> {
    const settings = await prisma.workspaceSettings.findUnique({
      where: { workspaceId },
      select: { timezone: true },
    });
    return settings?.timezone || 'UTC';
  },

  async findActiveMember(workspaceId: string, membershipId: string) {
    return prisma.workspaceMembership.findFirst({
      where: { id: membershipId, workspaceId, status: 'active' },
      include: {
        user: { select: { id: true, displayName: true, email: true } },
      },
    });
  },

  async listActiveMembersForCalendar(
    workspaceId: string,
    filters: { membershipId?: string; groupId?: string; department?: string },
  ) {
    const where: Prisma.WorkspaceMembershipWhereInput = {
      workspaceId,
      status: 'active',
      ...(filters.membershipId ? { id: filters.membershipId } : {}),
      ...(filters.department
        ? { department: { contains: filters.department, mode: 'insensitive' } }
        : {}),
      ...(filters.groupId
        ? {
            groupMemberships: {
              some: { workspaceId, groupId: filters.groupId },
            },
          }
        : {}),
    };

    return prisma.workspaceMembership.findMany({
      where,
      orderBy: [{ user: { displayName: 'asc' } }],
      include: {
        user: { select: { id: true, displayName: true, email: true } },
      },
    });
  },

  async listScheduleSlots(workspaceId: string, membershipIds: string[]) {
    if (membershipIds.length === 0) return [];
    return prisma.availabilityScheduleSlot.findMany({
      where: { workspaceId, membershipId: { in: membershipIds } },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  },

  async listExceptionsOverlappingRange(
    workspaceId: string,
    membershipIds: string[],
    fromDate: Date,
    toExclusiveDate: Date,
    fromUtc: Date,
    toUtc: Date,
  ) {
    if (membershipIds.length === 0) return [];
    return prisma.availabilityException.findMany({
      where: {
        workspaceId,
        membershipId: { in: membershipIds },
        OR: [
          {
            isAllDay: true,
            allDayStartDate: { lt: toExclusiveDate },
            allDayEndDate: { gt: fromDate },
          },
          {
            isAllDay: false,
            startAt: { lt: toUtc },
            endAt: { gt: fromUtc },
          },
        ],
      },
      orderBy: [{ allDayStartDate: 'asc' }, { startAt: 'asc' }],
    });
  },

  async listUpcomingExceptions(workspaceId: string, membershipId: string, fromDate: Date, fromUtc: Date) {
    return prisma.availabilityException.findMany({
      where: {
        workspaceId,
        membershipId,
        OR: [
          { isAllDay: true, allDayEndDate: { gt: fromDate } },
          { isAllDay: false, endAt: { gt: fromUtc } },
        ],
      },
      orderBy: [{ allDayStartDate: 'asc' }, { startAt: 'asc' }],
      take: 25,
    });
  },

  async findExceptionById(workspaceId: string, exceptionId: string) {
    return prisma.availabilityException.findFirst({
      where: { id: exceptionId, workspaceId },
    });
  },
};
