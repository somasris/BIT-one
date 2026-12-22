import type { z } from 'zod';
import type {
  calendarFeedQuerySchema,
  createCalendarEventSchema,
  createMilestoneSchema,
  listMilestonesQuerySchema,
  upcomingDeadlinesQuerySchema,
  updateCalendarEventSchema,
  updateMilestoneSchema,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  CalendarEventDto,
  CalendarFeedDto,
  MilestoneDetailDto,
  MilestoneSummaryDto,
  PaginationMeta,
  ProjectTimelineDto,
} from '@bitone/types';
import { apiRequest, type ApiRequestOptions } from '../../lib/api-client';

async function requestData<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  const res = await apiRequest<ApiSuccessResponse<T>>(path, options);
  return res.data;
}

function toQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export type ListMilestonesQuery = Partial<z.input<typeof listMilestonesQuerySchema>>;
export type CreateMilestoneInput = z.input<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.input<typeof updateMilestoneSchema>;
export type CreateCalendarEventInput = z.input<typeof createCalendarEventSchema>;
export type UpdateCalendarEventInput = z.input<typeof updateCalendarEventSchema>;
export type CalendarFeedQueryInput = z.input<typeof calendarFeedQuerySchema>;
export type UpcomingDeadlinesQueryInput = Partial<z.input<typeof upcomingDeadlinesQuerySchema>>;

export const milestonesCalendarApi = {
  listWorkspaceMilestones(
    workspaceId: string,
    query: ListMilestonesQuery = {},
  ): Promise<{ items: MilestoneSummaryDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      projectId: query.projectId,
      status: query.status,
      archived: query.archived,
      overdue: query.overdue,
      from: query.from,
      to: query.to,
    });
    return apiRequest<{ data: MilestoneSummaryDto[]; meta: PaginationMeta }>(
      `/api/v1/workspaces/${workspaceId}/milestones${qs}`,
    ).then((res) => ({ items: res.data, meta: res.meta }));
  },

  listProjectMilestones(
    workspaceId: string,
    projectId: string,
    query: ListMilestonesQuery = {},
  ): Promise<{ items: MilestoneSummaryDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      status: query.status,
      archived: query.archived,
      overdue: query.overdue,
    });
    return apiRequest<{ data: MilestoneSummaryDto[]; meta: PaginationMeta }>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/milestones${qs}`,
    ).then((res) => ({ items: res.data, meta: res.meta }));
  },

  async getMilestone(workspaceId: string, milestoneId: string): Promise<MilestoneDetailDto> {
    const data = await requestData<{ milestone: MilestoneDetailDto }>(
      `/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}`,
    );
    return data.milestone;
  },

  async createMilestone(
    workspaceId: string,
    projectId: string,
    input: CreateMilestoneInput,
  ): Promise<MilestoneDetailDto> {
    const data = await requestData<{ milestone: MilestoneDetailDto }>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/milestones`,
      { method: 'POST', body: input },
    );
    return data.milestone;
  },

  async updateMilestone(
    workspaceId: string,
    milestoneId: string,
    input: UpdateMilestoneInput,
  ): Promise<MilestoneDetailDto> {
    const data = await requestData<{ milestone: MilestoneDetailDto }>(
      `/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}`,
      { method: 'PATCH', body: input },
    );
    return data.milestone;
  },

  async completeMilestone(workspaceId: string, milestoneId: string): Promise<MilestoneDetailDto> {
    const data = await requestData<{ milestone: MilestoneDetailDto }>(
      `/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}/complete`,
      { method: 'POST' },
    );
    return data.milestone;
  },

  async reopenMilestone(workspaceId: string, milestoneId: string): Promise<MilestoneDetailDto> {
    const data = await requestData<{ milestone: MilestoneDetailDto }>(
      `/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}/reopen`,
      { method: 'POST' },
    );
    return data.milestone;
  },

  async archiveMilestone(workspaceId: string, milestoneId: string): Promise<MilestoneDetailDto> {
    const data = await requestData<{ milestone: MilestoneDetailDto }>(
      `/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}/archive`,
      { method: 'POST' },
    );
    return data.milestone;
  },

  async restoreMilestone(workspaceId: string, milestoneId: string): Promise<MilestoneDetailDto> {
    const data = await requestData<{ milestone: MilestoneDetailDto }>(
      `/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}/restore`,
      { method: 'POST' },
    );
    return data.milestone;
  },

  async getProjectTimeline(
    workspaceId: string,
    projectId: string,
    includeArchived = false,
  ): Promise<ProjectTimelineDto> {
    const qs = toQueryString({ includeArchived });
    const data = await requestData<{ timeline: ProjectTimelineDto }>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/timeline${qs}`,
    );
    return data.timeline;
  },

  getCalendarFeed(workspaceId: string, query: CalendarFeedQueryInput): Promise<CalendarFeedDto> {
    const qs = toQueryString({
      from: query.from,
      to: query.to,
      scope: query.scope,
      projectId: query.projectId,
      milestoneId: query.milestoneId,
      kinds: Array.isArray(query.kinds) ? query.kinds.join(',') : (query.kinds as string | undefined),
      status: query.status,
      includeArchived: query.includeArchived,
    });
    return requestData<CalendarFeedDto>(`/api/v1/workspaces/${workspaceId}/calendar${qs}`);
  },

  getProjectCalendarFeed(
    workspaceId: string,
    projectId: string,
    query: CalendarFeedQueryInput,
  ): Promise<CalendarFeedDto> {
    const qs = toQueryString({
      from: query.from,
      to: query.to,
      scope: query.scope,
      milestoneId: query.milestoneId,
      kinds: Array.isArray(query.kinds) ? query.kinds.join(',') : (query.kinds as string | undefined),
      status: query.status,
      includeArchived: query.includeArchived,
    });
    return requestData<CalendarFeedDto>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/calendar${qs}`,
    );
  },

  getUpcomingDeadlines(
    workspaceId: string,
    query: UpcomingDeadlinesQueryInput = {},
  ): Promise<CalendarFeedDto> {
    const qs = toQueryString({
      days: query.days,
      limit: query.limit,
      includeOverdue: query.includeOverdue,
      projectId: query.projectId,
    });
    return requestData<CalendarFeedDto>(`/api/v1/workspaces/${workspaceId}/calendar/upcoming${qs}`);
  },

  async getCalendarEvent(workspaceId: string, eventId: string): Promise<CalendarEventDto> {
    const data = await requestData<{ event: CalendarEventDto }>(
      `/api/v1/workspaces/${workspaceId}/calendar/events/${eventId}`,
    );
    return data.event;
  },

  async createCalendarEvent(
    workspaceId: string,
    input: CreateCalendarEventInput,
  ): Promise<CalendarEventDto> {
    const data = await requestData<{ event: CalendarEventDto }>(
      `/api/v1/workspaces/${workspaceId}/calendar/events`,
      { method: 'POST', body: input },
    );
    return data.event;
  },

  async updateCalendarEvent(
    workspaceId: string,
    eventId: string,
    input: UpdateCalendarEventInput,
  ): Promise<CalendarEventDto> {
    const data = await requestData<{ event: CalendarEventDto }>(
      `/api/v1/workspaces/${workspaceId}/calendar/events/${eventId}`,
      { method: 'PATCH', body: input },
    );
    return data.event;
  },

  deleteCalendarEvent(workspaceId: string, eventId: string): Promise<{ message: string }> {
    return requestData<{ message: string }>(
      `/api/v1/workspaces/${workspaceId}/calendar/events/${eventId}`,
      { method: 'DELETE' },
    );
  },
};
