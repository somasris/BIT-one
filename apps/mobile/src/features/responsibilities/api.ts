import type { z } from 'zod';
import type {
  assignResponsibilitySchema,
  createResponsibilitySchema,
  endResponsibilityAssignmentSchema,
  listResponsibilitiesQuerySchema,
  transferResponsibilitySchema,
  updateResponsibilityAssignmentSchema,
  updateResponsibilitySchema,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  PaginationMeta,
  ResponsibilityAssignmentDto,
  ResponsibilityDetailDto,
  ResponsibilitySummaryDto,
} from '@bitone/types';
import { apiRequest } from '../../lib/api-client';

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

export type MobileListResponsibilitiesQuery = Partial<
  z.input<typeof listResponsibilitiesQuerySchema>
>;
export type MobileCreateResponsibilityInput = z.input<typeof createResponsibilitySchema>;
export type MobileUpdateResponsibilityInput = z.input<typeof updateResponsibilitySchema>;
export type MobileAssignResponsibilityInput = z.input<typeof assignResponsibilitySchema>;
export type MobileUpdateAssignmentInput = z.input<typeof updateResponsibilityAssignmentSchema>;
export type MobileTransferResponsibilityInput = z.input<typeof transferResponsibilitySchema>;
export type MobileEndAssignmentInput = z.input<typeof endResponsibilityAssignmentSchema>;

export const mobileResponsibilitiesApi = {
  async list(
    workspaceId: string,
    query: MobileListResponsibilitiesQuery = {},
  ): Promise<{ items: ResponsibilitySummaryDto[]; pagination: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      category: query.category,
      scopeType: query.scopeType,
      scopeId: query.scopeId,
      status: query.status,
      unassignedOnly: query.unassignedOnly,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    const res = await apiRequest<
      ApiSuccessResponse<{ items: ResponsibilitySummaryDto[]; pagination: PaginationMeta }>
    >(`/api/v1/workspaces/${workspaceId}/responsibilities${qs}`);
    return res.data;
  },

  async get(workspaceId: string, responsibilityId: string): Promise<ResponsibilityDetailDto> {
    const res = await apiRequest<ApiSuccessResponse<{ responsibility: ResponsibilityDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}`,
    );
    return res.data.responsibility;
  },

  async create(
    workspaceId: string,
    body: MobileCreateResponsibilityInput,
  ): Promise<ResponsibilityDetailDto> {
    const res = await apiRequest<ApiSuccessResponse<{ responsibility: ResponsibilityDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/responsibilities`,
      { method: 'POST', body },
    );
    return res.data.responsibility;
  },

  async update(
    workspaceId: string,
    responsibilityId: string,
    body: MobileUpdateResponsibilityInput,
  ): Promise<ResponsibilityDetailDto> {
    const res = await apiRequest<ApiSuccessResponse<{ responsibility: ResponsibilityDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}`,
      { method: 'PATCH', body },
    );
    return res.data.responsibility;
  },

  async archive(workspaceId: string, responsibilityId: string): Promise<ResponsibilityDetailDto> {
    const res = await apiRequest<ApiSuccessResponse<{ responsibility: ResponsibilityDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/archive`,
      { method: 'POST' },
    );
    return res.data.responsibility;
  },

  async unarchive(workspaceId: string, responsibilityId: string): Promise<ResponsibilityDetailDto> {
    const res = await apiRequest<ApiSuccessResponse<{ responsibility: ResponsibilityDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/unarchive`,
      { method: 'POST' },
    );
    return res.data.responsibility;
  },

  async listAssignments(
    workspaceId: string,
    responsibilityId: string,
    includeHistory = false,
  ): Promise<{ items: ResponsibilityAssignmentDto[]; pagination: PaginationMeta }> {
    const qs = toQueryString({ includeHistory, limit: 50 });
    const res = await apiRequest<
      ApiSuccessResponse<{ items: ResponsibilityAssignmentDto[]; pagination: PaginationMeta }>
    >(`/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/assignments${qs}`);
    return res.data;
  },

  async assign(
    workspaceId: string,
    responsibilityId: string,
    body: MobileAssignResponsibilityInput,
  ): Promise<ResponsibilityAssignmentDto> {
    const res = await apiRequest<ApiSuccessResponse<{ assignment: ResponsibilityAssignmentDto }>>(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/assignments`,
      { method: 'POST', body },
    );
    return res.data.assignment;
  },

  async transferAssignment(
    workspaceId: string,
    responsibilityId: string,
    assignmentId: string,
    body: MobileTransferResponsibilityInput,
  ): Promise<ResponsibilityAssignmentDto> {
    const res = await apiRequest<ApiSuccessResponse<{ assignment: ResponsibilityAssignmentDto }>>(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/assignments/${assignmentId}/transfer`,
      { method: 'POST', body },
    );
    return res.data.assignment;
  },

  async endAssignment(
    workspaceId: string,
    responsibilityId: string,
    assignmentId: string,
    body: MobileEndAssignmentInput,
  ): Promise<ResponsibilityAssignmentDto> {
    const res = await apiRequest<ApiSuccessResponse<{ assignment: ResponsibilityAssignmentDto }>>(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/assignments/${assignmentId}/end`,
      { method: 'POST', body },
    );
    return res.data.assignment;
  },

  async listMemberResponsibilities(
    workspaceId: string,
    membershipId: string,
    includeHistory = false,
  ): Promise<ResponsibilityAssignmentDto[]> {
    const qs = toQueryString({ includeHistory });
    const res = await apiRequest<ApiSuccessResponse<{ items: ResponsibilityAssignmentDto[] }>>(
      `/api/v1/workspaces/${workspaceId}/people/${membershipId}/responsibilities${qs}`,
    );
    return res.data.items;
  },
};
