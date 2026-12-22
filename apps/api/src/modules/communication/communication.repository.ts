import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

const channelBaseInclude = (callerMembershipId: string) => ({
  group: {
    select: {
      id: true,
      name: true,
      visibility: true,
      status: true,
      memberships: {
        where: { membershipId: callerMembershipId },
        select: { role: true },
      },
    },
  },
  project: {
    select: {
      id: true,
      name: true,
      visibility: true,
      archivedAt: true,
      memberships: {
        where: { membershipId: callerMembershipId, status: 'active' },
        select: { role: true },
      },
    },
  },
  members: {
    where: { membershipId: callerMembershipId, status: 'active' },
    select: { role: true },
  },
  readStates: {
    where: { membershipId: callerMembershipId },
    select: { lastReadAt: true },
  },
  _count: {
    select: {
      members: { where: { status: 'active' } },
      messages: true,
    },
  },
  messages: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: { createdAt: true },
  },
});

export type ChannelWithMeta = Prisma.CommunicationChannelGetPayload<{
  include: ReturnType<typeof channelBaseInclude>;
}>;

const messageInclude = {
  senderMembership: {
    include: {
      user: { select: { displayName: true, email: true } },
    },
  },
  reactions: {
    include: {
      workspaceMembership: {
        include: {
          user: { select: { displayName: true } },
        },
      },
    },
  },
  mentions: {
    include: {
      mentionedMembership: {
        include: {
          user: { select: { displayName: true } },
        },
      },
    },
  },
  attachments: true,
  _count: {
    select: { replies: true },
  },
};

export type MessageWithMeta = Prisma.CommunicationMessageGetPayload<{
  include: typeof messageInclude;
}>;

export const communicationRepository = {
  async findChannelById(
    workspaceId: string,
    channelId: string,
    callerMembershipId: string,
  ): Promise<ChannelWithMeta | null> {
    return prisma.communicationChannel.findFirst({
      where: { id: channelId, workspaceId },
      include: channelBaseInclude(callerMembershipId),
    });
  },

  async listWorkspaceChannels(
    workspaceId: string,
    callerMembershipId: string,
    filters: {
      scopeType?: string;
      groupId?: string;
      projectId?: string;
      includeArchived: boolean;
      q?: string;
    },
  ): Promise<ChannelWithMeta[]> {
    return prisma.communicationChannel.findMany({
      where: {
        workspaceId,
        ...(filters.scopeType ? { scopeType: filters.scopeType } : {}),
        ...(filters.groupId ? { groupId: filters.groupId } : {}),
        ...(filters.projectId ? { projectId: filters.projectId } : {}),
        ...(filters.includeArchived ? {} : { archivedAt: null }),
        ...(filters.q
          ? {
              OR: [
                { name: { contains: filters.q, mode: 'insensitive' } },
                { description: { contains: filters.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: channelBaseInclude(callerMembershipId),
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
  },

  async ensureDefaultGeneralChannel(workspaceId: string, createdByUserId: string): Promise<void> {
    const existing = await prisma.communicationChannel.findFirst({
      where: { workspaceId, scopeType: 'workspace', isDefault: true },
      select: { id: true },
    });
    if (existing) return;

    await prisma.communicationChannel.upsert({
      where: { workspaceId_slug: { workspaceId, slug: 'general' } },
      update: { isDefault: true },
      create: {
        workspaceId,
        scopeType: 'workspace',
        name: 'General',
        slug: 'general',
        description: 'Default workspace-wide channel',
        visibility: 'public',
        isDefault: true,
        createdByUserId,
      },
    });
  },

  async listMessages(
    workspaceId: string,
    channelId: string,
    page: number,
    limit: number,
    parentMessageId?: string,
  ): Promise<{ total: number; items: MessageWithMeta[] }> {
    const where: Prisma.CommunicationMessageWhereInput = {
      workspaceId,
      channelId,
      parentMessageId: parentMessageId ?? null,
    };

    const [total, items] = await Promise.all([
      prisma.communicationMessage.count({ where }),
      prisma.communicationMessage.findMany({
        where,
        include: messageInclude,
        orderBy: { createdAt: parentMessageId ? 'asc' : 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      total,
      items: parentMessageId ? items : items.reverse(),
    };
  },

  async findMessageById(
    workspaceId: string,
    channelId: string,
    messageId: string,
  ): Promise<MessageWithMeta | null> {
    return prisma.communicationMessage.findFirst({
      where: { id: messageId, workspaceId, channelId },
      include: messageInclude,
    });
  },

  async listChannelMembers(workspaceId: string, channelId: string) {
    return prisma.communicationChannelMember.findMany({
      where: { workspaceId, channelId, status: 'active' },
      include: {
        workspaceMembership: {
          include: {
            user: { select: { id: true, displayName: true, email: true } },
          },
        },
      },
      orderBy: [{ joinedAt: 'asc' }],
    });
  },

  async searchMessages(
    workspaceId: string,
    accessibleChannelIds: string[],
    q: string,
    page: number,
    limit: number,
  ): Promise<{ total: number; items: MessageWithMeta[] }> {
    if (accessibleChannelIds.length === 0) {
      return { total: 0, items: [] };
    }
    const where: Prisma.CommunicationMessageWhereInput = {
      workspaceId,
      channelId: { in: accessibleChannelIds },
      deletedAt: null,
      body: { contains: q, mode: 'insensitive' },
    };

    const [total, items] = await Promise.all([
      prisma.communicationMessage.count({ where }),
      prisma.communicationMessage.findMany({
        where,
        include: messageInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return { total, items };
  },
};
