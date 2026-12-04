import { z } from 'zod';

export const PROJECT_VISIBILITIES = ['public', 'private'] as const;
export const PROJECT_STATUSES = ['planned', 'active', 'on_hold', 'completed'] as const;
export const PROJECT_MEMBER_ROLES = ['lead', 'member', 'viewer'] as const;
export const PROJECT_MEMBERSHIP_STATUSES = ['active', 'removed'] as const;
export const PROJECT_ARCHIVE_FILTERS = ['active', 'archived', 'all'] as const;

export const PROJECT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeProjectSlug(input: string): string {
  const normalized = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
  return normalized.length >= 2 ? normalized : 'project';
}

export const projectNameSchema = z
  .string()
  .trim()
  .min(2, 'Project name must be at least 2 characters')
  .max(120, 'Project name must be at most 120 characters');

export const projectSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Project slug must be at least 2 characters')
  .max(64, 'Project slug must be at most 64 characters')
  .regex(
    PROJECT_SLUG_REGEX,
    'Project slug may only contain lowercase letters, numbers, and single hyphens',
  );

const nullableDescription = z
  .string()
  .trim()
  .max(2000, 'Description must be at most 2000 characters')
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

export const projectIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  projectId: z.string().uuid(),
});

export const projectMembershipParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  projectId: z.string().uuid(),
  membershipId: z.string().uuid(),
});

const validateProjectDateRange = (
  data: { startDate?: string | null; targetDate?: string | null },
  ctx: z.RefinementCtx,
) => {
  if (data.startDate && data.targetDate && data.targetDate < data.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['targetDate'],
      message: 'Target completion date must be on or after start date',
    });
  }
};

export const createProjectSchema = z
  .object({
    name: projectNameSchema,
    slug: projectSlugSchema.optional(),
    description: nullableDescription,
    visibility: z.enum(PROJECT_VISIBILITIES).default('public'),
    status: z.enum(PROJECT_STATUSES).default('active'),
    startDate: nullableDateString,
    targetDate: nullableDateString,
    ownerMembershipId: z.string().uuid().nullable().optional(),
  })
  .strict()
  .superRefine(validateProjectDateRange);

export const updateProjectSchema = z
  .object({
    name: projectNameSchema.optional(),
    slug: projectSlugSchema.optional(),
    description: nullableDescription,
    visibility: z.enum(PROJECT_VISIBILITIES).optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
    startDate: nullableDateString,
    targetDate: nullableDateString,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.name === undefined &&
      data.slug === undefined &&
      data.description === undefined &&
      data.visibility === undefined &&
      data.status === undefined &&
      data.startDate === undefined &&
      data.targetDate === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one project field must be provided',
      });
    }
    validateProjectDateRange(data, ctx);
  });

export const transferProjectOwnershipSchema = z
  .object({
    ownerMembershipId: z.string().uuid(),
  })
  .strict();

export const listProjectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  visibility: z.enum(PROJECT_VISIBILITIES).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  archived: z.enum(PROJECT_ARCHIVE_FILTERS).default('active'),
  membership: z.enum(['all', 'mine']).default('all'),
  ownerMembershipId: z.string().uuid().optional(),
  sortBy: z.enum(['name', 'createdAt', 'targetDate', 'memberCount']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const addProjectMemberSchema = z
  .object({
    membershipId: z.string().uuid(),
    role: z.enum(PROJECT_MEMBER_ROLES).default('member'),
  })
  .strict();

export const updateProjectMemberRoleSchema = z
  .object({
    role: z.enum(PROJECT_MEMBER_ROLES),
  })
  .strict();

export const listProjectMembersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  role: z.enum(PROJECT_MEMBER_ROLES).optional(),
  status: z.enum(PROJECT_MEMBERSHIP_STATUSES).default('active'),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type TransferProjectOwnershipInput = z.infer<typeof transferProjectOwnershipSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;
export type UpdateProjectMemberRoleInput = z.infer<typeof updateProjectMemberRoleSchema>;
export type ListProjectMembersQuery = z.infer<typeof listProjectMembersQuerySchema>;
