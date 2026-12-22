import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

const calendarEventInclude = (callerMembershipId: string) => ({
  project: {
    select: {
      id: true,
      name: true,
      slug: true,
      visibility: true,
      archivedAt: true,
      memberships: {
        where: { membershipId: callerMembershipId, status: 'active' },
        select: { role: true },
      },
    },
  },
  ownerMembership: {
    include: {
      user: { select: { id: true, displayName: true, email: true } },
    },
  },
});

export type CalendarEventWithMeta = Prisma.CalendarEventGetPayload<{
  include: ReturnType<typeof calendarEventInclude>;
}>;

export const calendarEventsRepository = {
  async findById(
    workspaceId: string,
    eventId: string,
    callerMembershipId: string,
  ): Promise<CalendarEventWithMeta | null> {
    return prisma.calendarEvent.findFirst({
      where: { id: eventId, workspaceId },
      include: calendarEventInclude(callerMembershipId),
    });
  },
};
