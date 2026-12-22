import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  createPaginationMeta,
  MAX_ATTACHMENT_SIZE_BYTES,
  normalizeChannelSlug,
  type AddChannelMemberInput,
  type CreateChannelInput,
  type ListChannelsQuery,
  type ListMessagesQuery,
  type SearchMessagesQuery,
  type SendMessageInput,
  type UpdateChannelInput,
  type UpdateMessageInput,
} from '@bitone/shared';
import type {
  CommunicationChannelDto,
  CommunicationChannelMemberDto,
  CommunicationChannelMemberRole,
  CommunicationMessageDto,
  GroupMemberRole,
  MessageReactionGroupDto,
  PaginationMeta,
  ProjectMemberRole,
  WorkspaceContext,
} from '@bitone/types';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { evaluatePermissions, hasPermission } from '../rbac/permission-evaluator.js';
import { rbacRepository } from '../rbac/rbac.repository.js';
import {
  communicationAccessPolicy,
  type ChannelAccessSubject,
} from './communication-access.policy.js';
import { emitToChannel, evictUserFromChannelRoom } from './communication.gateway.js';
import {
  communicationRepository,
  type ChannelWithMeta,
  type MessageWithMeta,
} from './communication.repository.js';

const ATTACHMENTS_ROOT = resolve(process.cwd(), 'uploads', 'communication');

function toChannelSubject(c: ChannelWithMeta | null): ChannelAccessSubject | null {
  if (!c) return null;
  return {
    scopeType: c.scopeType,
    visibility: c.visibility,
    channelArchivedAt: c.archivedAt,
    myChannelRole: (c.members[0]?.role as CommunicationChannelMemberRole | undefined) ?? null,
    groupVisibility: c.group?.visibility ?? null,
    groupStatus: c.group?.status ?? null,
    myGroupRole: (c.group?.memberships[0]?.role as GroupMemberRole | undefined) ?? null,
    projectVisibility: c.project?.visibility ?? null,
    projectArchivedAt: c.project?.archivedAt ?? null,
    myProjectRole: (c.project?.memberships[0]?.role as ProjectMemberRole | undefined) ?? null,
  };
}

function mapChannelDto(c: ChannelWithMeta, unreadCount = 0): CommunicationChannelDto {
  const myRole = (c.members[0]?.role as CommunicationChannelMemberRole | undefined) ?? null;
  return {
    id: c.id,
    workspaceId: c.workspaceId,
    scopeType: c.scopeType,
    groupId: c.groupId,
    groupName: c.group?.name ?? null,
    projectId: c.projectId,
    projectName: c.project?.name ?? null,
    name: c.name,
    slug: c.slug,
    description: c.description,
    visibility: c.visibility,
    isDefault: c.isDefault,
    isArchived: c.archivedAt !== null,
    archivedAt: c.archivedAt ? c.archivedAt.toISOString() : null,
    myChannelRole: myRole,
    memberCount: c._count.members,
    messageCount: c._count.messages,
    unreadCount,
    lastMessageAt: c.messages[0]?.createdAt ? c.messages[0].createdAt.toISOString() : null,
    createdByUserId: c.createdByUserId,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

function groupReactions(
  reactions: MessageWithMeta['reactions'],
  callerMembershipId: string,
): MessageReactionGroupDto[] {
  const map = new Map<string, MessageReactionGroupDto>();
  for (const r of reactions) {
    const existing = map.get(r.emoji) ?? {
      emoji: r.emoji,
      count: 0,
      reactedByMe: false,
      users: [],
    };
    existing.count += 1;
    if (r.membershipId === callerMembershipId) {
      existing.reactedByMe = true;
    }
    existing.users.push({
      membershipId: r.membershipId,
      displayName: r.workspaceMembership.user.displayName,
    });
    map.set(r.emoji, existing);
  }
  return Array.from(map.values());
}

function mapMessageDto(m: MessageWithMeta, callerMembershipId: string): CommunicationMessageDto {
  const isDeleted = m.deletedAt !== null;
  return {
    id: m.id,
    workspaceId: m.workspaceId,
    channelId: m.channelId,
    parentMessageId: m.parentMessageId,
    senderMembershipId: m.senderMembershipId,
    senderDisplayName: m.senderMembership?.user.displayName ?? 'Deleted Member',
    senderEmail: m.senderMembership?.user.email ?? null,
    body: isDeleted ? '[Message deleted]' : m.body,
    isEdited: m.editedAt !== null && !isDeleted,
    editedAt: m.editedAt ? m.editedAt.toISOString() : null,
    isDeleted,
    deletedAt: m.deletedAt ? m.deletedAt.toISOString() : null,
    replyCount: m._count.replies,
    reactions: isDeleted ? [] : groupReactions(m.reactions, callerMembershipId),
    mentions: isDeleted
      ? []
      : m.mentions.map((mn) => ({
          membershipId: mn.mentionedMembershipId,
          displayName: mn.mentionedMembership.user.displayName,
        })),
    attachments: isDeleted
      ? []
      : m.attachments.map((a) => ({
          id: a.id,
          fileName: a.fileName,
          mimeType: a.mimeType,
          sizeBytes: a.sizeBytes,
          downloadUrl: `/api/v1/workspaces/${m.workspaceId}/communication/attachments/${a.id}/download`,
          createdAt: a.createdAt.toISOString(),
        })),
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

async function getCommPermissions(
  userId: string,
  workspaceId: string,
  channel?: ChannelWithMeta | null,
) {
  const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(userId);
  const evalResult = evaluatePermissions(userId, assignments, {
    scopeType: channel ? 'channel' : 'workspace',
    scopeId: channel ? channel.id : workspaceId,
    parentScopes: {
      workspace: workspaceId,
      ...(channel?.groupId ? { group: channel.groupId } : {}),
      ...(channel?.projectId ? { project: channel.projectId } : {}),
    },
  });
  return {
    canRead: hasPermission(evalResult, 'communication:read'),
    canCreate: hasPermission(evalResult, 'communication:create'),
    canUpdate: hasPermission(evalResult, 'communication:update'),
    canDelete: hasPermission(evalResult, 'communication:delete'),
    canManageMembers: hasPermission(evalResult, 'communication:manage_members'),
    canManageChannels: hasPermission(evalResult, 'communication:manage_channels'),
  };
}

async function generateUniqueSlug(workspaceId: string, name: string): Promise<string> {
  const base = normalizeChannelSlug(name);
  let candidate = base;
  let suffix = 2;
  while (true) {
    const existing = await prisma.communicationChannel.findUnique({
      where: { workspaceId_slug: { workspaceId, slug: candidate } },
      select: { id: true },
    });
    if (!existing) return candidate;
    candidate = `${base}-${suffix++}`;
  }
}

export const communicationService = {
  async authorizeSocketChannelJoin(
    userId: string,
    workspaceId: string,
    channelId: string,
  ): Promise<boolean> {
    const membership = await prisma.workspaceMembership.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      select: { id: true, status: true },
    });
    if (!membership || membership.status !== 'active') return false;

    const channel = await communicationRepository.findChannelById(
      workspaceId,
      channelId,
      membership.id,
    );
    if (!channel) return false;
    const perms = await getCommPermissions(userId, workspaceId, channel);
    return communicationAccessPolicy.canViewChannel(toChannelSubject(channel), perms.canRead);
  },

  async listChannels(
    context: WorkspaceContext,
    query: ListChannelsQuery,
  ): Promise<CommunicationChannelDto[]> {
    if (!query.scopeType || query.scopeType === 'workspace') {
      await communicationRepository.ensureDefaultGeneralChannel(
        context.workspaceId,
        context.userId,
      );
    }

    const [channels, perms] = await Promise.all([
      communicationRepository.listWorkspaceChannels(context.workspaceId, context.membershipId, {
        scopeType: query.scopeType,
        groupId: query.groupId,
        projectId: query.projectId,
        includeArchived: query.includeArchived,
        q: query.q,
      }),
      getCommPermissions(context.userId, context.workspaceId),
    ]);

    const visible = channels.filter((c) =>
      communicationAccessPolicy.canViewChannel(toChannelSubject(c), perms.canRead),
    );

    const results: CommunicationChannelDto[] = [];
    for (const c of visible) {
      const lastRead = c.readStates[0]?.lastReadAt;
      const unreadCount = lastRead
        ? await prisma.communicationMessage.count({
            where: {
              workspaceId: context.workspaceId,
              channelId: c.id,
              createdAt: { gt: lastRead },
              senderMembershipId: { not: context.membershipId },
            },
          })
        : c._count.messages;
      results.push(mapChannelDto(c, unreadCount));
    }

    return results;
  },

  async getChannel(
    context: WorkspaceContext,
    channelId: string,
  ): Promise<CommunicationChannelDto> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanViewChannel(toChannelSubject(channel), perms.canRead);
    return mapChannelDto(channel!);
  },

  async createChannel(
    context: WorkspaceContext,
    input: CreateChannelInput,
    requestId?: string | null,
  ): Promise<CommunicationChannelDto> {
    const perms = await getCommPermissions(context.userId, context.workspaceId);
    if (!perms.canManageChannels) {
      throw new ForbiddenError('Missing communication:manage_channels permission');
    }

    if (input.scopeType === 'group' && input.groupId) {
      const group = await prisma.group.findFirst({
        where: { id: input.groupId, workspaceId: context.workspaceId },
        include: {
          memberships: { where: { membershipId: context.membershipId }, select: { role: true } },
        },
      });
      if (!group || (group.visibility === 'private' && group.memberships.length === 0)) {
        throw new NotFoundError('Group not found');
      }
      if (group.status === 'archived') {
        throw new ConflictError('Cannot create channels in an archived group');
      }
    }

    if (input.scopeType === 'project' && input.projectId) {
      const project = await prisma.project.findFirst({
        where: { id: input.projectId, workspaceId: context.workspaceId },
        include: {
          memberships: {
            where: { membershipId: context.membershipId, status: 'active' },
            select: { role: true },
          },
        },
      });
      if (!project || (project.visibility === 'private' && project.memberships.length === 0)) {
        throw new NotFoundError('Project not found');
      }
      if (project.archivedAt !== null) {
        throw new ConflictError('Cannot create channels in an archived project');
      }
      if (project.memberships[0]?.role === 'viewer') {
        throw new ForbiddenError('Project viewers cannot create channels');
      }
    }

    const slug = await generateUniqueSlug(context.workspaceId, input.name);
    const uniqueMemberIds = Array.from(
      new Set([context.membershipId, ...(input.memberMembershipIds ?? [])]),
    );

    if (uniqueMemberIds.length > 1) {
      const activeMembers = await prisma.workspaceMembership.findMany({
        where: {
          workspaceId: context.workspaceId,
          id: { in: uniqueMemberIds },
          status: 'active',
        },
        select: { id: true },
      });
      if (activeMembers.length !== uniqueMemberIds.length) {
        throw new BadRequestError('All channel members must be active workspace members');
      }
    }

    const createdId = await prisma.$transaction(async (tx) => {
      const channel = await tx.communicationChannel.create({
        data: {
          workspaceId: context.workspaceId,
          scopeType: input.scopeType,
          groupId: input.scopeType === 'group' ? (input.groupId ?? null) : null,
          projectId: input.scopeType === 'project' ? (input.projectId ?? null) : null,
          name: input.name,
          slug,
          description: input.description ?? null,
          visibility: input.visibility,
          createdByUserId: context.userId,
        },
      });

      await tx.communicationChannelMember.createMany({
        data: uniqueMemberIds.map((membershipId) => ({
          workspaceId: context.workspaceId,
          channelId: channel.id,
          membershipId,
          role: membershipId === context.membershipId ? 'moderator' : 'member',
          status: 'active',
          addedByMembershipId: context.membershipId,
        })),
      });

      return channel.id;
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'communication.channel_created',
      targetType: 'communication_channel',
      targetId: createdId,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      metadata: { scopeType: input.scopeType, visibility: input.visibility },
      requestId: requestId ?? null,
    });

    return this.getChannel(context, createdId);
  },

  async updateChannel(
    context: WorkspaceContext,
    channelId: string,
    input: UpdateChannelInput,
    requestId?: string | null,
  ): Promise<CommunicationChannelDto> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    const subject = toChannelSubject(channel);
    communicationAccessPolicy.assertCanManageChannel(subject, perms.canManageChannels);
    communicationAccessPolicy.assertSpaceMutable(subject!, 'update channel');

    await prisma.communicationChannel.update({
      where: { id: channel!.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
      },
    });

    await rbacRepository.createAuditLog({
      actorUserId: context.userId,
      action: 'communication.channel_updated',
      targetType: 'communication_channel',
      targetId: channel!.id,
      scopeType: 'workspace',
      scopeId: context.workspaceId,
      outcome: 'mutated',
      requestId: requestId ?? null,
    });

    const dto = await this.getChannel(context, channel!.id);
    emitToChannel(context.workspaceId, channel!.id, 'channel:updated', { channel: dto });
    return dto;
  },

  async archiveChannel(
    context: WorkspaceContext,
    channelId: string,
    mode: 'archive' | 'restore',
  ): Promise<CommunicationChannelDto> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanManageChannel(
      toChannelSubject(channel),
      perms.canManageChannels,
    );
    if (channel!.isDefault && mode === 'archive') {
      throw new ConflictError('Cannot archive the default workspace channel');
    }

    await prisma.communicationChannel.update({
      where: { id: channel!.id },
      data: { archivedAt: mode === 'archive' ? new Date() : null },
    });

    const dto = await this.getChannel(context, channel!.id);
    emitToChannel(context.workspaceId, channel!.id, 'channel:updated', { channel: dto });
    return dto;
  },

  async listChannelMembers(
    context: WorkspaceContext,
    channelId: string,
  ): Promise<CommunicationChannelMemberDto[]> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanViewChannel(toChannelSubject(channel), perms.canRead);

    const rows = await communicationRepository.listChannelMembers(context.workspaceId, channelId);
    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      channelId: r.channelId,
      membershipId: r.membershipId,
      userId: r.workspaceMembership.user.id,
      displayName: r.workspaceMembership.user.displayName,
      email: r.workspaceMembership.user.email,
      role: r.role,
      status: r.status,
      joinedAt: r.joinedAt.toISOString(),
    }));
  },

  async addChannelMember(
    context: WorkspaceContext,
    channelId: string,
    input: AddChannelMemberInput,
  ): Promise<CommunicationChannelMemberDto[]> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanManageMembers(
      toChannelSubject(channel),
      perms.canManageMembers,
    );

    const targetMember = await prisma.workspaceMembership.findFirst({
      where: { id: input.membershipId, workspaceId: context.workspaceId, status: 'active' },
      select: { id: true },
    });
    if (!targetMember) {
      throw new NotFoundError('Active workspace member not found');
    }

    const existing = await prisma.communicationChannelMember.findFirst({
      where: {
        workspaceId: context.workspaceId,
        channelId,
        membershipId: input.membershipId,
        status: 'active',
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError('Member is already in this channel');
    }

    await prisma.communicationChannelMember.create({
      data: {
        workspaceId: context.workspaceId,
        channelId,
        membershipId: input.membershipId,
        role: input.role,
        status: 'active',
        addedByMembershipId: context.membershipId,
      },
    });

    return this.listChannelMembers(context, channelId);
  },

  async removeChannelMember(
    context: WorkspaceContext,
    channelId: string,
    targetMembershipId: string,
  ): Promise<void> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanManageMembers(
      toChannelSubject(channel),
      perms.canManageMembers,
    );

    const existing = await prisma.communicationChannelMember.findFirst({
      where: {
        workspaceId: context.workspaceId,
        channelId,
        membershipId: targetMembershipId,
        status: 'active',
      },
      include: { workspaceMembership: { select: { userId: true } } },
    });
    if (!existing) {
      throw new NotFoundError('Channel member not found');
    }

    await prisma.communicationChannelMember.update({
      where: { id: existing.id },
      data: { status: 'removed', removedAt: new Date() },
    });

    await evictUserFromChannelRoom(
      context.workspaceId,
      channelId,
      existing.workspaceMembership.userId,
    );
  },

  async listMessages(
    context: WorkspaceContext,
    channelId: string,
    query: ListMessagesQuery,
  ): Promise<{ items: CommunicationMessageDto[]; meta: PaginationMeta }> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanViewChannel(toChannelSubject(channel), perms.canRead);

    // Mark channel read state
    await prisma.channelReadState.upsert({
      where: {
        workspaceId_channelId_membershipId: {
          workspaceId: context.workspaceId,
          channelId,
          membershipId: context.membershipId,
        },
      },
      update: { lastReadAt: new Date() },
      create: {
        workspaceId: context.workspaceId,
        channelId,
        membershipId: context.membershipId,
        lastReadAt: new Date(),
      },
    });

    const { total, items } = await communicationRepository.listMessages(
      context.workspaceId,
      channelId,
      query.page,
      query.limit,
      query.parentMessageId,
    );

    return {
      items: items.map((m) => mapMessageDto(m, context.membershipId)),
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async sendMessage(
    context: WorkspaceContext,
    channelId: string,
    input: SendMessageInput,
  ): Promise<CommunicationMessageDto> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanSendOrReact(toChannelSubject(channel), perms.canCreate);

    if (input.parentMessageId) {
      const parent = await prisma.communicationMessage.findFirst({
        where: {
          id: input.parentMessageId,
          workspaceId: context.workspaceId,
          channelId,
        },
        select: { id: true, parentMessageId: true },
      });
      if (!parent) {
        throw new NotFoundError('Parent message not found in this channel');
      }
      if (parent.parentMessageId !== null) {
        throw new BadRequestError('Replies cannot be nested deeper than one thread level');
      }
    }

    // Validate mentions belong to workspace & can access the channel
    const uniqueMentions = Array.from(new Set(input.mentionedMembershipIds ?? []));
    if (uniqueMentions.length > 0) {
      const validMentions = await prisma.workspaceMembership.findMany({
        where: { workspaceId: context.workspaceId, id: { in: uniqueMentions }, status: 'active' },
        select: { id: true },
      });
      if (validMentions.length !== uniqueMentions.length) {
        throw new BadRequestError('All mentioned users must be active workspace members');
      }
      if (channel!.visibility === 'private') {
        const chMembers = await prisma.communicationChannelMember.findMany({
          where: {
            workspaceId: context.workspaceId,
            channelId,
            membershipId: { in: uniqueMentions },
            status: 'active',
          },
          select: { membershipId: true },
        });
        if (chMembers.length !== uniqueMentions.length) {
          throw new BadRequestError('Mentioned users must have access to this private channel');
        }
      }
    }

    // Validate and decode attachments before DB transaction
    const decodedAttachments: Array<{
      id: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      storageKey: string;
      buffer: Buffer;
    }> = [];

    for (const att of input.attachments ?? []) {
      const buffer = Buffer.from(att.contentBase64, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_ATTACHMENT_SIZE_BYTES) {
        throw new BadRequestError('Attachment size must be between 1 byte and 5 MB');
      }
      const attId = randomUUID();
      const storageKey = join(context.workspaceId, attId);
      decodedAttachments.push({
        id: attId,
        fileName: att.fileName,
        mimeType: att.mimeType,
        sizeBytes: buffer.length,
        storageKey,
        buffer,
      });
    }

    if (decodedAttachments.length > 0) {
      await mkdir(join(ATTACHMENTS_ROOT, context.workspaceId), { recursive: true });
      for (const att of decodedAttachments) {
        await writeFile(join(ATTACHMENTS_ROOT, att.storageKey), att.buffer);
      }
    }

    const messageId = await prisma.$transaction(async (tx) => {
      const msg = await tx.communicationMessage.create({
        data: {
          workspaceId: context.workspaceId,
          channelId,
          parentMessageId: input.parentMessageId ?? null,
          senderMembershipId: context.membershipId,
          body: input.body,
        },
      });

      if (uniqueMentions.length > 0) {
        await tx.messageMention.createMany({
          data: uniqueMentions.map((mentionedMembershipId) => ({
            workspaceId: context.workspaceId,
            messageId: msg.id,
            mentionedMembershipId,
          })),
        });
      }

      if (decodedAttachments.length > 0) {
        await tx.messageAttachment.createMany({
          data: decodedAttachments.map((a) => ({
            id: a.id,
            workspaceId: context.workspaceId,
            channelId,
            messageId: msg.id,
            uploadedByMembershipId: context.membershipId,
            fileName: a.fileName,
            mimeType: a.mimeType,
            sizeBytes: a.sizeBytes,
            storageKey: a.storageKey,
          })),
        });
      }

      return msg.id;
    });

    const full = await communicationRepository.findMessageById(
      context.workspaceId,
      channelId,
      messageId,
    );
    const dto = mapMessageDto(full!, context.membershipId);
    emitToChannel(context.workspaceId, channelId, 'message:created', { channelId, message: dto });
    return dto;
  },

  async updateMessage(
    context: WorkspaceContext,
    channelId: string,
    messageId: string,
    input: UpdateMessageInput,
  ): Promise<CommunicationMessageDto> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const existing = await communicationRepository.findMessageById(
      context.workspaceId,
      channelId,
      messageId,
    );
    if (!existing) {
      throw new NotFoundError('Message not found');
    }
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanEditMessage(
      toChannelSubject(channel),
      existing.senderMembershipId,
      context.membershipId,
      existing.deletedAt,
      perms.canUpdate,
    );

    await prisma.communicationMessage.update({
      where: { id: existing.id },
      data: { body: input.body, editedAt: new Date() },
    });

    const updated = await communicationRepository.findMessageById(
      context.workspaceId,
      channelId,
      messageId,
    );
    const dto = mapMessageDto(updated!, context.membershipId);
    emitToChannel(context.workspaceId, channelId, 'message:updated', { channelId, message: dto });
    return dto;
  },

  async deleteMessage(
    context: WorkspaceContext,
    channelId: string,
    messageId: string,
  ): Promise<CommunicationMessageDto> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const existing = await communicationRepository.findMessageById(
      context.workspaceId,
      channelId,
      messageId,
    );
    if (!existing) {
      throw new NotFoundError('Message not found');
    }
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanDeleteMessage(
      toChannelSubject(channel),
      existing.senderMembershipId,
      context.membershipId,
      existing.deletedAt,
      perms.canDelete,
    );

    await prisma.communicationMessage.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), body: '[Message deleted]' },
    });

    const updated = await communicationRepository.findMessageById(
      context.workspaceId,
      channelId,
      messageId,
    );
    const dto = mapMessageDto(updated!, context.membershipId);
    emitToChannel(context.workspaceId, channelId, 'message:deleted', {
      channelId,
      messageId,
      message: dto,
    });
    return dto;
  },

  async addReaction(
    context: WorkspaceContext,
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<MessageReactionGroupDto[]> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanSendOrReact(toChannelSubject(channel), perms.canCreate);

    const msg = await prisma.communicationMessage.findFirst({
      where: { id: messageId, workspaceId: context.workspaceId, channelId },
      select: { id: true, deletedAt: true },
    });
    if (!msg) {
      throw new NotFoundError('Message not found');
    }
    if (msg.deletedAt !== null) {
      throw new ConflictError('Cannot react to a deleted message');
    }

    try {
      await prisma.messageReaction.create({
        data: {
          workspaceId: context.workspaceId,
          messageId,
          membershipId: context.membershipId,
          emoji,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('You have already added this reaction');
      }
      throw err;
    }

    const updated = await communicationRepository.findMessageById(
      context.workspaceId,
      channelId,
      messageId,
    );
    const reactions = groupReactions(updated!.reactions, context.membershipId);
    emitToChannel(context.workspaceId, channelId, 'reaction:updated', {
      channelId,
      messageId,
      reactions,
    });
    return reactions;
  },

  async removeReaction(
    context: WorkspaceContext,
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<MessageReactionGroupDto[]> {
    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanSendOrReact(toChannelSubject(channel), perms.canCreate);

    await prisma.messageReaction.deleteMany({
      where: {
        workspaceId: context.workspaceId,
        messageId,
        membershipId: context.membershipId,
        emoji,
      },
    });

    const updated = await communicationRepository.findMessageById(
      context.workspaceId,
      channelId,
      messageId,
    );
    const reactions = updated ? groupReactions(updated.reactions, context.membershipId) : [];
    emitToChannel(context.workspaceId, channelId, 'reaction:updated', {
      channelId,
      messageId,
      reactions,
    });
    return reactions;
  },

  async searchMessages(
    context: WorkspaceContext,
    query: SearchMessagesQuery,
  ): Promise<{ items: CommunicationMessageDto[]; meta: PaginationMeta }> {
    const [channels, perms] = await Promise.all([
      communicationRepository.listWorkspaceChannels(context.workspaceId, context.membershipId, {
        includeArchived: true,
      }),
      getCommPermissions(context.userId, context.workspaceId),
    ]);

    const accessibleIds = channels
      .filter((c) =>
        communicationAccessPolicy.canViewChannel(toChannelSubject(c), perms.canRead),
      )
      .map((c) => c.id);

    const targetIds = query.channelId
      ? accessibleIds.filter((id) => id === query.channelId)
      : accessibleIds;

    const { total, items } = await communicationRepository.searchMessages(
      context.workspaceId,
      targetIds,
      query.q,
      query.page,
      query.limit,
    );

    return {
      items: items.map((m) => mapMessageDto(m, context.membershipId)),
      meta: createPaginationMeta(query.page, query.limit, total),
    };
  },

  async downloadAttachment(
    context: WorkspaceContext,
    attachmentId: string,
  ): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const attachment = await prisma.messageAttachment.findFirst({
      where: { id: attachmentId, workspaceId: context.workspaceId },
    });
    if (!attachment) {
      throw new NotFoundError('Attachment not found');
    }

    const channel = await communicationRepository.findChannelById(
      context.workspaceId,
      attachment.channelId,
      context.membershipId,
    );
    const perms = await getCommPermissions(context.userId, context.workspaceId, channel);
    communicationAccessPolicy.assertCanViewChannel(toChannelSubject(channel), perms.canRead);

    const buffer = await readFile(join(ATTACHMENTS_ROOT, attachment.storageKey));
    return {
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      buffer,
    };
  },
};
