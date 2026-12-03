import { Router, type Request } from 'express';
import {
  assignResponsibilitySchema,
  createResponsibilitySchema,
  endResponsibilityAssignmentSchema,
  listResponsibilitiesQuerySchema,
  listResponsibilityAssignmentsQuerySchema,
  memberProfileParamsSchema,
  responsibilityAssignmentParamsSchema,
  responsibilityIdParamSchema,
  transferResponsibilitySchema,
  updateResponsibilityAssignmentSchema,
  updateResponsibilitySchema,
  workspaceIdParamSchema,
} from '@bitone/shared';
import { requireAuth } from '../../middleware/require-auth.js';
import { requirePermission } from '../../middleware/require-permission.js';
import { requireWorkspace } from '../../middleware/require-workspace.js';
import { validateRequest } from '../../middleware/validate.js';
import { responsibilitiesController } from './responsibilities.controller.js';

const workspaceScopeResolver = (req: Request) => ({
  scopeType: 'workspace' as const,
  scopeId: req.workspace!.workspaceId,
});

export const responsibilitiesRouter: Router = Router();

responsibilitiesRouter.get(
  '/workspaces/:workspaceId/responsibilities',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: listResponsibilitiesQuerySchema }),
  requireWorkspace(),
  requirePermission('responsibility:read', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.listResponsibilities,
);

responsibilitiesRouter.post(
  '/workspaces/:workspaceId/responsibilities',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: createResponsibilitySchema }),
  requireWorkspace(),
  requirePermission('responsibility:assign', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.createResponsibility,
);

responsibilitiesRouter.get(
  '/workspaces/:workspaceId/responsibilities/:responsibilityId',
  requireAuth,
  validateRequest({ params: responsibilityIdParamSchema }),
  requireWorkspace(),
  requirePermission('responsibility:read', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.getResponsibility,
);

responsibilitiesRouter.patch(
  '/workspaces/:workspaceId/responsibilities/:responsibilityId',
  requireAuth,
  validateRequest({ params: responsibilityIdParamSchema, body: updateResponsibilitySchema }),
  requireWorkspace(),
  requirePermission('responsibility:assign', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.updateResponsibility,
);

responsibilitiesRouter.post(
  '/workspaces/:workspaceId/responsibilities/:responsibilityId/archive',
  requireAuth,
  validateRequest({ params: responsibilityIdParamSchema }),
  requireWorkspace(),
  requirePermission('responsibility:assign', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.archiveResponsibility,
);

responsibilitiesRouter.post(
  '/workspaces/:workspaceId/responsibilities/:responsibilityId/unarchive',
  requireAuth,
  validateRequest({ params: responsibilityIdParamSchema }),
  requireWorkspace(),
  requirePermission('responsibility:assign', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.unarchiveResponsibility,
);

responsibilitiesRouter.get(
  '/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments',
  requireAuth,
  validateRequest({
    params: responsibilityIdParamSchema,
    query: listResponsibilityAssignmentsQuerySchema,
  }),
  requireWorkspace(),
  requirePermission('responsibility:read', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.listAssignments,
);

responsibilitiesRouter.post(
  '/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments',
  requireAuth,
  validateRequest({ params: responsibilityIdParamSchema, body: assignResponsibilitySchema }),
  requireWorkspace(),
  requirePermission('responsibility:assign', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.assignResponsibility,
);

responsibilitiesRouter.patch(
  '/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments/:assignmentId',
  requireAuth,
  validateRequest({
    params: responsibilityAssignmentParamsSchema,
    body: updateResponsibilityAssignmentSchema,
  }),
  requireWorkspace(),
  requirePermission('responsibility:assign', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.updateAssignment,
);

responsibilitiesRouter.post(
  '/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments/:assignmentId/transfer',
  requireAuth,
  validateRequest({
    params: responsibilityAssignmentParamsSchema,
    body: transferResponsibilitySchema,
  }),
  requireWorkspace(),
  requirePermission('responsibility:assign', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.transferAssignment,
);

responsibilitiesRouter.post(
  '/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments/:assignmentId/end',
  requireAuth,
  validateRequest({
    params: responsibilityAssignmentParamsSchema,
    body: endResponsibilityAssignmentSchema,
  }),
  requireWorkspace(),
  requirePermission('responsibility:assign', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.endAssignment,
);

responsibilitiesRouter.get(
  '/workspaces/:workspaceId/people/:membershipId/responsibilities',
  requireAuth,
  validateRequest({ params: memberProfileParamsSchema }),
  requireWorkspace(),
  requirePermission('responsibility:read', { scopeResolver: workspaceScopeResolver }),
  responsibilitiesController.listMemberResponsibilities,
);
