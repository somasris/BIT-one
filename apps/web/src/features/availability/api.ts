import type { z } from 'zod';
import type {
  availabilityConflictsQuerySchema,
  availabilityRangeQuerySchema,
  createAvailabilityExceptionSchema,
  replaceWeeklyScheduleSchema,
  updateAvailabilityExceptionSchema,
  workspaceAvailabilityCalendarQuerySchema,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  AvailabilityConflictsResponseDto,
  AvailabilityExceptionDto,
  AvailabilityScheduleSlotDto,
  MemberAvailabilityOverviewDto,
  WorkspaceAvailabilityCalendarDto,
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

export type AvailabilityRangeQueryInput = z.input<typeof availabilityRangeQuerySchema>;
export type ReplaceWeeklyScheduleInput = z.input<typeof replaceWeeklyScheduleSchema>;
export type CreateAvailabilityExceptionInput = z.input<typeof createAvailabilityExceptionSchema>;
export type UpdateAvailabilityExceptionInput = z.input<typeof updateAvailabilityExceptionSchema>;
export type WorkspaceAvailabilityCalendarQueryInput = z.input<
  typeof workspaceAvailabilityCalendarQuerySchema
>;
export type AvailabilityConflictsQueryInput = z.input<typeof availabilityConflictsQuerySchema>;

export const availabilityApi = {
  async getMyAvailability(
    workspaceId: string,
    query: AvailabilityRangeQueryInput = {},
  ): Promise<MemberAvailabilityOverviewDto> {
    const qs = toQueryString({ from: query.from, to: query.to });
    const data = await requestData<{ availability: MemberAvailabilityOverviewDto }>(
      `/api/v1/workspaces/${workspaceId}/availability/me${qs}`,
    );
    return data.availability;
  },

  async replaceMyWeeklySchedule(
    workspaceId: string,
    input: ReplaceWeeklyScheduleInput,
  ): Promise<AvailabilityScheduleSlotDto[]> {
    const data = await requestData<{ slots: AvailabilityScheduleSlotDto[] }>(
      `/api/v1/workspaces/${workspaceId}/availability/me/schedule`,
      { method: 'PUT', body: input },
    );
    return data.slots;
  },

  async createMyException(
    workspaceId: string,
    input: CreateAvailabilityExceptionInput,
  ): Promise<AvailabilityExceptionDto> {
    const data = await requestData<{ exception: AvailabilityExceptionDto }>(
      `/api/v1/workspaces/${workspaceId}/availability/me/exceptions`,
      { method: 'POST', body: input },
    );
    return data.exception;
  },

  async updateMyException(
    workspaceId: string,
    exceptionId: string,
    input: UpdateAvailabilityExceptionInput,
  ): Promise<AvailabilityExceptionDto> {
    const data = await requestData<{ exception: AvailabilityExceptionDto }>(
      `/api/v1/workspaces/${workspaceId}/availability/me/exceptions/${exceptionId}`,
      { method: 'PATCH', body: input },
    );
    return data.exception;
  },

  deleteMyException(workspaceId: string, exceptionId: string): Promise<{ message: string }> {
    return requestData<{ message: string }>(
      `/api/v1/workspaces/${workspaceId}/availability/me/exceptions/${exceptionId}`,
      { method: 'DELETE' },
    );
  },

  async getMemberAvailability(
    workspaceId: string,
    membershipId: string,
    query: AvailabilityRangeQueryInput = {},
  ): Promise<MemberAvailabilityOverviewDto> {
    const qs = toQueryString({ from: query.from, to: query.to });
    const data = await requestData<{ availability: MemberAvailabilityOverviewDto }>(
      `/api/v1/workspaces/${workspaceId}/people/${membershipId}/availability${qs}`,
    );
    return data.availability;
  },

  getWorkspaceCalendar(
    workspaceId: string,
    query: WorkspaceAvailabilityCalendarQueryInput,
  ): Promise<WorkspaceAvailabilityCalendarDto> {
    const qs = toQueryString({
      from: query.from,
      to: query.to,
      membershipId: query.membershipId,
      groupId: query.groupId,
      department: query.department,
      status: query.status,
    });
    return requestData<WorkspaceAvailabilityCalendarDto>(
      `/api/v1/workspaces/${workspaceId}/availability/calendar${qs}`,
    );
  },

  checkConflicts(
    workspaceId: string,
    query: AvailabilityConflictsQueryInput,
  ): Promise<AvailabilityConflictsResponseDto> {
    const membershipIds = Array.isArray(query.membershipIds)
      ? query.membershipIds.join(',')
      : query.membershipIds;
    const qs = toQueryString({
      membershipIds,
      from: query.from,
      to: query.to,
    });
    return requestData<AvailabilityConflictsResponseDto>(
      `/api/v1/workspaces/${workspaceId}/availability/conflicts${qs}`,
    );
  },
};
