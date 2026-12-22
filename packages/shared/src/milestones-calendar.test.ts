import { describe, expect, it } from 'vitest';
import {
  addDaysToIsoDate,
  calendarFeedQuerySchema,
  createCalendarEventSchema,
  createMilestoneSchema,
  getLocalDateInTimezone,
  isRegisteredPermission,
  zonedDateStartToUtc,
} from './index.js';

describe('@bitone/shared milestones & calendar contracts', () => {
  it('registers milestone and calendar permissions', () => {
    expect(isRegisteredPermission('milestone:read')).toBe(true);
    expect(isRegisteredPermission('milestone:create')).toBe(true);
    expect(isRegisteredPermission('milestone:update')).toBe(true);
    expect(isRegisteredPermission('milestone:delete')).toBe(true);
    expect(isRegisteredPermission('calendar:read')).toBe(true);
    expect(isRegisteredPermission('calendar:create')).toBe(true);
    expect(isRegisteredPermission('calendar:update')).toBe(true);
    expect(isRegisteredPermission('calendar:delete')).toBe(true);
  });

  it('validates milestone date ranges', () => {
    const valid = createMilestoneSchema.safeParse({
      title: 'Beta Release',
      startDate: '2026-12-01',
      targetDate: '2026-12-15',
    });
    expect(valid.success).toBe(true);

    const invalid = createMilestoneSchema.safeParse({
      title: 'Beta Release',
      startDate: '2026-12-15',
      targetDate: '2026-12-01',
    });
    expect(invalid.success).toBe(false);
  });

  it('validates all-day half-open intervals vs timed events', () => {
    const allDayValid = createCalendarEventSchema.safeParse({
      title: 'Company Offsite',
      isAllDay: true,
      allDayStartDate: '2026-12-25',
      allDayEndDate: '2026-12-26',
    });
    expect(allDayValid.success).toBe(true);

    const allDaySameDayInvalid = createCalendarEventSchema.safeParse({
      title: 'Invalid All Day',
      isAllDay: true,
      allDayStartDate: '2026-12-25',
      allDayEndDate: '2026-12-25',
    });
    expect(allDaySameDayInvalid.success).toBe(false);

    const timedValid = createCalendarEventSchema.safeParse({
      title: 'Sprint Review',
      scopeType: 'project',
      projectId: '11111111-1111-4111-8111-111111111111',
      isAllDay: false,
      startAt: '2026-12-25T10:00:00.000Z',
      endAt: '2026-12-25T11:00:00.000Z',
    });
    expect(timedValid.success).toBe(true);

    const projectWithoutId = createCalendarEventSchema.safeParse({
      title: 'Missing Project',
      scopeType: 'project',
      isAllDay: true,
      allDayStartDate: '2026-12-25',
      allDayEndDate: '2026-12-26',
    });
    expect(projectWithoutId.success).toBe(false);
  });

  it('parses calendar feed query and kinds', () => {
    const parsed = calendarFeedQuerySchema.parse({
      from: '2026-12-01',
      to: '2026-12-31',
      kinds: 'task,milestone',
    });
    expect(parsed.kinds).toEqual(['task', 'milestone']);
  });

  it('handles UTC, Asia/Kolkata, and America/New_York DST transitions accurately', () => {
    expect(addDaysToIsoDate('2026-12-31', 1)).toBe('2027-01-01');

    // Asia/Kolkata (UTC+05:30)
    const kolkataMidnight = zonedDateStartToUtc('2026-12-22', 'Asia/Kolkata');
    expect(kolkataMidnight.toISOString()).toBe('2026-12-21T18:30:00.000Z');
    expect(getLocalDateInTimezone(kolkataMidnight, 'Asia/Kolkata')).toBe('2026-12-22');

    // America/New_York spring forward (2026-03-08: EST UTC-5 -> EDT UTC-4 at 02:00)
    const nyBeforeDst = zonedDateStartToUtc('2026-03-08', 'America/New_York');
    expect(nyBeforeDst.toISOString()).toBe('2026-03-08T05:00:00.000Z');
    const nyAfterDst = zonedDateStartToUtc('2026-03-09', 'America/New_York');
    expect(nyAfterDst.toISOString()).toBe('2026-03-09T04:00:00.000Z');

    // America/New_York fall back (2026-11-01: EDT UTC-4 -> EST UTC-5 at 02:00)
    const nyBeforeFall = zonedDateStartToUtc('2026-11-01', 'America/New_York');
    expect(nyBeforeFall.toISOString()).toBe('2026-11-01T04:00:00.000Z');
    const nyAfterFall = zonedDateStartToUtc('2026-11-02', 'America/New_York');
    expect(nyAfterFall.toISOString()).toBe('2026-11-02T05:00:00.000Z');
  });
});
