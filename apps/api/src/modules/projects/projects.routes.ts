import { Router, type Request } from 'express';
import {
  addProjectMemberSchema,
  createProjectSchema,
  listProjectMembersQuerySchema,
  listProjectsQuerySchema,
  memberProfileParamsSchema,
  projectIdParamSchema,
  projectMembershipParamsSchema,
  transferProjectOwnershipSchema,
  updateProjectMemberRoleSchema,
  updateProjectSchema,
  workspaceIdParamSchema,
} from '@bitone/shared';
import { requireAuth } from '../../middleware/require-auth.js';
import { requirePermission } from '../../middleware/require-permission.js';
import { requireWorkspace } from '../../middleware/require-workspace.js';
import { validateRequest } from '../../middleware/validate.js';
import { projectsController } from './projects.controller.js';

const workspaceScopeResolver = (req: Request) => ({
  scopeType: 'workspace' as const,
  scopeId: req.workspace!.workspaceId,
});

const projectScopeResolver = (req: Request) => ({
  scopeType: 'project' as const,
  scopeId: (req.params.projectId as string) ?? null,
  parentScopes: {
    workspace: req.workspace!.workspaceId,
  },
});

export const projectsRouter: Router = Router();

projectsRouter.get(
  '/workspaces/:workspaceId/projects',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: listProjectsQuerySchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: workspaceScopeResolver }),
  projectsController.listProjects,
);

projectsRouter.post(
  '/workspaces/:workspaceId/projects',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: createProjectSchema }),
  requireWorkspace(),
  requirePermission('project:create', { scopeResolver: workspaceScopeResolver }),
  projectsController.createProject,
);

projectsRouter.get(
  '/workspaces/:workspaceId/projects/:projectId',
  requireAuth,
  validateRequest({ params: projectIdParamSchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: projectScopeResolver }),
  projectsController.getProject,
);

projectsRouter.patch(
  '/workspaces/:workspaceId/projects/:projectId',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, body: updateProjectSchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: projectScopeResolver }),
  projectsController.updateProject,
);

projectsRouter.post(
  '/workspaces/:workspaceId/projects/:projectId/transfer-ownership',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, body: transferProjectOwnershipSchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: projectScopeResolver }),
  projectsController.transferOwnership,
);

projectsRouter.post(
  '/workspaces/:workspaceId/projects/:projectId/archive',
  requireAuth,
  validateRequest({ params: projectIdParamSchema }),
  requireWorkspace(),
  requirePermission('project:delete', { scopeResolver: projectScopeResolver }),
  projectsController.archiveProject,
);

projectsRouter.post(
  '/workspaces/:workspaceId/projects/:projectId/restore',
  requireAuth,
  validateRequest({ params: projectIdParamSchema }),
  requireWorkspace(),
  requirePermission('project:delete', { scopeResolver: projectScopeResolver }),
  projectsController.restoreProject,
);

projectsRouter.get(
  '/workspaces/:workspaceId/projects/:projectId/members',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, query: listProjectMembersQuerySchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: projectScopeResolver }),
  projectsController.listMembers,
);

projectsRouter.post(
  '/workspaces/:workspaceId/projects/:projectId/members',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, body: addProjectMemberSchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: projectScopeResolver }),
  projectsController.addMember,
);

projectsRouter.patch(
  '/workspaces/:workspaceId/projects/:projectId/members/:membershipId',
  requireAuth,
  validateRequest({ params: projectMembershipParamsSchema, body: updateProjectMemberRoleSchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: projectScopeResolver }),
  projectsController.updateMemberRole,
);

projectsRouter.delete(
  '/workspaces/:workspaceId/projects/:projectId/members/:membershipId',
  requireAuth,
  validateRequest({ params: projectMembershipParamsSchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: projectScopeResolver }),
  projectsController.removeMember,
);

projectsRouter.post(
  '/workspaces/:workspaceId/projects/:projectId/leave',
  requireAuth,
  validateRequest({ params: projectIdParamSchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: projectScopeResolver }),
  projectsController.leaveProject,
);

projectsRouter.get(
  '/workspaces/:workspaceId/people/:membershipId/projects',
  requireAuth,
  validateRequest({ params: memberProfileParamsSchema }),
  requireWorkspace(),
  requirePermission('project:read', { scopeResolver: workspaceScopeResolver }),
  projectsController.listMemberProjects,
);
