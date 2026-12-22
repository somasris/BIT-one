import { describe, expect, it } from 'vitest';
import {
  createAvailabilityExceptionSchema,
  evaluateAvailabilityForRange,
  isRegisteredPermission,
  replaceWeeklyScheduleSchema,
} from './index.js';

describe('@bitone/shared availability contracts & evaluator', () => {
  it('registers availability permissions', () => {
    expect(isRegisteredPermission('availability:read')).toBe(true);
    expect(isRegisteredPermission('availability:manage_own')).toBe(true);
  });

  it('rejects overlapping weekly schedule slots on the same weekday', () => {
    const valid = replaceWeeklyScheduleSchema.safeParse({
      slots: [
        { dayOfWeek: 1, startTime: '09:00', endTime: '12:00' },
        { dayOfWeek: 1, startTime: '13:00', endTime: '17:00' },
      ],
    });
    expect(valid.success).toBe(true);

    const overlapping = replaceWeeklyScheduleSchema.safeParse({
      slots: [
        { dayOfWeek: 1, startTime: '09:00', endTime: '13:00' },
        { dayOfWeek: 1, startTime: '12:30', endTime: '17:00' },
      ],
    });
    expect(overlapping.success).toBe(false);
  });

  it('validates all-day half-open and timed exception intervals', () => {
    expect(
      createAvailabilityExceptionSchema.safeParse({
        kind: 'unavailable',
        isAllDay: true,
        allDayStartDate: '2026-12-24',
        allDayEndDate: '2026-12-25',
      }).success,
    ).toBe(true);

    expect(
      createAvailabilityExceptionSchema.safeParse({
        kind: 'unavailable',
        isAllDay: true,
        allDayStartDate: '2026-12-24',
        allDayEndDate: '2026-12-24',
      }).success,
    ).toBe(false);

    expect(
      createAvailabilityExceptionSchema.safeParse({
        kind: 'limited',
        isAllDay: false,
        startAt: '2026-12-24T10:00:00.000Z',
        endAt: '2026-12-24T12:00:00.000Z',
      }).success,
    ).toBe(true);
  });

  it('evaluates unknown schedule, weekly schedule, and exception precedence', () => {
    // 1. Unconfigured schedule -> unknown
    const unknownDays = evaluateAvailabilityForRange({
      from: '2026-12-21', // Monday
      to: '2026-12-21',
      timezone: 'UTC',
      scheduleSlots: [],
      exceptions: [],
    });
    expect(unknownDays[0]!.status).toBe('unknown');

    // 2. Configured Mon-only schedule -> Mon available, Tue unavailable, full-day exception overrides Mon
    const days = evaluateAvailabilityForRange({
      from: '2026-12-21', // Mon
      to: '2026-12-23', // Wed
      timezone: 'UTC',
      scheduleSlots: [{ dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }],
      exceptions: [
        {
          id: 'ex1',
          workspaceId: 'ws1',
          membershipId: 'm1',
          kind: 'unavailable',
          isAllDay: true,
          allDayStartDate: '2026-12-21',
          allDayEndDate: '2026-12-22',
          startAt: null,
          endAt: null,
          reason: null,
          isReasonPrivate: true,
          isReasonRedacted: true,
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
        {
          id: 'ex2',
          workspaceId: 'ws1',
          membershipId: 'm1',
          kind: 'available',
          isAllDay: false,
          allDayStartDate: null,
          allDayEndDate: null,
          startAt: '2026-12-23T10:00:00.000Z',
          endAt: '2026-12-23T14:00:00.000Z',
          reason: 'Temporary coverage',
          isReasonPrivate: false,
          isReasonRedacted: false,
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
    });
    expect(days[0]!.status).toBe('unavailable'); // Mon overridden by full-day unavailable
    expect(days[1]!.status).toBe('unavailable'); // Tue has no slots
    expect(days[2]!.status).toBe('limited'); // Wed has temporary timed availability
    expect(days[2]!.slots[0]).toEqual({
      startTime: '10:00',
      endTime: '14:00',
      source: 'exception',
    });
  });
});
