import { Router, type Request } from 'express';
import {
  addGroupMemberSchema,
  createGroupSchema,
  groupIdParamSchema,
  groupMembershipParamsSchema,
  listGroupMembersQuerySchema,
  listGroupsQuerySchema,
  memberProfileParamsSchema,
  peopleDirectoryQuerySchema,
  updateGroupMemberRoleSchema,
  updateGroupSchema,
  updateMemberProfileSchema,
  workspaceIdParamSchema,
} from '@bitone/shared';
import { requireAuth } from '../../middleware/require-auth.js';
import { requireAnyPermission, requirePermission } from '../../middleware/require-permission.js';
import { requireWorkspace } from '../../middleware/require-workspace.js';
import { validateRequest } from '../../middleware/validate.js';
import { peopleGroupsController } from './people-groups.controller.js';

const workspaceScopeResolver = (req: Request) => ({
  scopeType: 'workspace' as const,
  scopeId: req.workspace!.workspaceId,
});

export const peopleGroupsRouter: Router = Router();

// People Directory & Profiles
peopleGroupsRouter.get(
  '/workspaces/:workspaceId/people',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: peopleDirectoryQuerySchema }),
  requireWorkspace(),
  requireAnyPermission(['workspace:read', 'user:read'], { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.listPeople,
);

peopleGroupsRouter.get(
  '/workspaces/:workspaceId/people/:membershipId',
  requireAuth,
  validateRequest({ params: memberProfileParamsSchema }),
  requireWorkspace(),
  requirePermission('user:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.getPersonProfile,
);

peopleGroupsRouter.patch(
  '/workspaces/:workspaceId/people/:membershipId',
  requireAuth,
  validateRequest({ params: memberProfileParamsSchema, body: updateMemberProfileSchema }),
  requireWorkspace(),
  requirePermission('user:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.updatePersonProfile,
);

// Groups
peopleGroupsRouter.get(
  '/workspaces/:workspaceId/groups',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: listGroupsQuerySchema }),
  requireWorkspace(),
  requirePermission('group:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.listGroups,
);

peopleGroupsRouter.post(
  '/workspaces/:workspaceId/groups',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: createGroupSchema }),
  requireWorkspace(),
  requirePermission('group:create', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.createGroup,
);

peopleGroupsRouter.get(
  '/workspaces/:workspaceId/groups/:groupId',
  requireAuth,
  validateRequest({ params: groupIdParamSchema }),
  requireWorkspace(),
  requirePermission('group:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.getGroup,
);

peopleGroupsRouter.patch(
  '/workspaces/:workspaceId/groups/:groupId',
  requireAuth,
  validateRequest({ params: groupIdParamSchema, body: updateGroupSchema }),
  requireWorkspace(),
  requirePermission('group:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.updateGroup,
);

peopleGroupsRouter.post(
  '/workspaces/:workspaceId/groups/:groupId/archive',
  requireAuth,
  validateRequest({ params: groupIdParamSchema }),
  requireWorkspace(),
  requirePermission('group:delete', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.archiveGroup,
);

peopleGroupsRouter.post(
  '/workspaces/:workspaceId/groups/:groupId/unarchive',
  requireAuth,
  validateRequest({ params: groupIdParamSchema }),
  requireWorkspace(),
  requirePermission('group:delete', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.unarchiveGroup,
);

// Group Memberships
peopleGroupsRouter.get(
  '/workspaces/:workspaceId/groups/:groupId/members',
  requireAuth,
  validateRequest({ params: groupIdParamSchema, query: listGroupMembersQuerySchema }),
  requireWorkspace(),
  requirePermission('group:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.listGroupMembers,
);

peopleGroupsRouter.post(
  '/workspaces/:workspaceId/groups/:groupId/members',
  requireAuth,
  validateRequest({ params: groupIdParamSchema, body: addGroupMemberSchema }),
  requireWorkspace(),
  requirePermission('group:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.addGroupMember,
);

peopleGroupsRouter.post(
  '/workspaces/:workspaceId/groups/:groupId/join',
  requireAuth,
  validateRequest({ params: groupIdParamSchema }),
  requireWorkspace(),
  requirePermission('group:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.joinGroup,
);

peopleGroupsRouter.post(
  '/workspaces/:workspaceId/groups/:groupId/leave',
  requireAuth,
  validateRequest({ params: groupIdParamSchema }),
  requireWorkspace(),
  requirePermission('group:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.leaveGroup,
);

peopleGroupsRouter.patch(
  '/workspaces/:workspaceId/groups/:groupId/members/:membershipId',
  requireAuth,
  validateRequest({ params: groupMembershipParamsSchema, body: updateGroupMemberRoleSchema }),
  requireWorkspace(),
  requirePermission('group:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.updateGroupMemberRole,
);

peopleGroupsRouter.delete(
  '/workspaces/:workspaceId/groups/:groupId/members/:membershipId',
  requireAuth,
  validateRequest({ params: groupMembershipParamsSchema }),
  requireWorkspace(),
  requirePermission('group:read', { scopeResolver: workspaceScopeResolver }),
  peopleGroupsController.removeGroupMember,
);
