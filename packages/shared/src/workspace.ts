import { z } from 'zod';

export const WORKSPACE_STATUSES = ['active', 'inactive', 'archived'] as const;
export const MEMBERSHIP_STATUSES = ['active', 'suspended', 'left', 'removed'] as const;
export const INVITATION_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'revoked',
  'expired',
] as const;

export const WORKSPACE_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeWorkspaceSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const workspaceSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Workspace slug must be at least 2 characters')
  .max(64, 'Workspace slug must be at most 64 characters')
  .regex(
    WORKSPACE_SLUG_REGEX,
    'Workspace slug may only contain lowercase letters, numbers, and single hyphens',
  );

export const workspaceIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
});

export const workspaceMembershipParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  membershipId: z.string().uuid(),
});

export const workspaceInvitationParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  invitationId: z.string().uuid(),
});

export const invitationTokenParamSchema = z.object({
  token: z.string().trim().min(16, 'Invalid invitation token').max(256),
});

export const createWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(100),
    slug: workspaceSlugSchema.optional(),
    description: z.string().trim().max(500).nullable().optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    slug: workspaceSlugSchema.optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.name !== undefined || data.slug !== undefined || data.description !== undefined,
    { message: 'At least one workspace field must be provided' },
  );

export const updateWorkspaceSettingsSchema = z
  .object({
    timezone: z.string().trim().min(1).max(64).optional(),
    defaultMemberRoleKey: z.string().trim().min(2).max(64).optional(),
    allowMemberInvites: z.boolean().optional(),
    metadata: z.record(z.unknown()).nullable().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.timezone !== undefined ||
      data.defaultMemberRoleKey !== undefined ||
      data.allowMemberInvites !== undefined ||
      data.metadata !== undefined,
    { message: 'At least one settings field must be provided' },
  );

export const listWorkspacesQuerySchema = z.object({
  includeInactive: z.coerce.boolean().optional().default(false),
  includeAll: z.coerce.boolean().optional().default(false),
});

export const switchWorkspaceSchema = z
  .object({
    workspaceId: z.string().uuid(),
  })
  .strict();

export const addWorkspaceMemberSchema = z
  .object({
    userId: z.string().uuid(),
    roleId: z.string().uuid().optional(),
  })
  .strict();

export const updateWorkspaceMembershipSchema = z
  .object({
    status: z.enum(['active', 'suspended']),
  })
  .strict();

export const createWorkspaceInvitationSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    roleId: z.string().uuid().optional(),
    expiresInDays: z.coerce.number().int().min(1).max(30).optional().default(7),
  })
  .strict();

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
export type UpdateWorkspaceSettingsInput = z.infer<typeof updateWorkspaceSettingsSchema>;
export type ListWorkspacesQuery = z.infer<typeof listWorkspacesQuerySchema>;
export type SwitchWorkspaceInput = z.infer<typeof switchWorkspaceSchema>;
export type AddWorkspaceMemberInput = z.infer<typeof addWorkspaceMemberSchema>;
export type UpdateWorkspaceMembershipInput = z.infer<typeof updateWorkspaceMembershipSchema>;
export type CreateWorkspaceInvitationInput = z.infer<typeof createWorkspaceInvitationSchema>;
