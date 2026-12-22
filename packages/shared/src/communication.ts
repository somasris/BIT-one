import { z } from 'zod';

export const COMMUNICATION_CHANNEL_SCOPE_TYPES = ['workspace', 'group', 'project'] as const;
export const COMMUNICATION_CHANNEL_VISIBILITIES = ['public', 'private'] as const;
export const COMMUNICATION_CHANNEL_MEMBER_ROLES = ['moderator', 'member'] as const;

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
] as const;

export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const CHANNEL_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeChannelSlug(input: string): string {
  const normalized = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
  return normalized.length >= 2 ? normalized : 'channel';
}

export const channelIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  channelId: z.string().uuid(),
});

export const channelMemberParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  channelId: z.string().uuid(),
  membershipId: z.string().uuid(),
});

export const messageIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  channelId: z.string().uuid(),
  messageId: z.string().uuid(),
});

export const reactionParamsSchema = z.object({
  workspaceId: z.string().uuid(),
  channelId: z.string().uuid(),
  messageId: z.string().uuid(),
  emoji: z.string().trim().min(1).max(32),
});

export const attachmentIdParamSchema = z.object({
  workspaceId: z.string().uuid(),
  attachmentId: z.string().uuid(),
});

export const channelNameSchema = z
  .string()
  .trim()
  .min(2, 'Channel name must be at least 2 characters')
  .max(80, 'Channel name must be at most 80 characters');

const nullableDescription = z
  .string()
  .trim()
  .max(500, 'Description must be at most 500 characters')
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

export const createChannelSchema = z
  .object({
    name: channelNameSchema,
    description: nullableDescription,
    scopeType: z.enum(COMMUNICATION_CHANNEL_SCOPE_TYPES).default('workspace'),
    groupId: z.string().uuid().nullable().optional(),
    projectId: z.string().uuid().nullable().optional(),
    visibility: z.enum(COMMUNICATION_CHANNEL_VISIBILITIES).default('public'),
    memberMembershipIds: z.array(z.string().uuid()).max(100).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.scopeType === 'group' && !data.groupId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['groupId'],
        message: 'groupId is required for group-scoped channels',
      });
    }
    if (data.scopeType === 'project' && !data.projectId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['projectId'],
        message: 'projectId is required for project-scoped channels',
      });
    }
    if (data.scopeType === 'workspace' && (data.groupId || data.projectId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'groupId and projectId must not be set for workspace-scoped channels',
      });
    }
  });

export const updateChannelSchema = z
  .object({
    name: channelNameSchema.optional(),
    description: nullableDescription,
    visibility: z.enum(COMMUNICATION_CHANNEL_VISIBILITIES).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.name === undefined &&
      data.description === undefined &&
      data.visibility === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one field must be provided for channel update',
      });
    }
  });

export const listChannelsQuerySchema = z.object({
  scopeType: z.enum(COMMUNICATION_CHANNEL_SCOPE_TYPES).optional(),
  groupId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  includeArchived: z.coerce.boolean().default(false),
  q: z.string().trim().max(100).optional(),
});

export const addChannelMemberSchema = z
  .object({
    membershipId: z.string().uuid(),
    role: z.enum(COMMUNICATION_CHANNEL_MEMBER_ROLES).default('member'),
  })
  .strict();

export const attachmentUploadInputSchema = z
  .object({
    fileName: z
      .string()
      .trim()
      .min(1)
      .max(180)
      .refine((n) => !n.includes('..') && !n.includes('/') && !n.includes('\\'), {
        message: 'Invalid file name',
      }),
    mimeType: z.enum(ALLOWED_ATTACHMENT_MIME_TYPES),
    contentBase64: z.string().min(1).max(7_500_000),
  })
  .strict();

export const sendMessageSchema = z
  .object({
    body: z
      .string()
      .trim()
      .max(4000, 'Message must be at most 4000 characters')
      .default(''),
    parentMessageId: z.string().uuid().nullable().optional(),
    mentionedMembershipIds: z.array(z.string().uuid()).max(30).optional(),
    attachments: z.array(attachmentUploadInputSchema).max(5).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.body && (!data.attachments || data.attachments.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['body'],
        message: 'Message must contain text or at least one attachment',
      });
    }
  });

export const updateMessageSchema = z
  .object({
    body: z.string().trim().min(1, 'Message cannot be empty').max(4000),
    mentionedMembershipIds: z.array(z.string().uuid()).max(30).optional(),
  })
  .strict();

export const listMessagesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  parentMessageId: z.string().uuid().optional(),
});

export const searchMessagesQuerySchema = z.object({
  q: z.string().trim().min(1).max(100),
  channelId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const addReactionSchema = z
  .object({
    emoji: z.string().trim().min(1).max(32),
  })
  .strict();

export type CreateChannelInput = z.infer<typeof createChannelSchema>;
export type UpdateChannelInput = z.infer<typeof updateChannelSchema>;
export type ListChannelsQuery = z.infer<typeof listChannelsQuerySchema>;
export type AddChannelMemberInput = z.infer<typeof addChannelMemberSchema>;
export type AttachmentUploadInput = z.infer<typeof attachmentUploadInputSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type UpdateMessageInput = z.infer<typeof updateMessageSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;
export type SearchMessagesQuery = z.infer<typeof searchMessagesQuerySchema>;
export type AddReactionInput = z.infer<typeof addReactionSchema>;
