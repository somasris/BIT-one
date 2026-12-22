import {
  addDaysToIsoDate,
  getLocalDateInTimezone,
  zonedDateStartToUtc,
  type CalendarFeedQuery,
  type UpcomingDeadlinesQuery,
} from '@bitone/shared';
import type {
  CalendarFeedDto,
  CalendarItemDto,
  ProjectMemberRole,
  WorkspaceContext,
} from '@bitone/types';
import { prisma } from '../../lib/prisma.js';
import { milestoneAccessPolicy } from './milestone-access.policy.js';
import { milestonesRepository } from './milestones.repository.js';

function toDateOnlyString(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

function toDateOnlyValue(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

function calculateProgressPercent(
  tasks: Array<{ status: string; archivedAt: Date | null }>,
): number {
  const eligible = tasks.filter((t) => t.archivedAt === null && t.status !== 'cancelled');
  if (eligible.length === 0) return 0;
  const completed = eligible.filter((t) => t.status === 'completed').length;
  return Math.round((completed / eligible.length) * 100);
}

async function getWorkspaceTimezone(workspaceId: string): Promise<string> {
  const settings = await prisma.workspaceSettings.findUnique({
    where: { workspaceId },
    select: { timezone: true },
  });
  return settings?.timezone || 'UTC';
}

export const calendarQueryService = {
  async getCalendarFeed(
    context: WorkspaceContext,
    query: CalendarFeedQuery,
    scopedProjectId?: string,
  ): Promise<CalendarFeedDto> {
    const effectiveProjectId = scopedProjectId ?? query.projectId;
    if (scopedProjectId) {
      const project = await milestonesRepository.findProjectAccess(
        context.workspaceId,
        scopedProjectId,
        context.membershipId,
      );
      const myRole = (project?.memberships[0]?.role as ProjectMemberRole | undefined) ?? null;
      milestoneAccessPolicy.assertCanViewProject(
        project
          ? {
              visibility: project.visibility,
              archivedAt: project.archivedAt,
              myProjectRole: myRole,
            }
          : null,
      );
    }

    const timezone = await getWorkspaceTimezone(context.workspaceId);
    const todayLocal = getLocalDateInTimezone(new Date(), timezone);
    const windowEndExclusiveDate = addDaysToIsoDate(query.to, 1);
    const windowStartDateVal = toDateOnlyValue(query.from);
    const windowEndInclusiveVal = toDateOnlyValue(query.to);
    const windowEndExclusiveVal = toDateOnlyValue(windowEndExclusiveDate);
    const windowStartUtc = zonedDateStartToUtc(query.from, timezone);
    const windowEndUtc = zonedDateStartToUtc(windowEndExclusiveDate, timezone);

    const includeKinds = query.kinds ?? ['milestone', 'task', 'event'];
    const isMeScope = query.scope === 'me';

    const accessibleProjectFilter = {
      ...(query.includeArchived ? {} : { archivedAt: null }),
      OR: [
        { visibility: 'public' },
        { memberships: { some: { membershipId: context.membershipId, status: 'active' } } },
      ],
    };

    const items: CalendarItemDto[] = [];

    // 1. Project Tasks (with startDate or dueDate overlapping [from, to])
    if (includeKinds.includes('task')) {
      const tasks = await prisma.task.findMany({
        where: {
          workspaceId: context.workspaceId,
          ...(effectiveProjectId ? { projectId: effectiveProjectId } : {}),
          ...(query.milestoneId ? { milestoneId: query.milestoneId } : {}),
          ...(query.status ? { status: query.status } : {}),
          ...(query.includeArchived ? {} : { archivedAt: null }),
          ...(isMeScope
            ? {
                assignments: {
                  some: { membershipId: context.membershipId, status: 'active' },
                },
              }
            : {}),
          project: accessibleProjectFilter,
          OR: [
            {
              startDate: { lte: windowEndInclusiveVal },
              dueDate: { gte: windowStartDateVal },
            },
            {
              startDate: null,
              dueDate: { gte: windowStartDateVal, lte: windowEndInclusiveVal },
            },
            {
              dueDate: null,
              startDate: { gte: windowStartDateVal, lte: windowEndInclusiveVal },
            },
          ],
        },
        include: {
          project: { select: { id: true, name: true, visibility: true } },
        },
      });

      for (const t of tasks) {
        const sDate = toDateOnlyString(t.startDate);
        const dDate = toDateOnlyString(t.dueDate);
        const effectiveStart = sDate ?? dDate!;
        const effectiveEnd = dDate ?? sDate!;
        const isOverdue =
          Boolean(dDate) &&
          t.archivedAt === null &&
          t.status !== 'completed' &&
          t.status !== 'cancelled' &&
          dDate! < todayLocal;

        items.push({
          id: t.id,
          kind: 'task',
          workspaceId: t.workspaceId,
          projectId: t.projectId,
          projectName: t.project.name,
          projectVisibility: t.project.visibility,
          milestoneId: t.milestoneId,
          title: t.title,
          status: t.status,
          priority: t.priority,
          isAllDay: true,
          startDate: effectiveStart,
          endDate: effectiveEnd,
          startAt: null,
          endAt: null,
          isOverdue,
          isArchived: t.archivedAt !== null,
          visibility: null,
          progressPercent: null,
        });
      }
    }

    // 2. Milestones (unless filtering by a different milestoneId)
    if (includeKinds.includes('milestone')) {
      const milestones = await prisma.milestone.findMany({
        where: {
          workspaceId: context.workspaceId,
          ...(effectiveProjectId ? { projectId: effectiveProjectId } : {}),
          ...(query.milestoneId ? { id: query.milestoneId } : {}),
          ...(query.status ? { status: query.status } : {}),
          ...(query.includeArchived ? {} : { archivedAt: null }),
          ...(isMeScope
            ? {
                OR: [
                  { ownerMembershipId: context.membershipId },
                  {
                    tasks: {
                      some: {
                        archivedAt: null,
                        assignments: {
                          some: { membershipId: context.membershipId, status: 'active' },
                        },
                      },
                    },
                  },
                ],
              }
            : {}),
          project: accessibleProjectFilter,
          OR: [
            {
              startDate: { lte: windowEndInclusiveVal },
              targetDate: { gte: windowStartDateVal },
            },
            {
              startDate: null,
              targetDate: { gte: windowStartDateVal, lte: windowEndInclusiveVal },
            },
            {
              targetDate: null,
              startDate: { gte: windowStartDateVal, lte: windowEndInclusiveVal },
            },
          ],
        },
        include: {
          project: { select: { id: true, name: true, visibility: true } },
          tasks: { where: { archivedAt: null }, select: { status: true, archivedAt: true } },
        },
      });

      for (const m of milestones) {
        const sDate = toDateOnlyString(m.startDate);
        const tDate = toDateOnlyString(m.targetDate);
        const effectiveStart = sDate ?? tDate!;
        const effectiveEnd = tDate ?? sDate!;
        const isOverdue =
          Boolean(tDate) &&
          m.archivedAt === null &&
          m.status !== 'completed' &&
          m.status !== 'cancelled' &&
          tDate! < todayLocal;

        items.push({
          id: m.id,
          kind: 'milestone',
          workspaceId: m.workspaceId,
          projectId: m.projectId,
          projectName: m.project.name,
          projectVisibility: m.project.visibility,
          milestoneId: m.id,
          title: m.title,
          status: m.status,
          priority: null,
          isAllDay: true,
          startDate: effectiveStart,
          endDate: effectiveEnd,
          startAt: null,
          endAt: null,
          isOverdue,
          isArchived: m.archivedAt !== null,
          visibility: null,
          progressPercent: calculateProgressPercent(m.tasks),
        });
      }
    }

    // 3. Independent CalendarEvents (pre-projection authorization: private projects & private events filtered out)
    if (includeKinds.includes('event') && !query.milestoneId) {
      const events = await prisma.calendarEvent.findMany({
        where: {
          workspaceId: context.workspaceId,
          ...(effectiveProjectId ? { projectId: effectiveProjectId } : {}),
          // Visibility filter (OD-9.6)
          AND: [
            {
              OR: [
                { visibility: 'public' },
                { visibility: 'private', ownerMembershipId: context.membershipId },
              ],
            },
            {
              OR: [
                { scopeType: 'workspace' },
                {
                  scopeType: 'project',
                  project: accessibleProjectFilter,
                },
              ],
            },
            ...(isMeScope
              ? [
                  {
                    OR: [
                      { ownerMembershipId: context.membershipId },
                      {
                        scopeType: 'project',
                        visibility: 'public',
                        project: {
                          memberships: {
                            some: { membershipId: context.membershipId, status: 'active' },
                          },
                        },
                      },
                    ],
                  },
                ]
              : []),
            // Overlap with [from, to] window for timed vs all-day half-open [allDayStartDate, allDayEndDate)
            {
              OR: [
                {
                  isAllDay: false,
                  startAt: { lt: windowEndUtc },
                  endAt: { gt: windowStartUtc },
                },
                {
                  isAllDay: true,
                  allDayStartDate: { lt: windowEndExclusiveVal },
                  allDayEndDate: { gt: windowStartDateVal },
                },
              ],
            },
          ],
        },
        include: {
          project: { select: { id: true, name: true, visibility: true } },
        },
      });

      for (const e of events) {
        items.push({
          id: e.id,
          kind: 'event',
          workspaceId: e.workspaceId,
          projectId: e.projectId,
          projectName: e.project?.name ?? null,
          projectVisibility: e.project?.visibility ?? null,
          milestoneId: null,
          title: e.title,
          status: null,
          priority: null,
          isAllDay: e.isAllDay,
          startDate: e.isAllDay
            ? toDateOnlyString(e.allDayStartDate)
            : getLocalDateInTimezone(e.startAt!, timezone),
          endDate: e.isAllDay
            ? toDateOnlyString(e.allDayEndDate)
            : getLocalDateInTimezone(e.endAt!, timezone),
          startAt: e.startAt ? e.startAt.toISOString() : null,
          endAt: e.endAt ? e.endAt.toISOString() : null,
          isOverdue: false,
          isArchived: false,
          visibility: e.visibility,
          progressPercent: null,
        });
      }
    }

    items.sort((a, b) => {
      const aKey = a.startAt ?? `${a.startDate ?? ''}T00:00:00.000Z`;
      const bKey = b.startAt ?? `${b.startDate ?? ''}T00:00:00.000Z`;
      return aKey.localeCompare(bKey);
    });

    return {
      timezone,
      from: query.from,
      to: query.to,
      items,
    };
  },

  async getUpcomingDeadlines(
    context: WorkspaceContext,
    query: UpcomingDeadlinesQuery,
  ): Promise<CalendarFeedDto> {
    const timezone = await getWorkspaceTimezone(context.workspaceId);
    const todayLocal = getLocalDateInTimezone(new Date(), timezone);
    const toLocal = addDaysToIsoDate(todayLocal, query.days);
    const fromLocal = query.includeOverdue ? addDaysToIsoDate(todayLocal, -365) : todayLocal;

    const feed = await this.getCalendarFeed(context, {
      from: fromLocal,
      to: toLocal,
      scope: 'workspace',
      projectId: query.projectId,
      includeArchived: false,
    });

    const filtered = feed.items
      .filter((item) => {
        if (item.kind === 'task' || item.kind === 'milestone') {
          if (item.status === 'completed' || item.status === 'cancelled') return false;
          if (!query.includeOverdue && item.isOverdue) return false;
          return true;
        }
        return item.isAllDay
          ? (item.startDate ?? '') >= todayLocal
          : (item.startAt ?? '') >= new Date().toISOString();
      })
      .slice(0, query.limit);

    return {
      timezone,
      from: todayLocal,
      to: toLocal,
      items: filtered,
    };
  },
};
