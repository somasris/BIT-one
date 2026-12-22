import type { Request, Response } from 'express';
import {
  calendarFeedQuerySchema,
  listMilestonesQuerySchema,
  projectTimelineQuerySchema,
  upcomingDeadlinesQuerySchema,
  type CreateCalendarEventInput,
  type CreateMilestoneInput,
  type UpdateCalendarEventInput,
  type UpdateMilestoneInput,
} from '@bitone/shared';
import { calendarEventsService } from './calendar-events.service.js';
import { calendarQueryService } from './calendar-query.service.js';
import { milestonesService } from './milestones.service.js';

export const milestonesCalendarController = {
  async listWorkspaceMilestones(req: Request, res: Response): Promise<void> {
    const query = listMilestonesQuerySchema.parse(req.query);
    const { items, meta } = await milestonesService.listWorkspaceMilestones(req.workspace!, query);
    res.status(200).json({ data: items, meta, requestId: req.requestId });
  },

  async listProjectMilestones(req: Request, res: Response): Promise<void> {
    const query = listMilestonesQuerySchema.parse(req.query);
    const { items, meta } = await milestonesService.listProjectMilestones(
      req.workspace!,
      req.params.projectId as string,
      query,
    );
    res.status(200).json({ data: items, meta, requestId: req.requestId });
  },

  async createMilestone(req: Request, res: Response): Promise<void> {
    const milestone = await milestonesService.createMilestone(
      req.workspace!,
      req.params.projectId as string,
      req.body as CreateMilestoneInput,
      req.requestId,
    );
    res.status(201).json({ data: { milestone }, requestId: req.requestId });
  },

  async getMilestone(req: Request, res: Response): Promise<void> {
    const milestone = await milestonesService.getMilestone(
      req.workspace!,
      req.params.milestoneId as string,
    );
    res.status(200).json({ data: { milestone }, requestId: req.requestId });
  },

  async updateMilestone(req: Request, res: Response): Promise<void> {
    const milestone = await milestonesService.updateMilestone(
      req.workspace!,
      req.params.milestoneId as string,
      req.body as UpdateMilestoneInput,
      req.requestId,
    );
    res.status(200).json({ data: { milestone }, requestId: req.requestId });
  },

  async completeMilestone(req: Request, res: Response): Promise<void> {
    const milestone = await milestonesService.completeMilestone(
      req.workspace!,
      req.params.milestoneId as string,
      req.requestId,
    );
    res.status(200).json({ data: { milestone }, requestId: req.requestId });
  },

  async reopenMilestone(req: Request, res: Response): Promise<void> {
    const milestone = await milestonesService.reopenMilestone(
      req.workspace!,
      req.params.milestoneId as string,
      req.requestId,
    );
    res.status(200).json({ data: { milestone }, requestId: req.requestId });
  },

  async archiveMilestone(req: Request, res: Response): Promise<void> {
    const milestone = await milestonesService.archiveMilestone(
      req.workspace!,
      req.params.milestoneId as string,
      req.requestId,
    );
    res.status(200).json({ data: { milestone }, requestId: req.requestId });
  },

  async restoreMilestone(req: Request, res: Response): Promise<void> {
    const milestone = await milestonesService.restoreMilestone(
      req.workspace!,
      req.params.milestoneId as string,
      req.requestId,
    );
    res.status(200).json({ data: { milestone }, requestId: req.requestId });
  },

  async getProjectTimeline(req: Request, res: Response): Promise<void> {
    const query = projectTimelineQuerySchema.parse(req.query);
    const timeline = await milestonesService.getProjectTimeline(
      req.workspace!,
      req.params.projectId as string,
      query.includeArchived,
    );
    res.status(200).json({ data: { timeline }, requestId: req.requestId });
  },

  async getWorkspaceCalendar(req: Request, res: Response): Promise<void> {
    const query = calendarFeedQuerySchema.parse(req.query);
    const feed = await calendarQueryService.getCalendarFeed(req.workspace!, query);
    res.status(200).json({ data: feed, requestId: req.requestId });
  },

  async getProjectCalendar(req: Request, res: Response): Promise<void> {
    const query = calendarFeedQuerySchema.parse(req.query);
    const feed = await calendarQueryService.getCalendarFeed(
      req.workspace!,
      query,
      req.params.projectId as string,
    );
    res.status(200).json({ data: feed, requestId: req.requestId });
  },

  async getUpcomingDeadlines(req: Request, res: Response): Promise<void> {
    const query = upcomingDeadlinesQuerySchema.parse(req.query);
    const feed = await calendarQueryService.getUpcomingDeadlines(req.workspace!, query);
    res.status(200).json({ data: feed, requestId: req.requestId });
  },

  async createCalendarEvent(req: Request, res: Response): Promise<void> {
    const event = await calendarEventsService.createEvent(
      req.workspace!,
      req.body as CreateCalendarEventInput,
      req.requestId,
    );
    res.status(201).json({ data: { event }, requestId: req.requestId });
  },

  async getCalendarEvent(req: Request, res: Response): Promise<void> {
    const event = await calendarEventsService.getEvent(
      req.workspace!,
      req.params.eventId as string,
    );
    res.status(200).json({ data: { event }, requestId: req.requestId });
  },

  async updateCalendarEvent(req: Request, res: Response): Promise<void> {
    const event = await calendarEventsService.updateEvent(
      req.workspace!,
      req.params.eventId as string,
      req.body as UpdateCalendarEventInput,
      req.requestId,
    );
    res.status(200).json({ data: { event }, requestId: req.requestId });
  },

  async deleteCalendarEvent(req: Request, res: Response): Promise<void> {
    await calendarEventsService.deleteEvent(
      req.workspace!,
      req.params.eventId as string,
      req.requestId,
    );
    res.status(200).json({ data: { message: 'Calendar event deleted' }, requestId: req.requestId });
  },
};
