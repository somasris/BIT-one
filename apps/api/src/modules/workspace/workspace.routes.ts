import { Router, type Request } from 'express';
import {
  addWorkspaceMemberSchema,
  createWorkspaceInvitationSchema,
  createWorkspaceSchema,
  invitationTokenParamSchema,
  listWorkspacesQuerySchema,
  switchWorkspaceSchema,
  updateWorkspaceMembershipSchema,
  updateWorkspaceSchema,
  updateWorkspaceSettingsSchema,
  workspaceIdParamSchema,
  workspaceInvitationParamsSchema,
  workspaceMembershipParamsSchema,
} from '@bitone/shared';
import { requireAuth } from '../../middleware/require-auth.js';
import { requirePermission } from '../../middleware/require-permission.js';
import { requireWorkspace } from '../../middleware/require-workspace.js';
import { validateRequest } from '../../middleware/validate.js';
import { workspaceController } from './workspace.controller.js';

const workspaceScopeResolver = (req: Request) => ({
  scopeType: 'workspace' as const,
  scopeId: req.workspace!.workspaceId,
});

export const workspaceRouter: Router = Router();

// User-scoped workspace & invitation routes
workspaceRouter.get(
  '/workspaces',
  requireAuth,
  validateRequest({ query: listWorkspacesQuerySchema }),
  workspaceController.listWorkspaces,
);

workspaceRouter.post(
  '/workspaces',
  requireAuth,
  validateRequest({ body: createWorkspaceSchema }),
  workspaceController.createWorkspace,
);

workspaceRouter.post(
  '/workspaces/switch',
  requireAuth,
  validateRequest({ body: switchWorkspaceSchema }),
  workspaceController.switchWorkspace,
);

workspaceRouter.get('/invitations/me', requireAuth, workspaceController.listMyInvitations);

workspaceRouter.post(
  '/invitations/:token/accept',
  requireAuth,
  validateRequest({ params: invitationTokenParamSchema }),
  workspaceController.acceptInvitation,
);

workspaceRouter.post(
  '/invitations/:token/reject',
  requireAuth,
  validateRequest({ params: invitationTokenParamSchema }),
  workspaceController.rejectInvitation,
);

// Workspace-scoped routes (strictly requireAuth -> requireWorkspace -> requirePermission)
workspaceRouter.get(
  '/workspaces/:workspaceId',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema }),
  requireWorkspace(),
  requirePermission('workspace:read', { scopeResolver: workspaceScopeResolver }),
  workspaceController.getWorkspace,
);

workspaceRouter.patch(
  '/workspaces/:workspaceId',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: updateWorkspaceSchema }),
  requireWorkspace(),
  requirePermission('workspace:update', { scopeResolver: workspaceScopeResolver }),
  workspaceController.updateWorkspace,
);

workspaceRouter.get(
  '/workspaces/:workspaceId/settings',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema }),
  requireWorkspace(),
  requirePermission('workspace:read', { scopeResolver: workspaceScopeResolver }),
  workspaceController.getSettings,
);

workspaceRouter.patch(
  '/workspaces/:workspaceId/settings',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: updateWorkspaceSettingsSchema }),
  requireWorkspace(),
  requirePermission('workspace:update', { scopeResolver: workspaceScopeResolver }),
  workspaceController.updateSettings,
);

workspaceRouter.post(
  '/workspaces/:workspaceId/deactivate',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema }),
  requireWorkspace(),
  requirePermission('workspace:delete', { scopeResolver: workspaceScopeResolver }),
  workspaceController.deactivateWorkspace,
);

workspaceRouter.post(
  '/workspaces/:workspaceId/activate',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema }),
  requireWorkspace({ allowInactive: true }),
  requirePermission('workspace:delete', { scopeResolver: workspaceScopeResolver }),
  workspaceController.activateWorkspace,
);

// Memberships
workspaceRouter.get(
  '/workspaces/:workspaceId/members',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema }),
  requireWorkspace(),
  requirePermission('workspace:read', { scopeResolver: workspaceScopeResolver }),
  workspaceController.listMembers,
);

workspaceRouter.post(
  '/workspaces/:workspaceId/members',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: addWorkspaceMemberSchema }),
  requireWorkspace(),
  requirePermission('workspace:manage_members', { scopeResolver: workspaceScopeResolver }),
  workspaceController.addMember,
);

workspaceRouter.patch(
  '/workspaces/:workspaceId/members/:membershipId',
  requireAuth,
  validateRequest({
    params: workspaceMembershipParamsSchema,
    body: updateWorkspaceMembershipSchema,
  }),
  requireWorkspace(),
  requirePermission('workspace:manage_members', { scopeResolver: workspaceScopeResolver }),
  workspaceController.updateMembershipStatus,
);

workspaceRouter.delete(
  '/workspaces/:workspaceId/members/:membershipId',
  requireAuth,
  validateRequest({ params: workspaceMembershipParamsSchema }),
  requireWorkspace(),
  requirePermission('workspace:manage_members', { scopeResolver: workspaceScopeResolver }),
  workspaceController.removeMember,
);

workspaceRouter.post(
  '/workspaces/:workspaceId/leave',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema }),
  requireWorkspace(),
  workspaceController.leaveWorkspace,
);

// Invitations
workspaceRouter.get(
  '/workspaces/:workspaceId/invitations',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema }),
  requireWorkspace(),
  requirePermission('workspace:manage_members', { scopeResolver: workspaceScopeResolver }),
  workspaceController.listInvitations,
);

workspaceRouter.post(
  '/workspaces/:workspaceId/invitations',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: createWorkspaceInvitationSchema }),
  requireWorkspace(),
  requirePermission('workspace:manage_members', { scopeResolver: workspaceScopeResolver }),
  workspaceController.createInvitation,
);

workspaceRouter.post(
  '/workspaces/:workspaceId/invitations/:invitationId/revoke',
  requireAuth,
  validateRequest({ params: workspaceInvitationParamsSchema }),
  requireWorkspace(),
  requirePermission('workspace:manage_members', { scopeResolver: workspaceScopeResolver }),
  workspaceController.revokeInvitation,
);

workspaceRouter.post(
  '/workspaces/:workspaceId/invitations/:invitationId/resend',
  requireAuth,
  validateRequest({ params: workspaceInvitationParamsSchema }),
  requireWorkspace(),
  requirePermission('workspace:manage_members', { scopeResolver: workspaceScopeResolver }),
  workspaceController.resendInvitation,
);
