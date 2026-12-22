import { z } from 'zod';
import type {
  AvailabilityDayEvaluationDto,
  AvailabilityDayOfWeek,
  AvailabilityDaySlotDto,
  AvailabilityDayStatus,
  AvailabilityExceptionDto,
} from '@bitone/types';
import {
  addDaysToIsoDate,
  getLocalDateInTimezone,
  isoDateStringSchema,
} from './milestones-calendar.js';

export const AVAILABILITY_EXCEPTION_KINDS = ['unavailable', 'available', 'limited'] as const;
export const AVAILABILITY_DAY_STATUSES = ['available', 'unavailable', 'limited', 'unknown'] as const;
export const AVAILABILITY_DAYS_OF_WEEK = [1, 2, 3, 4, 5, 6, 7] as const;

export const AVAILABILITY_DAY_LABELS: Record<AvailabilityDayOfWeek, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const nullableDateString = z
  .union([
    z
      .string()
      .trim()
      .transform((v) => (v === '' ? null : v))
      .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), {
        message: 'Date must be in YYYY-MM-DD format',
      }),
    z.null(),
  ])
  .optional();

const nullableIsoDatetime = z
  .union([
    z
      .string()
      .trim()
      .transform((v) => (v === '' ? null : v))
      .refine((v) => v === null || !Number.isNaN(Date.parse(v)), {
        message: 'Must be a valid ISO-8601 datetime string',
      }),
    z.null(),
  ])
  .optional();

const nullableReason = z
  .string()
  .trim()
  .max(1000, 'Reason must be at most 1000 characters')
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

export const availabilityExceptionIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  exceptionId: z.string().uuid(),
});

export const weeklyScheduleSlotInputSchema = z
  .object({
    dayOfWeek: z.number().int().min(1).max(7),
    startTime: z.string().regex(TIME_HH_MM_REGEX, 'startTime must be HH:mm (00:00–23:59)'),
    endTime: z.string().regex(TIME_HH_MM_REGEX, 'endTime must be HH:mm (00:00–23:59)'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.endTime <= data.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'endTime must be after startTime',
      });
    }
  });

export const replaceWeeklyScheduleSchema = z
  .object({
    slots: z.array(weeklyScheduleSlotInputSchema).max(70),
  })
  .strict()
  .superRefine((data, ctx) => {
    const byDay = new Map<number, Array<{ startTime: string; endTime: string; index: number }>>();
    data.slots.forEach((s, index) => {
      const list = byDay.get(s.dayOfWeek) ?? [];
      list.push({ startTime: s.startTime, endTime: s.endTime, index });
      byDay.set(s.dayOfWeek, list);
    });

    for (const [, list] of byDay) {
      const sorted = [...list].sort((a, b) => a.startTime.localeCompare(b.startTime));
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i]!.startTime < sorted[i - 1]!.endTime) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['slots', sorted[i]!.index, 'startTime'],
            message: 'Time slots on the same weekday must not overlap',
          });
        }
      }
    }
  });

export const createAvailabilityExceptionSchema = z
  .object({
    kind: z.enum(AVAILABILITY_EXCEPTION_KINDS).default('unavailable'),
    isAllDay: z.boolean().default(true),
    allDayStartDate: nullableDateString,
    allDayEndDate: nullableDateString,
    startAt: nullableIsoDatetime,
    endAt: nullableIsoDatetime,
    reason: nullableReason,
    isReasonPrivate: z.boolean().default(true),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.isAllDay) {
      if (!data.allDayStartDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['allDayStartDate'],
          message: 'allDayStartDate is required for all-day exceptions',
        });
      }
      if (!data.allDayEndDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['allDayEndDate'],
          message: 'allDayEndDate (exclusive) is required for all-day exceptions',
        });
      }
      if (data.allDayStartDate && data.allDayEndDate && data.allDayEndDate <= data.allDayStartDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['allDayEndDate'],
          message: 'allDayEndDate (exclusive) must be after allDayStartDate',
        });
      }
    } else {
      if (!data.startAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['startAt'],
          message: 'startAt is required for timed exceptions',
        });
      }
      if (!data.endAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endAt'],
          message: 'endAt is required for timed exceptions',
        });
      }
      if (data.startAt && data.endAt && Date.parse(data.endAt) <= Date.parse(data.startAt)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endAt'],
          message: 'endAt must be after startAt',
        });
      }
    }
  });

export const updateAvailabilityExceptionSchema = z
  .object({
    kind: z.enum(AVAILABILITY_EXCEPTION_KINDS).optional(),
    isAllDay: z.boolean().optional(),
    allDayStartDate: nullableDateString,
    allDayEndDate: nullableDateString,
    startAt: nullableIsoDatetime,
    endAt: nullableIsoDatetime,
    reason: nullableReason,
    isReasonPrivate: z.boolean().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.kind === undefined &&
      data.isAllDay === undefined &&
      data.allDayStartDate === undefined &&
      data.allDayEndDate === undefined &&
      data.startAt === undefined &&
      data.endAt === undefined &&
      data.reason === undefined &&
      data.isReasonPrivate === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one exception field must be provided',
      });
    }
    if (data.allDayStartDate && data.allDayEndDate && data.allDayEndDate <= data.allDayStartDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['allDayEndDate'],
        message: 'allDayEndDate (exclusive) must be after allDayStartDate',
      });
    }
    if (data.startAt && data.endAt && Date.parse(data.endAt) <= Date.parse(data.startAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endAt'],
        message: 'endAt must be after startAt',
      });
    }
  });

export const availabilityRangeQuerySchema = z
  .object({
    from: isoDateStringSchema.optional(),
    to: isoDateStringSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.from && data.to && data.to < data.from) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'to date must be on or after from date',
      });
    }
  });

export const workspaceAvailabilityCalendarQuerySchema = z
  .object({
    from: isoDateStringSchema,
    to: isoDateStringSchema,
    membershipId: z.string().uuid().optional(),
    groupId: z.string().uuid().optional(),
    department: z.string().trim().max(100).optional(),
    status: z.enum(AVAILABILITY_DAY_STATUSES).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.to < data.from) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'to date must be on or after from date',
      });
    }
  });

export const availabilityConflictsQuerySchema = z
  .object({
    membershipIds: z
      .union([z.string(), z.array(z.string().uuid())])
      .transform((val) => {
        const arr = Array.isArray(val) ? val : val.split(',').map((s) => s.trim());
        return arr.filter((s) => s.length > 0);
      })
      .pipe(z.array(z.string().uuid()).min(1).max(50)),
    from: isoDateStringSchema,
    to: isoDateStringSchema,
  })
  .superRefine((data, ctx) => {
    if (data.to < data.from) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'to date must be on or after from date',
      });
    }
  });

export function getIsoDayOfWeek(isoDate: string): AvailabilityDayOfWeek {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay(); // 0=Sun..6=Sat
  return (utcDay === 0 ? 7 : utcDay) as AvailabilityDayOfWeek;
}

function getLocalTimeInTimezone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date);
  const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const min = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${h === '24' ? '00' : h}:${min}`;
}

export interface EvaluableScheduleSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export function evaluateAvailabilityForRange(params: {
  from: string;
  to: string;
  timezone: string;
  scheduleSlots: EvaluableScheduleSlot[];
  exceptions: AvailabilityExceptionDto[];
}): AvailabilityDayEvaluationDto[] {
  const { from, to, timezone, scheduleSlots, exceptions } = params;
  const hasConfiguredSchedule = scheduleSlots.length > 0;
  const days: AvailabilityDayEvaluationDto[] = [];

  let cur = from;
  while (cur <= to) {
    const dayOfWeek = getIsoDayOfWeek(cur);
    const dayScheduleSlots = scheduleSlots
      .filter((s) => s.dayOfWeek === dayOfWeek)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const matchingExceptions = exceptions.filter((ex) => {
      if (ex.isAllDay) {
        if (!ex.allDayStartDate || !ex.allDayEndDate) return false;
        return cur >= ex.allDayStartDate && cur < ex.allDayEndDate;
      }
      if (!ex.startAt || !ex.endAt) return false;
      const exStartLocal = getLocalDateInTimezone(new Date(ex.startAt), timezone);
      const exEndLocal = getLocalDateInTimezone(new Date(ex.endAt), timezone);
      return cur >= exStartLocal && cur <= exEndLocal;
    });

    let status: AvailabilityDayStatus = !hasConfiguredSchedule
      ? 'unknown'
      : dayScheduleSlots.length > 0
        ? 'available'
        : 'unavailable';

    let slots: AvailabilityDaySlotDto[] = dayScheduleSlots.map((s) => ({
      startTime: s.startTime,
      endTime: s.endTime,
      source: 'schedule',
    }));

    // Exception precedence over weekly schedule
    const fullDayUnavailable = matchingExceptions.find((e) => e.isAllDay && e.kind === 'unavailable');
    const fullDayAvailable = matchingExceptions.find((e) => e.isAllDay && e.kind === 'available');
    const fullDayLimited = matchingExceptions.find((e) => e.isAllDay && e.kind === 'limited');

    if (fullDayUnavailable) {
      status = 'unavailable';
      slots = [];
    } else if (fullDayAvailable) {
      status = 'available';
    } else if (fullDayLimited) {
      status = 'limited';
    } else if (matchingExceptions.length > 0) {
      // Partial-day exceptions
      const hasTimedAvailable = matchingExceptions.some((e) => !e.isAllDay && e.kind === 'available');
      const hasTimedBlocking = matchingExceptions.some(
        (e) => !e.isAllDay && (e.kind === 'unavailable' || e.kind === 'limited'),
      );

      if (hasTimedAvailable && (status === 'unavailable' || status === 'unknown')) {
        status = 'limited';
        slots = matchingExceptions
          .filter((e) => !e.isAllDay && e.kind === 'available' && e.startAt && e.endAt)
          .map((e) => ({
            startTime: getLocalTimeInTimezone(new Date(e.startAt!), timezone),
            endTime: getLocalTimeInTimezone(new Date(e.endAt!), timezone),
            source: 'exception' as const,
          }));
      } else if (hasTimedBlocking && status === 'available') {
        status = 'limited';
      } else if (hasTimedBlocking && status === 'unknown') {
        status = 'limited';
      }
    }

    days.push({
      date: cur,
      dayOfWeek,
      status,
      slots,
      exceptions: matchingExceptions,
    });

    cur = addDaysToIsoDate(cur, 1);
  }

  return days;
}

export type WeeklyScheduleSlotInput = z.infer<typeof weeklyScheduleSlotInputSchema>;
export type ReplaceWeeklyScheduleInput = z.infer<typeof replaceWeeklyScheduleSchema>;
export type CreateAvailabilityExceptionInput = z.infer<typeof createAvailabilityExceptionSchema>;
export type UpdateAvailabilityExceptionInput = z.infer<typeof updateAvailabilityExceptionSchema>;
export type AvailabilityRangeQuery = z.infer<typeof availabilityRangeQuerySchema>;
export type WorkspaceAvailabilityCalendarQuery = z.infer<
  typeof workspaceAvailabilityCalendarQuerySchema
>;
export type AvailabilityConflictsQuery = z.infer<typeof availabilityConflictsQuerySchema>;
