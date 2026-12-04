import type { Request, Response } from 'express';
import {
  createApiSuccessResponse,
  listProjectMembersQuerySchema,
  listProjectsQuerySchema,
  type AddProjectMemberInput,
  type CreateProjectInput,
  type TransferProjectOwnershipInput,
  type UpdateProjectInput,
  type UpdateProjectMemberRoleInput,
} from '@bitone/shared';
import { projectsService } from './projects.service.js';

export const projectsController = {
  async listProjects(req: Request, res: Response): Promise<void> {
    const query = listProjectsQuerySchema.parse(req.query);
    const result = await projectsService.listProjects(req.workspace!, query);
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async createProject(req: Request, res: Response): Promise<void> {
    const body = req.body as CreateProjectInput;
    const project = await projectsService.createProject(req.workspace!, body, req.requestId);
    res.status(201).json(createApiSuccessResponse({ project }, req.requestId));
  },

  async getProject(req: Request, res: Response): Promise<void> {
    const project = await projectsService.getProject(
      req.workspace!,
      req.params.projectId as string,
    );
    res.status(200).json(createApiSuccessResponse({ project }, req.requestId));
  },

  async updateProject(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateProjectInput;
    const project = await projectsService.updateProject(
      req.workspace!,
      req.params.projectId as string,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ project }, req.requestId));
  },

  async transferOwnership(req: Request, res: Response): Promise<void> {
    const body = req.body as TransferProjectOwnershipInput;
    const project = await projectsService.transferOwnership(
      req.workspace!,
      req.params.projectId as string,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ project }, req.requestId));
  },

  async archiveProject(req: Request, res: Response): Promise<void> {
    const project = await projectsService.archiveProject(
      req.workspace!,
      req.params.projectId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ project }, req.requestId));
  },

  async restoreProject(req: Request, res: Response): Promise<void> {
    const project = await projectsService.restoreProject(
      req.workspace!,
      req.params.projectId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ project }, req.requestId));
  },

  async listMembers(req: Request, res: Response): Promise<void> {
    const query = listProjectMembersQuerySchema.parse(req.query);
    const result = await projectsService.listMembers(
      req.workspace!,
      req.params.projectId as string,
      query,
    );
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async addMember(req: Request, res: Response): Promise<void> {
    const body = req.body as AddProjectMemberInput;
    const member = await projectsService.addMember(
      req.workspace!,
      req.params.projectId as string,
      body,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ member }, req.requestId));
  },

  async updateMemberRole(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateProjectMemberRoleInput;
    const member = await projectsService.updateMemberRole(
      req.workspace!,
      req.params.projectId as string,
      req.params.membershipId as string,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ member }, req.requestId));
  },

  async removeMember(req: Request, res: Response): Promise<void> {
    await projectsService.removeMember(
      req.workspace!,
      req.params.projectId as string,
      req.params.membershipId as string,
      req.requestId,
    );
    res
      .status(200)
      .json(createApiSuccessResponse({ message: 'Project member removed' }, req.requestId));
  },

  async leaveProject(req: Request, res: Response): Promise<void> {
    await projectsService.leaveProject(
      req.workspace!,
      req.params.projectId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ message: 'Left project' }, req.requestId));
  },

  async listMemberProjects(req: Request, res: Response): Promise<void> {
    const projects = await projectsService.listMemberProjects(
      req.workspace!,
      req.params.membershipId as string,
    );
    res.status(200).json(createApiSuccessResponse({ items: projects }, req.requestId));
  },
};
