import { z } from 'zod';

export const TASK_STATUSES = [
  'todo',
  'in_progress',
  'in_review',
  'blocked',
  'completed',
  'cancelled',
] as const;

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export const TASK_ASSIGNMENT_STATUSES = ['active', 'removed'] as const;
export const TASK_ARCHIVE_FILTERS = ['active', 'archived', 'all'] as const;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const taskTitleSchema = z
  .string()
  .trim()
  .min(2, 'Task title must be at least 2 characters')
  .max(200, 'Task title must be at most 200 characters');

const nullableTaskDescription = z
  .string()
  .trim()
  .max(5000, 'Description must be at most 5000 characters')
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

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

const validateTaskDateRange = (
  data: { startDate?: string | null; dueDate?: string | null },
  ctx: z.RefinementCtx,
) => {
  if (data.startDate && data.dueDate && data.dueDate < data.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['dueDate'],
      message: 'Due date must be on or after start date',
    });
  }
};

export const taskIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  taskId: z.string().uuid(),
});

export const taskAssignmentParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  taskId: z.string().uuid(),
  membershipId: z.string().uuid(),
});

export const taskCommentParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  taskId: z.string().uuid(),
  commentId: z.string().uuid(),
});

export const createTaskSchema = z
  .object({
    title: taskTitleSchema,
    description: nullableTaskDescription,
    status: z.enum(TASK_STATUSES).default('todo'),
    priority: z.enum(TASK_PRIORITIES).default('medium'),
    startDate: nullableDateString,
    dueDate: nullableDateString,
    milestoneId: z.string().uuid().nullable().optional(),
    parentTaskId: z.string().uuid().nullable().optional(),
    assigneeMembershipIds: z.array(z.string().uuid()).max(20).optional(),
  })
  .strict()
  .superRefine(validateTaskDateRange);

export const updateTaskSchema = z
  .object({
    title: taskTitleSchema.optional(),
    description: nullableTaskDescription,
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    startDate: nullableDateString,
    dueDate: nullableDateString,
    milestoneId: z.string().uuid().nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.title === undefined &&
      data.description === undefined &&
      data.status === undefined &&
      data.priority === undefined &&
      data.startDate === undefined &&
      data.dueDate === undefined &&
      data.milestoneId === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one task field must be provided',
      });
    }
    validateTaskDateRange(data, ctx);
  });

export const transitionTaskStatusSchema = z
  .object({
    status: z.enum(TASK_STATUSES),
  })
  .strict();

export const listProjectTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assigneeMembershipId: z.string().uuid().optional(),
  createdByMe: z.coerce.boolean().optional(),
  overdue: z.coerce.boolean().optional(),
  dueSoon: z.coerce.boolean().optional(),
  archived: z.enum(TASK_ARCHIVE_FILTERS).default('active'),
  milestoneId: z.string().uuid().optional(),
  parentTaskId: z.string().uuid().optional(),
  includeSubtasks: z.coerce.boolean().default(true),
  sortBy: z.enum(['dueDate', 'priority', 'createdAt', 'updatedAt', 'status', 'title']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const listMyTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  scope: z.enum(['assigned', 'created', 'all']).default('assigned'),
  projectId: z.string().uuid().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  overdue: z.coerce.boolean().optional(),
  dueSoon: z.coerce.boolean().optional(),
  archived: z.enum(TASK_ARCHIVE_FILTERS).default('active'),
  sortBy: z.enum(['dueDate', 'priority', 'createdAt', 'updatedAt', 'status', 'title']).default('dueDate'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const listTaskAssignmentsQuerySchema = z.object({
  status: z.enum(['active', 'removed', 'all']).default('active'),
});

export const assignTaskMemberSchema = z
  .object({
    membershipId: z.string().uuid(),
  })
  .strict();

export const taskCommentBodySchema = z
  .string()
  .trim()
  .min(1, 'Comment cannot be empty')
  .max(2000, 'Comment must be at most 2000 characters');

export const createTaskCommentSchema = z
  .object({
    body: taskCommentBodySchema,
  })
  .strict();

export const updateTaskCommentSchema = z
  .object({
    body: taskCommentBodySchema,
  })
  .strict();

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TransitionTaskStatusInput = z.infer<typeof transitionTaskStatusSchema>;
export type ListProjectTasksQuery = z.infer<typeof listProjectTasksQuerySchema>;
export type ListMyTasksQuery = z.infer<typeof listMyTasksQuerySchema>;
export type ListTaskAssignmentsQuery = z.infer<typeof listTaskAssignmentsQuerySchema>;
export type AssignTaskMemberInput = z.infer<typeof assignTaskMemberSchema>;
export type CreateTaskCommentInput = z.infer<typeof createTaskCommentSchema>;
export type UpdateTaskCommentInput = z.infer<typeof updateTaskCommentSchema>;
