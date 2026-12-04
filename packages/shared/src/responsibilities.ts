import { z } from 'zod';

export const RESPONSIBILITY_CATEGORIES = [
  'functional',
  'operational',
  'coordination',
  'governance',
  'other',
] as const;

// OD-6.3 + OD-7.6: workspace, group, and project scopes are active.
export const RESPONSIBILITY_SCOPES = ['workspace', 'group', 'project'] as const;
export const MODULE6_RESPONSIBILITY_SCOPES = ['workspace', 'group'] as const;

export const RESPONSIBILITY_STATUSES = ['active', 'inactive', 'archived'] as const;

export const RESPONSIBILITY_ASSIGNMENT_STATUSES = [
  'scheduled',
  'active',
  'ended',
  'transferred',
  'revoked',
] as const;

export const responsibilityNameSchema = z
  .string()
  .trim()
  .min(2, 'Responsibility name must be at least 2 characters')
  .max(100, 'Responsibility name must be at most 100 characters');

export const responsibilitySlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must contain lowercase letters, numbers, and hyphens only',
  )
  .min(2)
  .max(80);

export function normalizeResponsibilitySlug(name: string): string {
  const normalized = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  return normalized.length >= 2 ? normalized : 'responsibility';
}

export const responsibilityDescriptionSchema = z
  .string()
  .trim()
  .max(500, 'Description must be at most 500 characters')
  .nullable()
  .optional();

export const responsibilityTypeLabelSchema = z
  .string()
  .trim()
  .max(60, 'Type label must be at most 60 characters')
  .nullable()
  .optional();

export const responsibilityCategorySchema = z.enum(RESPONSIBILITY_CATEGORIES);
export const responsibilityScopeSchema = z.enum(RESPONSIBILITY_SCOPES);
export const responsibilityStatusSchema = z.enum(RESPONSIBILITY_STATUSES);
export const responsibilityAssignmentStatusSchema = z.enum(RESPONSIBILITY_ASSIGNMENT_STATUSES);

export const responsibilityIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  responsibilityId: z.string().uuid(),
});

export const responsibilityAssignmentParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  responsibilityId: z.string().uuid(),
  assignmentId: z.string().uuid(),
});

export const createResponsibilitySchema = z
  .object({
    name: responsibilityNameSchema,
    slug: responsibilitySlugSchema.optional(),
    description: responsibilityDescriptionSchema,
    category: responsibilityCategorySchema.default('operational'),
    typeLabel: responsibilityTypeLabelSchema,
    scopeType: responsibilityScopeSchema.default('workspace'),
    scopeId: z.string().uuid().nullable().optional(),
    allowMultipleAssignees: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.scopeType === 'workspace' && data.scopeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['scopeId'],
        message: 'Workspace-scoped responsibilities cannot specify a scopeId',
      });
    }
    if (data.scopeType === 'group' && !data.scopeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['scopeId'],
        message: 'Group-scoped responsibilities require a group scopeId',
      });
    }
    if (data.scopeType === 'project' && !data.scopeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['scopeId'],
        message: 'Project-scoped responsibilities require a project scopeId',
      });
    }
  });

export const updateResponsibilitySchema = z.object({
  name: responsibilityNameSchema.optional(),
  slug: responsibilitySlugSchema.optional(),
  description: responsibilityDescriptionSchema,
  category: responsibilityCategorySchema.optional(),
  typeLabel: responsibilityTypeLabelSchema,
  status: z.enum(['active', 'inactive']).optional(),
  allowMultipleAssignees: z.boolean().optional(),
});

export const listResponsibilitiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  category: responsibilityCategorySchema.optional(),
  scopeType: responsibilityScopeSchema.optional(),
  scopeId: z.string().uuid().optional(),
  status: responsibilityStatusSchema.optional(),
  unassignedOnly: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true')
    .optional(),
  sortBy: z.enum(['name', 'createdAt', 'category']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

const dateRangeRefine = (
  data: { startsAt?: string | null; endsAt?: string | null },
  ctx: z.RefinementCtx,
) => {
  if (data.startsAt && data.endsAt) {
    const startMs = Date.parse(data.startsAt);
    const endMs = Date.parse(data.endsAt);
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs <= startMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endsAt'],
        message: 'End date must be after start date',
      });
    }
  }
};

export const assignResponsibilitySchema = z
  .object({
    membershipId: z.string().uuid(),
    isInCharge: z.boolean().default(false),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(300).nullable().optional(),
  })
  .superRefine(dateRangeRefine);

export const updateResponsibilityAssignmentSchema = z.object({
  isInCharge: z.boolean().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

export const transferResponsibilitySchema = z
  .object({
    targetMembershipId: z.string().uuid(),
    isInCharge: z.boolean().optional(),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(300).nullable().optional(),
  })
  .superRefine(dateRangeRefine);

export const endResponsibilityAssignmentSchema = z.object({
  reason: z.enum(['manual_end', 'revoked']).default('manual_end'),
  notes: z.string().trim().max(300).nullable().optional(),
});

export const listResponsibilityAssignmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  includeHistory: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true')
    .default(false),
});
