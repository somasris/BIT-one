import type { Request, Response } from 'express';
import {
  listChannelsQuerySchema,
  listMessagesQuerySchema,
  searchMessagesQuerySchema,
  type AddChannelMemberInput,
  type AddReactionInput,
  type CreateChannelInput,
  type SendMessageInput,
  type UpdateChannelInput,
  type UpdateMessageInput,
} from '@bitone/shared';
import { subscribeToChannelStream } from './communication.gateway.js';
import { communicationService } from './communication.service.js';

export const communicationController = {
  async listChannels(req: Request, res: Response): Promise<void> {
    const query = listChannelsQuerySchema.parse(req.query);
    const channels = await communicationService.listChannels(req.workspace!, query);
    res.status(200).json({ data: { channels }, requestId: req.requestId });
  },

  async getChannel(req: Request, res: Response): Promise<void> {
    const channel = await communicationService.getChannel(
      req.workspace!,
      req.params.channelId as string,
    );
    res.status(200).json({ data: { channel }, requestId: req.requestId });
  },

  async createChannel(req: Request, res: Response): Promise<void> {
    const channel = await communicationService.createChannel(
      req.workspace!,
      req.body as CreateChannelInput,
      req.requestId,
    );
    res.status(201).json({ data: { channel }, requestId: req.requestId });
  },

  async updateChannel(req: Request, res: Response): Promise<void> {
    const channel = await communicationService.updateChannel(
      req.workspace!,
      req.params.channelId as string,
      req.body as UpdateChannelInput,
      req.requestId,
    );
    res.status(200).json({ data: { channel }, requestId: req.requestId });
  },

  async archiveChannel(req: Request, res: Response): Promise<void> {
    const channel = await communicationService.archiveChannel(
      req.workspace!,
      req.params.channelId as string,
      'archive',
    );
    res.status(200).json({ data: { channel }, requestId: req.requestId });
  },

  async restoreChannel(req: Request, res: Response): Promise<void> {
    const channel = await communicationService.archiveChannel(
      req.workspace!,
      req.params.channelId as string,
      'restore',
    );
    res.status(200).json({ data: { channel }, requestId: req.requestId });
  },

  async listChannelMembers(req: Request, res: Response): Promise<void> {
    const members = await communicationService.listChannelMembers(
      req.workspace!,
      req.params.channelId as string,
    );
    res.status(200).json({ data: { members }, requestId: req.requestId });
  },

  async addChannelMember(req: Request, res: Response): Promise<void> {
    const members = await communicationService.addChannelMember(
      req.workspace!,
      req.params.channelId as string,
      req.body as AddChannelMemberInput,
    );
    res.status(201).json({ data: { members }, requestId: req.requestId });
  },

  async removeChannelMember(req: Request, res: Response): Promise<void> {
    await communicationService.removeChannelMember(
      req.workspace!,
      req.params.channelId as string,
      req.params.membershipId as string,
    );
    res.status(200).json({ data: { message: 'Member removed from channel' }, requestId: req.requestId });
  },

  async listMessages(req: Request, res: Response): Promise<void> {
    const query = listMessagesQuerySchema.parse(req.query);
    const { items, meta } = await communicationService.listMessages(
      req.workspace!,
      req.params.channelId as string,
      query,
    );
    res.status(200).json({ data: items, meta, requestId: req.requestId });
  },

  async sendMessage(req: Request, res: Response): Promise<void> {
    const message = await communicationService.sendMessage(
      req.workspace!,
      req.params.channelId as string,
      req.body as SendMessageInput,
    );
    res.status(201).json({ data: { message }, requestId: req.requestId });
  },

  async updateMessage(req: Request, res: Response): Promise<void> {
    const message = await communicationService.updateMessage(
      req.workspace!,
      req.params.channelId as string,
      req.params.messageId as string,
      req.body as UpdateMessageInput,
    );
    res.status(200).json({ data: { message }, requestId: req.requestId });
  },

  async deleteMessage(req: Request, res: Response): Promise<void> {
    const message = await communicationService.deleteMessage(
      req.workspace!,
      req.params.channelId as string,
      req.params.messageId as string,
    );
    res.status(200).json({ data: { message }, requestId: req.requestId });
  },

  async addReaction(req: Request, res: Response): Promise<void> {
    const reactions = await communicationService.addReaction(
      req.workspace!,
      req.params.channelId as string,
      req.params.messageId as string,
      (req.body as AddReactionInput).emoji,
    );
    res.status(201).json({ data: { reactions }, requestId: req.requestId });
  },

  async removeReaction(req: Request, res: Response): Promise<void> {
    const reactions = await communicationService.removeReaction(
      req.workspace!,
      req.params.channelId as string,
      req.params.messageId as string,
      decodeURIComponent(req.params.emoji as string),
    );
    res.status(200).json({ data: { reactions }, requestId: req.requestId });
  },

  async searchMessages(req: Request, res: Response): Promise<void> {
    const query = searchMessagesQuerySchema.parse(req.query);
    const { items, meta } = await communicationService.searchMessages(req.workspace!, query);
    res.status(200).json({ data: items, meta, requestId: req.requestId });
  },

  async downloadAttachment(req: Request, res: Response): Promise<void> {
    const { fileName, mimeType, buffer } = await communicationService.downloadAttachment(
      req.workspace!,
      req.params.attachmentId as string,
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName.replace(/"/g, '')}"`);
    res.status(200).send(buffer);
  },

  async streamChannelEvents(req: Request, res: Response): Promise<void> {
    const channelId = req.params.channelId as string;
    await communicationService.getChannel(req.workspace!, channelId);
    const unsubscribe = subscribeToChannelStream(
      req.workspace!.workspaceId,
      channelId,
      req.auth!.userId,
      res,
    );
    req.on('close', unsubscribe);
  },
};
