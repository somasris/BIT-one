import { Router, type Request } from 'express';
import {
  addChannelMemberSchema,
  addReactionSchema,
  attachmentIdParamSchema,
  channelIdParamSchema,
  channelMemberParamsSchema,
  createChannelSchema,
  listChannelsQuerySchema,
  listMessagesQuerySchema,
  messageIdParamSchema,
  reactionParamsSchema,
  searchMessagesQuerySchema,
  sendMessageSchema,
  updateChannelSchema,
  updateMessageSchema,
  workspaceIdParamSchema,
} from '@bitone/shared';
import { requireAuth } from '../../middleware/require-auth.js';
import { requirePermission } from '../../middleware/require-permission.js';
import { requireWorkspace } from '../../middleware/require-workspace.js';
import { validateRequest } from '../../middleware/validate.js';
import { communicationController } from './communication.controller.js';

const workspaceScopeResolver = (req: Request) => ({
  scopeType: 'workspace' as const,
  scopeId: req.workspace!.workspaceId,
});

export const communicationRouter: Router = Router();

communicationRouter.get(
  '/workspaces/:workspaceId/communication/channels',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: listChannelsQuerySchema }),
  requireWorkspace(),
  requirePermission('communication:read', { scopeResolver: workspaceScopeResolver }),
  communicationController.listChannels,
);

communicationRouter.post(
  '/workspaces/:workspaceId/communication/channels',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: createChannelSchema }),
  requireWorkspace(),
  requirePermission('communication:manage_channels', { scopeResolver: workspaceScopeResolver }),
  communicationController.createChannel,
);

communicationRouter.get(
  '/workspaces/:workspaceId/communication/channels/:channelId',
  requireAuth,
  validateRequest({ params: channelIdParamSchema }),
  requireWorkspace(),
  requirePermission('communication:read', { scopeResolver: workspaceScopeResolver }),
  communicationController.getChannel,
);

communicationRouter.patch(
  '/workspaces/:workspaceId/communication/channels/:channelId',
  requireAuth,
  validateRequest({ params: channelIdParamSchema, body: updateChannelSchema }),
  requireWorkspace(),
  requirePermission('communication:manage_channels', { scopeResolver: workspaceScopeResolver }),
  communicationController.updateChannel,
);

communicationRouter.post(
  '/workspaces/:workspaceId/communication/channels/:channelId/archive',
  requireAuth,
  validateRequest({ params: channelIdParamSchema }),
  requireWorkspace(),
  requirePermission('communication:manage_channels', { scopeResolver: workspaceScopeResolver }),
  communicationController.archiveChannel,
);

communicationRouter.post(
  '/workspaces/:workspaceId/communication/channels/:channelId/restore',
  requireAuth,
  validateRequest({ params: channelIdParamSchema }),
  requireWorkspace(),
  requirePermission('communication:manage_channels', { scopeResolver: workspaceScopeResolver }),
  communicationController.restoreChannel,
);

communicationRouter.get(
  '/workspaces/:workspaceId/communication/channels/:channelId/members',
  requireAuth,
  validateRequest({ params: channelIdParamSchema }),
  requireWorkspace(),
  requirePermission('communication:read', { scopeResolver: workspaceScopeResolver }),
  communicationController.listChannelMembers,
);

communicationRouter.post(
  '/workspaces/:workspaceId/communication/channels/:channelId/members',
  requireAuth,
  validateRequest({ params: channelIdParamSchema, body: addChannelMemberSchema }),
  requireWorkspace(),
  requirePermission('communication:manage_members', { scopeResolver: workspaceScopeResolver }),
  communicationController.addChannelMember,
);

communicationRouter.delete(
  '/workspaces/:workspaceId/communication/channels/:channelId/members/:membershipId',
  requireAuth,
  validateRequest({ params: channelMemberParamsSchema }),
  requireWorkspace(),
  requirePermission('communication:manage_members', { scopeResolver: workspaceScopeResolver }),
  communicationController.removeChannelMember,
);

communicationRouter.get(
  '/workspaces/:workspaceId/communication/channels/:channelId/messages',
  requireAuth,
  validateRequest({ params: channelIdParamSchema, query: listMessagesQuerySchema }),
  requireWorkspace(),
  requirePermission('communication:read', { scopeResolver: workspaceScopeResolver }),
  communicationController.listMessages,
);

communicationRouter.post(
  '/workspaces/:workspaceId/communication/channels/:channelId/messages',
  requireAuth,
  validateRequest({ params: channelIdParamSchema, body: sendMessageSchema }),
  requireWorkspace(),
  requirePermission('communication:create', { scopeResolver: workspaceScopeResolver }),
  communicationController.sendMessage,
);

communicationRouter.patch(
  '/workspaces/:workspaceId/communication/channels/:channelId/messages/:messageId',
  requireAuth,
  validateRequest({ params: messageIdParamSchema, body: updateMessageSchema }),
  requireWorkspace(),
  requirePermission('communication:update', { scopeResolver: workspaceScopeResolver }),
  communicationController.updateMessage,
);

communicationRouter.delete(
  '/workspaces/:workspaceId/communication/channels/:channelId/messages/:messageId',
  requireAuth,
  validateRequest({ params: messageIdParamSchema }),
  requireWorkspace(),
  requirePermission('communication:delete', { scopeResolver: workspaceScopeResolver }),
  communicationController.deleteMessage,
);

communicationRouter.post(
  '/workspaces/:workspaceId/communication/channels/:channelId/messages/:messageId/reactions',
  requireAuth,
  validateRequest({ params: messageIdParamSchema, body: addReactionSchema }),
  requireWorkspace(),
  requirePermission('communication:create', { scopeResolver: workspaceScopeResolver }),
  communicationController.addReaction,
);

communicationRouter.delete(
  '/workspaces/:workspaceId/communication/channels/:channelId/messages/:messageId/reactions/:emoji',
  requireAuth,
  validateRequest({ params: reactionParamsSchema }),
  requireWorkspace(),
  requirePermission('communication:create', { scopeResolver: workspaceScopeResolver }),
  communicationController.removeReaction,
);

communicationRouter.get(
  '/workspaces/:workspaceId/communication/search',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: searchMessagesQuerySchema }),
  requireWorkspace(),
  requirePermission('communication:read', { scopeResolver: workspaceScopeResolver }),
  communicationController.searchMessages,
);

communicationRouter.get(
  '/workspaces/:workspaceId/communication/attachments/:attachmentId/download',
  requireAuth,
  validateRequest({ params: attachmentIdParamSchema }),
  requireWorkspace(),
  requirePermission('communication:read', { scopeResolver: workspaceScopeResolver }),
  communicationController.downloadAttachment,
);

communicationRouter.get(
  '/workspaces/:workspaceId/communication/channels/:channelId/stream',
  requireAuth,
  validateRequest({ params: channelIdParamSchema }),
  requireWorkspace(),
  requirePermission('communication:read', { scopeResolver: workspaceScopeResolver }),
  communicationController.streamChannelEvents,
);
