import type { Request, Response } from 'express';
import {
  createApiSuccessResponse,
  listMyTasksQuerySchema,
  listProjectTasksQuerySchema,
  listTaskAssignmentsQuerySchema,
  type AssignTaskMemberInput,
  type CreateTaskCommentInput,
  type CreateTaskInput,
  type TransitionTaskStatusInput,
  type UpdateTaskCommentInput,
  type UpdateTaskInput,
} from '@bitone/shared';
import { tasksService } from './tasks.service.js';

export const tasksController = {
  async listProjectTasks(req: Request, res: Response): Promise<void> {
    const query = listProjectTasksQuerySchema.parse(req.query);
    const result = await tasksService.listProjectTasks(
      req.workspace!,
      req.params.projectId as string,
      query,
    );
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async createTask(req: Request, res: Response): Promise<void> {
    const body = req.body as CreateTaskInput;
    const task = await tasksService.createTask(
      req.workspace!,
      req.params.projectId as string,
      body,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ task }, req.requestId));
  },

  async listMyTasks(req: Request, res: Response): Promise<void> {
    const query = listMyTasksQuerySchema.parse(req.query);
    const result = await tasksService.listMyTasks(req.workspace!, query);
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async listMemberTasks(req: Request, res: Response): Promise<void> {
    const items = await tasksService.listMemberTasks(
      req.workspace!,
      req.params.membershipId as string,
    );
    res.status(200).json(createApiSuccessResponse({ items }, req.requestId));
  },

  async getTask(req: Request, res: Response): Promise<void> {
    const task = await tasksService.getTask(req.workspace!, req.params.taskId as string);
    res.status(200).json(createApiSuccessResponse({ task }, req.requestId));
  },

  async updateTask(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateTaskInput;
    const task = await tasksService.updateTask(
      req.workspace!,
      req.params.taskId as string,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ task }, req.requestId));
  },

  async transitionStatus(req: Request, res: Response): Promise<void> {
    const body = req.body as TransitionTaskStatusInput;
    const task = await tasksService.transitionStatus(
      req.workspace!,
      req.params.taskId as string,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ task }, req.requestId));
  },

  async archiveTask(req: Request, res: Response): Promise<void> {
    const task = await tasksService.archiveTask(
      req.workspace!,
      req.params.taskId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ task }, req.requestId));
  },

  async restoreTask(req: Request, res: Response): Promise<void> {
    const task = await tasksService.restoreTask(
      req.workspace!,
      req.params.taskId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ task }, req.requestId));
  },

  async listAssignments(req: Request, res: Response): Promise<void> {
    const query = listTaskAssignmentsQuerySchema.parse(req.query);
    const items = await tasksService.listAssignments(
      req.workspace!,
      req.params.taskId as string,
      query,
    );
    res.status(200).json(createApiSuccessResponse({ items }, req.requestId));
  },

  async assignMember(req: Request, res: Response): Promise<void> {
    const body = req.body as AssignTaskMemberInput;
    const assignment = await tasksService.assignMember(
      req.workspace!,
      req.params.taskId as string,
      body,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ assignment }, req.requestId));
  },

  async unassignMember(req: Request, res: Response): Promise<void> {
    await tasksService.unassignMember(
      req.workspace!,
      req.params.taskId as string,
      req.params.membershipId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ unassigned: true }, req.requestId));
  },

  async listComments(req: Request, res: Response): Promise<void> {
    const items = await tasksService.listComments(req.workspace!, req.params.taskId as string);
    res.status(200).json(createApiSuccessResponse({ items }, req.requestId));
  },

  async createComment(req: Request, res: Response): Promise<void> {
    const body = req.body as CreateTaskCommentInput;
    const comment = await tasksService.createComment(
      req.workspace!,
      req.params.taskId as string,
      body,
    );
    res.status(201).json(createApiSuccessResponse({ comment }, req.requestId));
  },

  async updateComment(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateTaskCommentInput;
    const comment = await tasksService.updateComment(
      req.workspace!,
      req.params.taskId as string,
      req.params.commentId as string,
      body,
    );
    res.status(200).json(createApiSuccessResponse({ comment }, req.requestId));
  },

  async deleteComment(req: Request, res: Response): Promise<void> {
    await tasksService.deleteComment(
      req.workspace!,
      req.params.taskId as string,
      req.params.commentId as string,
    );
    res.status(200).json(createApiSuccessResponse({ deleted: true }, req.requestId));
  },
};
