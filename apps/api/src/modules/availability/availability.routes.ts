import { Router, type Request } from 'express';
import {
  availabilityConflictsQuerySchema,
  availabilityExceptionIdParamSchema,
  availabilityRangeQuerySchema,
  createAvailabilityExceptionSchema,
  memberProfileParamsSchema,
  replaceWeeklyScheduleSchema,
  updateAvailabilityExceptionSchema,
  workspaceAvailabilityCalendarQuerySchema,
  workspaceIdParamSchema,
} from '@bitone/shared';
import { requireAuth } from '../../middleware/require-auth.js';
import { requirePermission } from '../../middleware/require-permission.js';
import { requireWorkspace } from '../../middleware/require-workspace.js';
import { validateRequest } from '../../middleware/validate.js';
import { availabilityController } from './availability.controller.js';

const workspaceScopeResolver = (req: Request) => ({
  scopeType: 'workspace' as const,
  scopeId: req.workspace!.workspaceId,
});

export const availabilityRouter: Router = Router();

availabilityRouter.get(
  '/workspaces/:workspaceId/availability/me',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: availabilityRangeQuerySchema }),
  requireWorkspace(),
  availabilityController.getMyAvailability,
);

availabilityRouter.put(
  '/workspaces/:workspaceId/availability/me/schedule',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: replaceWeeklyScheduleSchema }),
  requireWorkspace(),
  requirePermission('availability:manage_own', { scopeResolver: workspaceScopeResolver }),
  availabilityController.replaceMyWeeklySchedule,
);

availabilityRouter.post(
  '/workspaces/:workspaceId/availability/me/exceptions',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: createAvailabilityExceptionSchema }),
  requireWorkspace(),
  requirePermission('availability:manage_own', { scopeResolver: workspaceScopeResolver }),
  availabilityController.createMyException,
);

availabilityRouter.patch(
  '/workspaces/:workspaceId/availability/me/exceptions/:exceptionId',
  requireAuth,
  validateRequest({
    params: availabilityExceptionIdParamSchema,
    body: updateAvailabilityExceptionSchema,
  }),
  requireWorkspace(),
  requirePermission('availability:manage_own', { scopeResolver: workspaceScopeResolver }),
  availabilityController.updateMyException,
);

availabilityRouter.delete(
  '/workspaces/:workspaceId/availability/me/exceptions/:exceptionId',
  requireAuth,
  validateRequest({ params: availabilityExceptionIdParamSchema }),
  requireWorkspace(),
  requirePermission('availability:manage_own', { scopeResolver: workspaceScopeResolver }),
  availabilityController.deleteMyException,
);

availabilityRouter.get(
  '/workspaces/:workspaceId/availability/calendar',
  requireAuth,
  validateRequest({
    params: workspaceIdParamSchema,
    query: workspaceAvailabilityCalendarQuerySchema,
  }),
  requireWorkspace(),
  requirePermission('availability:read', { scopeResolver: workspaceScopeResolver }),
  availabilityController.getWorkspaceAvailabilityCalendar,
);

availabilityRouter.get(
  '/workspaces/:workspaceId/availability/conflicts',
  requireAuth,
  validateRequest({
    params: workspaceIdParamSchema,
    query: availabilityConflictsQuerySchema,
  }),
  requireWorkspace(),
  requirePermission('availability:read', { scopeResolver: workspaceScopeResolver }),
  availabilityController.checkConflicts,
);

availabilityRouter.get(
  '/workspaces/:workspaceId/people/:membershipId/availability',
  requireAuth,
  validateRequest({ params: memberProfileParamsSchema, query: availabilityRangeQuerySchema }),
  requireWorkspace(),
  availabilityController.getMemberAvailability,
);
