import { z } from 'zod';

export const MILESTONE_STATUSES = ['planned', 'in_progress', 'completed', 'cancelled'] as const;
export const MILESTONE_ARCHIVE_FILTERS = ['active', 'archived', 'all'] as const;
export const CALENDAR_EVENT_SCOPE_TYPES = ['workspace', 'project'] as const;
export const CALENDAR_EVENT_VISIBILITIES = ['public', 'private'] as const;
export const CALENDAR_ITEM_KINDS = ['milestone', 'task', 'event'] as const;
export const CALENDAR_SCOPE_FILTERS = ['workspace', 'me'] as const;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const isoDateStringSchema = z
  .string()
  .trim()
  .regex(ISO_DATE_REGEX, 'Date must be in YYYY-MM-DD format');

const nullableDateString = z
  .union([
    z
      .string()
      .trim()
      .transform((v) => (v === '' ? null : v))
      .refine((v) => v === null || ISO_DATE_REGEX.test(v), {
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

export const milestoneTitleSchema = z
  .string()
  .trim()
  .min(2, 'Milestone title must be at least 2 characters')
  .max(200, 'Milestone title must be at most 200 characters');

export const calendarEventTitleSchema = z
  .string()
  .trim()
  .min(2, 'Event title must be at least 2 characters')
  .max(200, 'Event title must be at most 200 characters');

const nullableDescription = z
  .string()
  .trim()
  .max(5000, 'Description must be at most 5000 characters')
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

const validateMilestoneDateRange = (
  data: { startDate?: string | null; targetDate?: string | null },
  ctx: z.RefinementCtx,
) => {
  if (data.startDate && data.targetDate && data.targetDate < data.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['targetDate'],
      message: 'Target date must be on or after start date',
    });
  }
};

export const milestoneIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  milestoneId: z.string().uuid(),
});

export const calendarEventIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  eventId: z.string().uuid(),
});

export const createMilestoneSchema = z
  .object({
    title: milestoneTitleSchema,
    description: nullableDescription,
    status: z.enum(MILESTONE_STATUSES).default('planned'),
    startDate: nullableDateString,
    targetDate: nullableDateString,
    ownerMembershipId: z.string().uuid().nullable().optional(),
  })
  .strict()
  .superRefine(validateMilestoneDateRange);

export const updateMilestoneSchema = z
  .object({
    title: milestoneTitleSchema.optional(),
    description: nullableDescription,
    status: z.enum(MILESTONE_STATUSES).optional(),
    startDate: nullableDateString,
    targetDate: nullableDateString,
    ownerMembershipId: z.string().uuid().nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.title === undefined &&
      data.description === undefined &&
      data.status === undefined &&
      data.startDate === undefined &&
      data.targetDate === undefined &&
      data.ownerMembershipId === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one milestone field must be provided',
      });
    }
    validateMilestoneDateRange(data, ctx);
  });

export const listMilestonesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  projectId: z.string().uuid().optional(),
  status: z.enum(MILESTONE_STATUSES).optional(),
  archived: z.enum(MILESTONE_ARCHIVE_FILTERS).default('active'),
  overdue: z.coerce.boolean().optional(),
  from: isoDateStringSchema.optional(),
  to: isoDateStringSchema.optional(),
});

export const projectTimelineQuerySchema = z.object({
  includeArchived: z.coerce.boolean().default(false),
});

export const createCalendarEventSchema = z
  .object({
    title: calendarEventTitleSchema,
    description: nullableDescription,
    scopeType: z.enum(CALENDAR_EVENT_SCOPE_TYPES).default('workspace'),
    projectId: z.string().uuid().nullable().optional(),
    visibility: z.enum(CALENDAR_EVENT_VISIBILITIES).default('public'),
    isAllDay: z.boolean().default(false),
    startAt: nullableIsoDatetime,
    endAt: nullableIsoDatetime,
    allDayStartDate: nullableDateString,
    allDayEndDate: nullableDateString,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.scopeType === 'project' && !data.projectId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['projectId'],
        message: 'projectId is required for project-scoped events',
      });
    }
    if (data.scopeType === 'workspace' && data.projectId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['projectId'],
        message: 'projectId must not be set for workspace-scoped events',
      });
    }

    if (data.isAllDay) {
      if (!data.allDayStartDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['allDayStartDate'],
          message: 'allDayStartDate is required for all-day events',
        });
      }
      if (!data.allDayEndDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['allDayEndDate'],
          message: 'allDayEndDate (exclusive) is required for all-day events',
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
          message: 'startAt is required for timed events',
        });
      }
      if (!data.endAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endAt'],
          message: 'endAt is required for timed events',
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

export const updateCalendarEventSchema = z
  .object({
    title: calendarEventTitleSchema.optional(),
    description: nullableDescription,
    visibility: z.enum(CALENDAR_EVENT_VISIBILITIES).optional(),
    isAllDay: z.boolean().optional(),
    startAt: nullableIsoDatetime,
    endAt: nullableIsoDatetime,
    allDayStartDate: nullableDateString,
    allDayEndDate: nullableDateString,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.title === undefined &&
      data.description === undefined &&
      data.visibility === undefined &&
      data.isAllDay === undefined &&
      data.startAt === undefined &&
      data.endAt === undefined &&
      data.allDayStartDate === undefined &&
      data.allDayEndDate === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one event field must be provided',
      });
    }
    if (data.startAt && data.endAt && Date.parse(data.endAt) <= Date.parse(data.startAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endAt'],
        message: 'endAt must be after startAt',
      });
    }
    if (data.allDayStartDate && data.allDayEndDate && data.allDayEndDate <= data.allDayStartDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['allDayEndDate'],
        message: 'allDayEndDate (exclusive) must be after allDayStartDate',
      });
    }
  });

export const calendarFeedQuerySchema = z
  .object({
    from: isoDateStringSchema,
    to: isoDateStringSchema,
    scope: z.enum(CALENDAR_SCOPE_FILTERS).default('workspace'),
    projectId: z.string().uuid().optional(),
    milestoneId: z.string().uuid().optional(),
    kinds: z
      .union([z.string(), z.array(z.enum(CALENDAR_ITEM_KINDS))])
      .optional()
      .transform((val) => {
        if (!val) return undefined;
        const raw = Array.isArray(val) ? val : val.split(',').map((s) => s.trim());
        return raw.filter((k): k is (typeof CALENDAR_ITEM_KINDS)[number] =>
          (CALENDAR_ITEM_KINDS as readonly string[]).includes(k),
        );
      }),
    status: z.string().trim().max(40).optional(),
    includeArchived: z.coerce.boolean().default(false),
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

export const upcomingDeadlinesQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(14),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  includeOverdue: z.coerce.boolean().default(true),
  projectId: z.string().uuid().optional(),
});

// Pure TypeScript UTC & IANA Timezone Date Helpers (zero external dependencies)

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days));
  return dt.toISOString().slice(0, 10);
}

export function getLocalDateInTimezone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

/**
 * Converts a calendar date (`YYYY-MM-DD`) at 00:00:00 in `timeZone` to a UTC `Date`,
 * accurately resolving DST spring-forward and fall-back offsets via `Intl.DateTimeFormat`.
 */
export function zonedDateStartToUtc(isoDate: string, timeZone: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcGuess = Date.UTC(y!, m! - 1, d!, 0, 0, 0, 0);

  const getOffsetMs = (ts: number): number => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(new Date(ts));
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
    const hr = get('hour') === 24 ? 0 : get('hour');
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hr, get('minute'), get('second'));
    return asUtc - ts;
  };

  const offset1 = getOffsetMs(utcGuess);
  const candidate = utcGuess - offset1;
  const offset2 = getOffsetMs(candidate);
  return new Date(utcGuess - offset2);
}

export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;
export type ListMilestonesQuery = z.infer<typeof listMilestonesQuerySchema>;
export type ProjectTimelineQuery = z.infer<typeof projectTimelineQuerySchema>;
export type CreateCalendarEventInput = z.infer<typeof createCalendarEventSchema>;
export type UpdateCalendarEventInput = z.infer<typeof updateCalendarEventSchema>;
export type CalendarFeedQuery = z.infer<typeof calendarFeedQuerySchema>;
export type UpcomingDeadlinesQuery = z.infer<typeof upcomingDeadlinesQuerySchema>;
