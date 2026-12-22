import type { Request, Response } from 'express';
import {
  availabilityConflictsQuerySchema,
  availabilityRangeQuerySchema,
  workspaceAvailabilityCalendarQuerySchema,
  type CreateAvailabilityExceptionInput,
  type ReplaceWeeklyScheduleInput,
  type UpdateAvailabilityExceptionInput,
} from '@bitone/shared';
import { availabilityService } from './availability.service.js';

export const availabilityController = {
  async getMyAvailability(req: Request, res: Response): Promise<void> {
    const query = availabilityRangeQuerySchema.parse(req.query);
    const availability = await availabilityService.getMemberAvailability(
      req.workspace!,
      req.workspace!.membershipId,
      query,
    );
    res.status(200).json({ data: { availability }, requestId: req.requestId });
  },

  async replaceMyWeeklySchedule(req: Request, res: Response): Promise<void> {
    const slots = await availabilityService.replaceMyWeeklySchedule(
      req.workspace!,
      req.body as ReplaceWeeklyScheduleInput,
      req.requestId,
    );
    res.status(200).json({ data: { slots }, requestId: req.requestId });
  },

  async createMyException(req: Request, res: Response): Promise<void> {
    const exception = await availabilityService.createMyException(
      req.workspace!,
      req.body as CreateAvailabilityExceptionInput,
      req.requestId,
    );
    res.status(201).json({ data: { exception }, requestId: req.requestId });
  },

  async updateMyException(req: Request, res: Response): Promise<void> {
    const exception = await availabilityService.updateMyException(
      req.workspace!,
      req.params.exceptionId as string,
      req.body as UpdateAvailabilityExceptionInput,
      req.requestId,
    );
    res.status(200).json({ data: { exception }, requestId: req.requestId });
  },

  async deleteMyException(req: Request, res: Response): Promise<void> {
    await availabilityService.deleteMyException(
      req.workspace!,
      req.params.exceptionId as string,
      req.requestId,
    );
    res.status(200).json({ data: { message: 'Availability exception deleted' }, requestId: req.requestId });
  },

  async getMemberAvailability(req: Request, res: Response): Promise<void> {
    const query = availabilityRangeQuerySchema.parse(req.query);
    const availability = await availabilityService.getMemberAvailability(
      req.workspace!,
      req.params.membershipId as string,
      query,
    );
    res.status(200).json({ data: { availability }, requestId: req.requestId });
  },

  async getWorkspaceAvailabilityCalendar(req: Request, res: Response): Promise<void> {
    const query = workspaceAvailabilityCalendarQuerySchema.parse(req.query);
    const calendar = await availabilityService.getWorkspaceAvailabilityCalendar(
      req.workspace!,
      query,
    );
    res.status(200).json({ data: calendar, requestId: req.requestId });
  },

  async checkConflicts(req: Request, res: Response): Promise<void> {
    const query = availabilityConflictsQuerySchema.parse(req.query);
    const result = await availabilityService.checkConflicts(req.workspace!, query);
    res.status(200).json({ data: result, requestId: req.requestId });
  },
};
