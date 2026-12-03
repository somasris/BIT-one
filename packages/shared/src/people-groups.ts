import { z } from 'zod';
import { MEMBERSHIP_STATUSES } from './workspace.js';

export const GROUP_VISIBILITIES = ['public', 'private'] as const;
export const GROUP_STATUSES = ['active', 'archived'] as const;
export const GROUP_MEMBER_ROLES = ['member', 'leader'] as const;

export const GROUP_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeGroupSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const groupSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Group slug must be at least 2 characters')
  .max(64, 'Group slug must be at most 64 characters')
  .regex(
    GROUP_SLUG_REGEX,
    'Group slug may only contain lowercase letters, numbers, and single hyphens',
  );

export const memberProfileParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  membershipId: z.string().uuid(),
});

export const groupIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  groupId: z.string().uuid(),
});

export const groupMembershipParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  groupId: z.string().uuid(),
  membershipId: z.string().uuid(),
});

export const peopleDirectoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  status: z.enum(MEMBERSHIP_STATUSES).optional(),
  roleId: z.string().uuid().optional(),
  groupId: z.string().uuid().optional(),
  sortBy: z.enum(['displayName', 'joinedAt']).default('displayName'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

const nullableShortText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

export const updateMemberProfileSchema = z
  .object({
    jobTitle: nullableShortText(100),
    department: nullableShortText(100),
    bio: nullableShortText(500),
    location: nullableShortText(100),
  })
  .strict()
  .refine(
    (data) =>
      data.jobTitle !== undefined ||
      data.department !== undefined ||
      data.bio !== undefined ||
      data.location !== undefined,
    { message: 'At least one profile field must be provided' },
  );

export const createGroupSchema = z
  .object({
    name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(100),
    slug: groupSlugSchema.optional(),
    description: nullableShortText(500),
    visibility: z.enum(GROUP_VISIBILITIES).default('public'),
  })
  .strict();

export const updateGroupSchema = z
  .object({
    name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(100).optional(),
    slug: groupSlugSchema.optional(),
    description: nullableShortText(500),
    visibility: z.enum(GROUP_VISIBILITIES).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.name !== undefined ||
      data.slug !== undefined ||
      data.description !== undefined ||
      data.visibility !== undefined,
    { message: 'At least one group field must be provided' },
  );

export const listGroupsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  visibility: z.enum(GROUP_VISIBILITIES).optional(),
  status: z.enum(GROUP_STATUSES).default('active'),
  membership: z.enum(['all', 'mine']).default('all'),
  sortBy: z.enum(['name', 'createdAt', 'memberCount']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const addGroupMemberSchema = z
  .object({
    membershipId: z.string().uuid(),
    role: z.enum(GROUP_MEMBER_ROLES).default('member'),
  })
  .strict();

export const updateGroupMemberRoleSchema = z
  .object({
    role: z.enum(GROUP_MEMBER_ROLES),
  })
  .strict();

export const listGroupMembersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  role: z.enum(GROUP_MEMBER_ROLES).optional(),
});

export type PeopleDirectoryQuery = z.infer<typeof peopleDirectoryQuerySchema>;
export type UpdateMemberProfileInput = z.infer<typeof updateMemberProfileSchema>;
export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type ListGroupsQuery = z.infer<typeof listGroupsQuerySchema>;
export type AddGroupMemberInput = z.infer<typeof addGroupMemberSchema>;
export type UpdateGroupMemberRoleInput = z.infer<typeof updateGroupMemberRoleSchema>;
export type ListGroupMembersQuery = z.infer<typeof listGroupMembersQuerySchema>;
