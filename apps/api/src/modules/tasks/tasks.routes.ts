import { Router, type Request } from 'express';
import {
  assignTaskMemberSchema,
  createTaskCommentSchema,
  createTaskSchema,
  listMyTasksQuerySchema,
  listProjectTasksQuerySchema,
  listTaskAssignmentsQuerySchema,
  memberProfileParamsSchema,
  projectIdParamSchema,
  taskAssignmentParamsSchema,
  taskCommentParamsSchema,
  taskIdParamSchema,
  transitionTaskStatusSchema,
  updateTaskCommentSchema,
  updateTaskSchema,
  workspaceIdParamSchema,
} from '@bitone/shared';
import { requireAuth } from '../../middleware/require-auth.js';
import { requirePermission } from '../../middleware/require-permission.js';
import { requireWorkspace } from '../../middleware/require-workspace.js';
import { validateRequest } from '../../middleware/validate.js';
import { tasksController } from './tasks.controller.js';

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

const taskScopeResolver = (req: Request) => ({
  scopeType: 'task' as const,
  scopeId: (req.params.taskId as string) ?? null,
  parentScopes: {
    workspace: req.workspace!.workspaceId,
  },
});

export const tasksRouter: Router = Router();

tasksRouter.get(
  '/workspaces/:workspaceId/projects/:projectId/tasks',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, query: listProjectTasksQuerySchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: projectScopeResolver }),
  tasksController.listProjectTasks,
);

tasksRouter.post(
  '/workspaces/:workspaceId/projects/:projectId/tasks',
  requireAuth,
  validateRequest({ params: projectIdParamSchema, body: createTaskSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: projectScopeResolver }),
  tasksController.createTask,
);

tasksRouter.get(
  '/workspaces/:workspaceId/tasks/me',
  requireAuth,
  validateRequest({ params: workspaceIdParamSchema, query: listMyTasksQuerySchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: workspaceScopeResolver }),
  tasksController.listMyTasks,
);

tasksRouter.get(
  '/workspaces/:workspaceId/people/:membershipId/tasks',
  requireAuth,
  validateRequest({ params: memberProfileParamsSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: workspaceScopeResolver }),
  tasksController.listMemberTasks,
);

tasksRouter.get(
  '/workspaces/:workspaceId/tasks/:taskId',
  requireAuth,
  validateRequest({ params: taskIdParamSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.getTask,
);

tasksRouter.patch(
  '/workspaces/:workspaceId/tasks/:taskId',
  requireAuth,
  validateRequest({ params: taskIdParamSchema, body: updateTaskSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.updateTask,
);

tasksRouter.post(
  '/workspaces/:workspaceId/tasks/:taskId/status',
  requireAuth,
  validateRequest({ params: taskIdParamSchema, body: transitionTaskStatusSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.transitionStatus,
);

tasksRouter.post(
  '/workspaces/:workspaceId/tasks/:taskId/archive',
  requireAuth,
  validateRequest({ params: taskIdParamSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.archiveTask,
);

tasksRouter.post(
  '/workspaces/:workspaceId/tasks/:taskId/restore',
  requireAuth,
  validateRequest({ params: taskIdParamSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.restoreTask,
);

tasksRouter.get(
  '/workspaces/:workspaceId/tasks/:taskId/assignments',
  requireAuth,
  validateRequest({ params: taskIdParamSchema, query: listTaskAssignmentsQuerySchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.listAssignments,
);

tasksRouter.post(
  '/workspaces/:workspaceId/tasks/:taskId/assignments',
  requireAuth,
  validateRequest({ params: taskIdParamSchema, body: assignTaskMemberSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.assignMember,
);

tasksRouter.delete(
  '/workspaces/:workspaceId/tasks/:taskId/assignments/:membershipId',
  requireAuth,
  validateRequest({ params: taskAssignmentParamsSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.unassignMember,
);

tasksRouter.get(
  '/workspaces/:workspaceId/tasks/:taskId/comments',
  requireAuth,
  validateRequest({ params: taskIdParamSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.listComments,
);

tasksRouter.post(
  '/workspaces/:workspaceId/tasks/:taskId/comments',
  requireAuth,
  validateRequest({ params: taskIdParamSchema, body: createTaskCommentSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.createComment,
);

tasksRouter.patch(
  '/workspaces/:workspaceId/tasks/:taskId/comments/:commentId',
  requireAuth,
  validateRequest({ params: taskCommentParamsSchema, body: updateTaskCommentSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.updateComment,
);

tasksRouter.delete(
  '/workspaces/:workspaceId/tasks/:taskId/comments/:commentId',
  requireAuth,
  validateRequest({ params: taskCommentParamsSchema }),
  requireWorkspace(),
  requirePermission('task:read', { scopeResolver: taskScopeResolver }),
  tasksController.deleteComment,
);
