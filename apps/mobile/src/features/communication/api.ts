import type { z } from 'zod';
import type {
  createChannelSchema,
  listChannelsQuerySchema,
  listMessagesQuerySchema,
  searchMessagesQuerySchema,
  sendMessageSchema,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  CommunicationChannelDto,
  CommunicationMessageDto,
  MessageReactionGroupDto,
  PaginationMeta,
} from '@bitone/types';
import { apiRequest } from '../../lib/api-client';

async function requestData<T>(path: string, options?: Parameters<typeof apiRequest>[1]): Promise<T> {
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
export type ListMessagesQuery = Partial<z.input<typeof listMessagesQuerySchema>>;
export type SendMessageInput = z.input<typeof sendMessageSchema>;
export type SearchMessagesQuery = z.input<typeof searchMessagesQuerySchema>;

export const mobileCommunicationApi = {
  async listChannels(
    workspaceId: string,
    query: ListChannelsQuery = {},
  ): Promise<CommunicationChannelDto[]> {
    const qs = toQueryString({ includeArchived: query.includeArchived });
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

  searchMessages(
    workspaceId: string,
    query: SearchMessagesQuery,
  ): Promise<{ items: CommunicationMessageDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({ q: query.q, page: query.page, limit: query.limit });
    return apiRequest<{ data: CommunicationMessageDto[]; meta: PaginationMeta }>(
      `/api/v1/workspaces/${workspaceId}/communication/search${qs}`,
    ).then((res) => ({ items: res.data, meta: res.meta }));
  },
};
