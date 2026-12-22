import { Router, type Request } from 'express';
import {
  calendarEventIdParamSchema,
  calendarFeedQuerySchema,
  createCalendarEventSchema,
  createMilestoneSchema,
  listMilestonesQuerySchema,
  milestoneIdParamSchema,
  projectIdParamSchema,
  projectTimelineQuerySchema,
  upcomingDeadlinesQuerySchema,
  updateCalendarEventSchema,
  updateMilestoneSchema,
  workspaceIdParamSchema,
} from '@bitone/shared';
import { requireAuth } from '../../middleware/require-auth.js';
import { requirePermission } from '../../middleware/require-permission.js';
import { requireWorkspace } from '../../middleware/require-workspace.js';
import { validateRequest } from '../../middleware/validate.js';
import { milestonesCalendarController } from './milestones-calendar.controller.js';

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

export const milestonesCalendarRouter: Router = Router();

// Milestones
milestonesCalendarRouter.get(
  '/workspaces/:workspaceId/milestones',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: listMilestonesQuerySchema }),
  requireWorkspace(),
  requirePermission('milestone:read', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.listWorkspaceMilestones,
);

milestonesCalendarRouter.get(
  '/workspaces/:workspaceId/projects/:projectId/milestones',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, query: listMilestonesQuerySchema }),
  requireWorkspace(),
  requirePermission('milestone:read', { scopeResolver: projectScopeResolver }),
  milestonesCalendarController.listProjectMilestones,
);

milestonesCalendarRouter.post(
  '/workspaces/:workspaceId/projects/:projectId/milestones',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, body: createMilestoneSchema }),
  requireWorkspace(),
  requirePermission('milestone:create', { scopeResolver: projectScopeResolver }),
  milestonesCalendarController.createMilestone,
);

milestonesCalendarRouter.get(
  '/workspaces/:workspaceId/milestones/:milestoneId',
  requireAuth,
  validateRequest({ params: milestoneIdParamSchema }),
  requireWorkspace(),
  requirePermission('milestone:read', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.getMilestone,
);

milestonesCalendarRouter.patch(
  '/workspaces/:workspaceId/milestones/:milestoneId',
  requireAuth,
  validateRequest({ params: milestoneIdParamSchema, body: updateMilestoneSchema }),
  requireWorkspace(),
  requirePermission('milestone:update', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.updateMilestone,
);

milestonesCalendarRouter.post(
  '/workspaces/:workspaceId/milestones/:milestoneId/complete',
  requireAuth,
  validateRequest({ params: milestoneIdParamSchema }),
  requireWorkspace(),
  requirePermission('milestone:update', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.completeMilestone,
);

milestonesCalendarRouter.post(
  '/workspaces/:workspaceId/milestones/:milestoneId/reopen',
  requireAuth,
  validateRequest({ params: milestoneIdParamSchema }),
  requireWorkspace(),
  requirePermission('milestone:update', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.reopenMilestone,
);

milestonesCalendarRouter.post(
  '/workspaces/:workspaceId/milestones/:milestoneId/archive',
  requireAuth,
  validateRequest({ params: milestoneIdParamSchema }),
  requireWorkspace(),
  requirePermission('milestone:delete', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.archiveMilestone,
);

milestonesCalendarRouter.post(
  '/workspaces/:workspaceId/milestones/:milestoneId/restore',
  requireAuth,
  validateRequest({ params: milestoneIdParamSchema }),
  requireWorkspace(),
  requirePermission('milestone:delete', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.restoreMilestone,
);

milestonesCalendarRouter.get(
  '/workspaces/:workspaceId/projects/:projectId/timeline',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, query: projectTimelineQuerySchema }),
  requireWorkspace(),
  requirePermission('milestone:read', { scopeResolver: projectScopeResolver }),
  milestonesCalendarController.getProjectTimeline,
);

// Calendar & Events
milestonesCalendarRouter.get(
  '/workspaces/:workspaceId/calendar',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: calendarFeedQuerySchema }),
  requireWorkspace(),
  requirePermission('calendar:read', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.getWorkspaceCalendar,
);

milestonesCalendarRouter.get(
  '/workspaces/:workspaceId/projects/:projectId/calendar',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, query: calendarFeedQuerySchema }),
  requireWorkspace(),
  requirePermission('calendar:read', { scopeResolver: projectScopeResolver }),
  milestonesCalendarController.getProjectCalendar,
);

milestonesCalendarRouter.get(
  '/workspaces/:workspaceId/calendar/upcoming',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: upcomingDeadlinesQuerySchema }),
  requireWorkspace(),
  requirePermission('calendar:read', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.getUpcomingDeadlines,
);

milestonesCalendarRouter.post(
  '/workspaces/:workspaceId/calendar/events',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, body: createCalendarEventSchema }),
  requireWorkspace(),
  requirePermission('calendar:create', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.createCalendarEvent,
);

milestonesCalendarRouter.get(
  '/workspaces/:workspaceId/calendar/events/:eventId',
  requireAuth,
  validateRequest({ params: calendarEventIdParamSchema }),
  requireWorkspace(),
  requirePermission('calendar:read', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.getCalendarEvent,
);

milestonesCalendarRouter.patch(
  '/workspaces/:workspaceId/calendar/events/:eventId',
  requireAuth,
  validateRequest({ params: calendarEventIdParamSchema, body: updateCalendarEventSchema }),
  requireWorkspace(),
  requirePermission('calendar:update', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.updateCalendarEvent,
);

milestonesCalendarRouter.delete(
  '/workspaces/:workspaceId/calendar/events/:eventId',
  requireAuth,
  validateRequest({ params: calendarEventIdParamSchema }),
  requireWorkspace(),
  requirePermission('calendar:delete', { scopeResolver: workspaceScopeResolver }),
  milestonesCalendarController.deleteCalendarEvent,
);
