import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  mobileCommunicationApi,
  type CreateChannelInput,
  type ListChannelsQuery,
  type ListMessagesQuery,
  type SendMessageInput,
} from './api';

export function useMobileChannelsQuery(workspaceId: string, query: ListChannelsQuery = {}) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'communication', 'channels', query],
    queryFn: () => mobileCommunicationApi.listChannels(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMobileChannelMessagesQuery(
  workspaceId: string,
  channelId: string,
  query: ListMessagesQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'communication', 'messages', channelId, query],
    queryFn: () => mobileCommunicationApi.listMessages(workspaceId, channelId, query),
    enabled: Boolean(workspaceId && channelId),
  });
}

export function useMobileChannelRealtime(workspaceId: string, channelId: string) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!workspaceId || !channelId) return;
    const timer = setInterval(() => {
      void qc.invalidateQueries({
        queryKey: ['workspace', workspaceId, 'communication', 'messages', channelId],
      });
      void qc.invalidateQueries({
        queryKey: ['workspace', workspaceId, 'communication', 'channels'],
      });
    }, 5_000);

    return () => {
      clearInterval(timer);
    };
  }, [workspaceId, channelId, qc]);
}

export function useMobileCreateChannelMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateChannelInput) =>
      mobileCommunicationApi.createChannel(workspaceId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'communication', 'channels'] });
    },
  });
}

export function useMobileSendMessageMutation(workspaceId: string, channelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SendMessageInput) =>
      mobileCommunicationApi.sendMessage(workspaceId, channelId, input),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ['workspace', workspaceId, 'communication', 'messages', channelId],
      });
    },
  });
}
