import type { Request, Response } from 'express';
import {
  createApiSuccessResponse,
  peopleDirectoryQuerySchema,
  type UpdateMemberProfileInput,
} from '@bitone/shared';
import { peopleService } from './people.service.js';

export const peopleGroupsController = {
  async listPeople(req: Request, res: Response): Promise<void> {
    const query = peopleDirectoryQuerySchema.parse(req.query);
    const result = await peopleService.listPeople(req.workspace!, query);
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async getPersonProfile(req: Request, res: Response): Promise<void> {
    const profile = await peopleService.getPersonProfile(
      req.workspace!,
      req.params.membershipId as string,
    );
    res.status(200).json(createApiSuccessResponse({ profile }, req.requestId));
  },

  async updatePersonProfile(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateMemberProfileInput;
    const profile = await peopleService.updatePersonProfile(
      req.workspace!,
      req.params.membershipId as string,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ profile }, req.requestId));
  },
};
