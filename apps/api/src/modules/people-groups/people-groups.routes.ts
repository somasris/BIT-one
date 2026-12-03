import { Router, type Request } from 'express';
import {
  memberProfileParamsSchema,
  peopleDirectoryQuerySchema,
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
