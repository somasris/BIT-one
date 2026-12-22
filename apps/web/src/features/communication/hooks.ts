import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { webEnv } from '../../config/env';
import {
  communicationApi,
  type AddChannelMemberInput,
  type CreateChannelInput,
  type ListChannelsQuery,
  type ListMessagesQuery,
  type SearchMessagesQuery,
  type SendMessageInput,
  type UpdateChannelInput,
  type UpdateMessageInput,
} from './api';

export function useChannelsQuery(workspaceId: string, query: ListChannelsQuery = {}) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'communication', 'channels', query],
    queryFn: () => communicationApi.listChannels(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useChannelMembersQuery(
  workspaceId: string,
  channelId: string,
  enabled = true,
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'communication', 'members', channelId],
    queryFn: () => communicationApi.listChannelMembers(workspaceId, channelId),
    enabled: Boolean(workspaceId && channelId && enabled),
  });
}

export function useChannelMessagesQuery(
  workspaceId: string,
  channelId: string,
  query: ListMessagesQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'communication', 'messages', channelId, query],
    queryFn: () => communicationApi.listMessages(workspaceId, channelId, query),
    enabled: Boolean(workspaceId && channelId),
  });
}

export function useSearchMessagesQuery(
  workspaceId: string,
  query: SearchMessagesQuery,
  enabled = true,
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'communication', 'search', query],
    queryFn: () => communicationApi.searchMessages(workspaceId, query),
    enabled: Boolean(workspaceId && query.q.trim().length > 0 && enabled),
  });
}

export function useChannelRealtime(workspaceId: string, channelId: string) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!workspaceId || !channelId || typeof EventSource === 'undefined') return;
    const url = `${webEnv.VITE_API_URL}/api/v1/workspaces/${workspaceId}/communication/channels/${channelId}/stream`;
    const es = new EventSource(url, { withCredentials: true });

    const invalidateMessages = () => {
      void qc.invalidateQueries({
        queryKey: ['workspace', workspaceId, 'communication', 'messages', channelId],
      });
      void qc.invalidateQueries({
        queryKey: ['workspace', workspaceId, 'communication', 'channels'],
      });
    };

    es.addEventListener('message:created', invalidateMessages);
    es.addEventListener('message:updated', invalidateMessages);
    es.addEventListener('message:deleted', invalidateMessages);
    es.addEventListener('reaction:updated', invalidateMessages);
    es.addEventListener('channel:updated', invalidateMessages);

    return () => {
      es.close();
    };
  }, [workspaceId, channelId, qc]);
}

export function useCreateChannelMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateChannelInput) => communicationApi.createChannel(workspaceId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'communication', 'channels'] });
    },
  });
}

export function useUpdateChannelMutation(workspaceId: string, channelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateChannelInput) =>
      communicationApi.updateChannel(workspaceId, channelId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'communication', 'channels'] });
    },
  });
}

export function useArchiveChannelMutation(workspaceId: string, channelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => communicationApi.archiveChannel(workspaceId, channelId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'communication', 'channels'] });
    },
  });
}

export function useChannelMemberMutations(workspaceId: string, channelId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({
      queryKey: ['workspace', workspaceId, 'communication', 'members', channelId],
    });
  };
  return {
    add: useMutation({
      mutationFn: (input: AddChannelMemberInput) =>
        communicationApi.addChannelMember(workspaceId, channelId, input),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (membershipId: string) =>
        communicationApi.removeChannelMember(workspaceId, channelId, membershipId),
      onSuccess: invalidate,
    }),
  };
}

export function useSendMessageMutation(workspaceId: string, channelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SendMessageInput) =>
      communicationApi.sendMessage(workspaceId, channelId, input),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ['workspace', workspaceId, 'communication', 'messages', channelId],
      });
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'communication', 'channels'] });
    },
  });
}

export function useUpdateMessageMutation(workspaceId: string, channelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, input }: { messageId: string; input: UpdateMessageInput }) =>
      communicationApi.updateMessage(workspaceId, channelId, messageId, input),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ['workspace', workspaceId, 'communication', 'messages', channelId],
      });
    },
  });
}

export function useDeleteMessageMutation(workspaceId: string, channelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) =>
      communicationApi.deleteMessage(workspaceId, channelId, messageId),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ['workspace', workspaceId, 'communication', 'messages', channelId],
      });
    },
  });
}

export function useReactionMutations(workspaceId: string, channelId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({
      queryKey: ['workspace', workspaceId, 'communication', 'messages', channelId],
    });
  };
  return {
    add: useMutation({
      mutationFn: ({ messageId, emoji }: { messageId: string; emoji: string }) =>
        communicationApi.addReaction(workspaceId, channelId, messageId, emoji),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: ({ messageId, emoji }: { messageId: string; emoji: string }) =>
        communicationApi.removeReaction(workspaceId, channelId, messageId, emoji),
      onSuccess: invalidate,
    }),
  };
}
