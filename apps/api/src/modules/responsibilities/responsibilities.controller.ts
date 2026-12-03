import type { Request, Response } from 'express';
import {
  createApiSuccessResponse,
  listResponsibilitiesQuerySchema,
  listResponsibilityAssignmentsQuerySchema,
  type assignResponsibilitySchema,
  type createResponsibilitySchema,
  type endResponsibilityAssignmentSchema,
  type responsibilityAssignmentParamsSchema,
  type responsibilityIdParamSchema,
  type transferResponsibilitySchema,
  type updateResponsibilityAssignmentSchema,
  type updateResponsibilitySchema,
} from '@bitone/shared';
import type { z } from 'zod';
import { responsibilitiesService } from './responsibilities.service.js';

export const responsibilitiesController = {
  async listResponsibilities(req: Request, res: Response): Promise<void> {
    const query = listResponsibilitiesQuerySchema.parse(req.query);
    const result = await responsibilitiesService.listResponsibilities(req.workspace!, query);
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async createResponsibility(req: Request, res: Response): Promise<void> {
    const body = req.body as z.infer<typeof createResponsibilitySchema>;
    const responsibility = await responsibilitiesService.createResponsibility(
      req.workspace!,
      body,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ responsibility }, req.requestId));
  },

  async getResponsibility(req: Request, res: Response): Promise<void> {
    const params = req.params as unknown as z.infer<typeof responsibilityIdParamSchema>;
    const responsibility = await responsibilitiesService.getResponsibility(
      req.workspace!,
      params.responsibilityId,
    );
    res.status(200).json(createApiSuccessResponse({ responsibility }, req.requestId));
  },

  async updateResponsibility(req: Request, res: Response): Promise<void> {
    const params = req.params as unknown as z.infer<typeof responsibilityIdParamSchema>;
    const body = req.body as z.infer<typeof updateResponsibilitySchema>;
    const responsibility = await responsibilitiesService.updateResponsibility(
      req.workspace!,
      params.responsibilityId,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ responsibility }, req.requestId));
  },

  async archiveResponsibility(req: Request, res: Response): Promise<void> {
    const params = req.params as unknown as z.infer<typeof responsibilityIdParamSchema>;
    const responsibility = await responsibilitiesService.archiveResponsibility(
      req.workspace!,
      params.responsibilityId,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ responsibility }, req.requestId));
  },

  async unarchiveResponsibility(req: Request, res: Response): Promise<void> {
    const params = req.params as unknown as z.infer<typeof responsibilityIdParamSchema>;
    const responsibility = await responsibilitiesService.unarchiveResponsibility(
      req.workspace!,
      params.responsibilityId,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ responsibility }, req.requestId));
  },

  async listAssignments(req: Request, res: Response): Promise<void> {
    const params = req.params as unknown as z.infer<typeof responsibilityIdParamSchema>;
    const query = listResponsibilityAssignmentsQuerySchema.parse(req.query);
    const result = await responsibilitiesService.listAssignments(
      req.workspace!,
      params.responsibilityId,
      query,
    );
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async assignResponsibility(req: Request, res: Response): Promise<void> {
    const params = req.params as unknown as z.infer<typeof responsibilityIdParamSchema>;
    const body = req.body as z.infer<typeof assignResponsibilitySchema>;
    const assignment = await responsibilitiesService.assignResponsibility(
      req.workspace!,
      params.responsibilityId,
      body,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ assignment }, req.requestId));
  },

  async updateAssignment(req: Request, res: Response): Promise<void> {
    const params = req.params as unknown as z.infer<typeof responsibilityAssignmentParamsSchema>;
    const body = req.body as z.infer<typeof updateResponsibilityAssignmentSchema>;
    const assignment = await responsibilitiesService.updateAssignment(
      req.workspace!,
      params.responsibilityId,
      params.assignmentId,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ assignment }, req.requestId));
  },

  async transferAssignment(req: Request, res: Response): Promise<void> {
    const params = req.params as unknown as z.infer<typeof responsibilityAssignmentParamsSchema>;
    const body = req.body as z.infer<typeof transferResponsibilitySchema>;
    const assignment = await responsibilitiesService.transferAssignment(
      req.workspace!,
      params.responsibilityId,
      params.assignmentId,
      body,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ assignment }, req.requestId));
  },

  async endAssignment(req: Request, res: Response): Promise<void> {
    const params = req.params as unknown as z.infer<typeof responsibilityAssignmentParamsSchema>;
    const body = req.body as z.infer<typeof endResponsibilityAssignmentSchema>;
    const assignment = await responsibilitiesService.endAssignment(
      req.workspace!,
      params.responsibilityId,
      params.assignmentId,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ assignment }, req.requestId));
  },

  async listMemberResponsibilities(req: Request, res: Response): Promise<void> {
    const membershipId = req.params.membershipId as string;
    const includeHistory = req.query.includeHistory === 'true';
    const items = await responsibilitiesService.listMemberResponsibilities(
      req.workspace!,
      membershipId,
      includeHistory,
    );
    res.status(200).json(createApiSuccessResponse({ items }, req.requestId));
  },
};
