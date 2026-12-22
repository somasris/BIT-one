import type { z } from 'zod';
import type {
  addChannelMemberSchema,
  createChannelSchema,
  listChannelsQuerySchema,
  listMessagesQuerySchema,
  searchMessagesQuerySchema,
  sendMessageSchema,
  updateChannelSchema,
  updateMessageSchema,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  CommunicationChannelDto,
  CommunicationChannelMemberDto,
  CommunicationMessageDto,
  MessageReactionGroupDto,
  PaginationMeta,
} from '@bitone/types';
import { apiRequest, type ApiRequestOptions } from '../../lib/api-client';

async function requestData<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  const res = await apiRequest<ApiSuccessResponse<T>>(path, options);
  return res.data;
}

function toQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export type ListChannelsQuery = Partial<z.input<typeof listChannelsQuerySchema>>;
export type CreateChannelInput = z.input<typeof createChannelSchema>;
export type UpdateChannelInput = z.input<typeof updateChannelSchema>;
export type AddChannelMemberInput = z.input<typeof addChannelMemberSchema>;
export type ListMessagesQuery = Partial<z.input<typeof listMessagesQuerySchema>>;
export type SendMessageInput = z.input<typeof sendMessageSchema>;
export type UpdateMessageInput = z.input<typeof updateMessageSchema>;
export type SearchMessagesQuery = z.input<typeof searchMessagesQuerySchema>;

export const communicationApi = {
  async listChannels(
    workspaceId: string,
    query: ListChannelsQuery = {},
  ): Promise<CommunicationChannelDto[]> {
    const qs = toQueryString({
      scopeType: query.scopeType,
      groupId: query.groupId,
      projectId: query.projectId,
      includeArchived: query.includeArchived,
      q: query.q,
    });
    const data = await requestData<{ channels: CommunicationChannelDto[] }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels${qs}`,
    );
    return data.channels;
  },

  async createChannel(
    workspaceId: string,
    input: CreateChannelInput,
  ): Promise<CommunicationChannelDto> {
    const data = await requestData<{ channel: CommunicationChannelDto }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels`,
      { method: 'POST', body: input },
    );
    return data.channel;
  },

  async updateChannel(
    workspaceId: string,
    channelId: string,
    input: UpdateChannelInput,
  ): Promise<CommunicationChannelDto> {
    const data = await requestData<{ channel: CommunicationChannelDto }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}`,
      { method: 'PATCH', body: input },
    );
    return data.channel;
  },

  async archiveChannel(workspaceId: string, channelId: string): Promise<CommunicationChannelDto> {
    const data = await requestData<{ channel: CommunicationChannelDto }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/archive`,
      { method: 'POST' },
    );
    return data.channel;
  },

  async listChannelMembers(
    workspaceId: string,
    channelId: string,
  ): Promise<CommunicationChannelMemberDto[]> {
    const data = await requestData<{ members: CommunicationChannelMemberDto[] }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/members`,
    );
    return data.members;
  },

  async addChannelMember(
    workspaceId: string,
    channelId: string,
    input: AddChannelMemberInput,
  ): Promise<CommunicationChannelMemberDto[]> {
    const data = await requestData<{ members: CommunicationChannelMemberDto[] }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/members`,
      { method: 'POST', body: input },
    );
    return data.members;
  },

  removeChannelMember(
    workspaceId: string,
    channelId: string,
    membershipId: string,
  ): Promise<{ message: string }> {
    return requestData<{ message: string }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/members/${membershipId}`,
      { method: 'DELETE' },
    );
  },

  listMessages(
    workspaceId: string,
    channelId: string,
    query: ListMessagesQuery = {},
  ): Promise<{ items: CommunicationMessageDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      parentMessageId: query.parentMessageId,
    });
    return apiRequest<{ data: CommunicationMessageDto[]; meta: PaginationMeta }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/messages${qs}`,
    ).then((res) => ({ items: res.data, meta: res.meta }));
  },

  async sendMessage(
    workspaceId: string,
    channelId: string,
    input: SendMessageInput,
  ): Promise<CommunicationMessageDto> {
    const data = await requestData<{ message: CommunicationMessageDto }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/messages`,
      { method: 'POST', body: input },
    );
    return data.message;
  },

  async updateMessage(
    workspaceId: string,
    channelId: string,
    messageId: string,
    input: UpdateMessageInput,
  ): Promise<CommunicationMessageDto> {
    const data = await requestData<{ message: CommunicationMessageDto }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/messages/${messageId}`,
      { method: 'PATCH', body: input },
    );
    return data.message;
  },

  async deleteMessage(
    workspaceId: string,
    channelId: string,
    messageId: string,
  ): Promise<CommunicationMessageDto> {
    const data = await requestData<{ message: CommunicationMessageDto }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/messages/${messageId}`,
      { method: 'DELETE' },
    );
    return data.message;
  },

  async addReaction(
    workspaceId: string,
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<MessageReactionGroupDto[]> {
    const data = await requestData<{ reactions: MessageReactionGroupDto[] }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/messages/${messageId}/reactions`,
      { method: 'POST', body: { emoji } },
    );
    return data.reactions;
  },

  async removeReaction(
    workspaceId: string,
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<MessageReactionGroupDto[]> {
    const data = await requestData<{ reactions: MessageReactionGroupDto[] }>(
      `/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`,
      { method: 'DELETE' },
    );
    return data.reactions;
  },

  searchMessages(
    workspaceId: string,
    query: SearchMessagesQuery,
  ): Promise<{ items: CommunicationMessageDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      q: query.q,
      channelId: query.channelId,
      page: query.page,
      limit: query.limit,
    });
    return apiRequest<{ data: CommunicationMessageDto[]; meta: PaginationMeta }>(
      `/api/v1/workspaces/${workspaceId}/communication/search${qs}`,
    ).then((res) => ({ items: res.data, meta: res.meta }));
  },
};
