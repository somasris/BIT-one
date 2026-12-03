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

export type ListResponsibilitiesQuery = Partial<z.input<typeof listResponsibilitiesQuerySchema>>;
export type CreateResponsibilityInput = z.input<typeof createResponsibilitySchema>;
export type UpdateResponsibilityInput = z.input<typeof updateResponsibilitySchema>;
export type AssignResponsibilityInput = z.input<typeof assignResponsibilitySchema>;
export type UpdateAssignmentInput = z.input<typeof updateResponsibilityAssignmentSchema>;
export type TransferResponsibilityInput = z.input<typeof transferResponsibilitySchema>;
export type EndAssignmentInput = z.input<typeof endResponsibilityAssignmentSchema>;

export const responsibilitiesApi = {
  list(
    workspaceId: string,
    query: ListResponsibilitiesQuery = {},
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
    return requestData(`/api/v1/workspaces/${workspaceId}/responsibilities${qs}`);
  },

  get(
    workspaceId: string,
    responsibilityId: string,
  ): Promise<{ responsibility: ResponsibilityDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}`);
  },

  create(
    workspaceId: string,
    body: CreateResponsibilityInput,
  ): Promise<{ responsibility: ResponsibilityDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/responsibilities`, {
      method: 'POST',
      body,
    });
  },

  update(
    workspaceId: string,
    responsibilityId: string,
    body: UpdateResponsibilityInput,
  ): Promise<{ responsibility: ResponsibilityDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}`, {
      method: 'PATCH',
      body,
    });
  },

  archive(
    workspaceId: string,
    responsibilityId: string,
  ): Promise<{ responsibility: ResponsibilityDetailDto }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/archive`,
      { method: 'POST' },
    );
  },

  unarchive(
    workspaceId: string,
    responsibilityId: string,
  ): Promise<{ responsibility: ResponsibilityDetailDto }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/unarchive`,
      { method: 'POST' },
    );
  },

  listAssignments(
    workspaceId: string,
    responsibilityId: string,
    includeHistory = false,
  ): Promise<{ items: ResponsibilityAssignmentDto[]; pagination: PaginationMeta }> {
    const qs = toQueryString({ includeHistory, limit: 50 });
    return requestData(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/assignments${qs}`,
    );
  },

  assign(
    workspaceId: string,
    responsibilityId: string,
    body: AssignResponsibilityInput,
  ): Promise<{ assignment: ResponsibilityAssignmentDto }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/assignments`,
      { method: 'POST', body },
    );
  },

  updateAssignment(
    workspaceId: string,
    responsibilityId: string,
    assignmentId: string,
    body: UpdateAssignmentInput,
  ): Promise<{ assignment: ResponsibilityAssignmentDto }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/assignments/${assignmentId}`,
      { method: 'PATCH', body },
    );
  },

  transferAssignment(
    workspaceId: string,
    responsibilityId: string,
    assignmentId: string,
    body: TransferResponsibilityInput,
  ): Promise<{ assignment: ResponsibilityAssignmentDto }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/assignments/${assignmentId}/transfer`,
      { method: 'POST', body },
    );
  },

  endAssignment(
    workspaceId: string,
    responsibilityId: string,
    assignmentId: string,
    body: EndAssignmentInput,
  ): Promise<{ assignment: ResponsibilityAssignmentDto }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/responsibilities/${responsibilityId}/assignments/${assignmentId}/end`,
      { method: 'POST', body },
    );
  },

  listMemberResponsibilities(
    workspaceId: string,
    membershipId: string,
    includeHistory = false,
  ): Promise<{ items: ResponsibilityAssignmentDto[] }> {
    const qs = toQueryString({ includeHistory });
    return requestData(
      `/api/v1/workspaces/${workspaceId}/people/${membershipId}/responsibilities${qs}`,
    );
  },
};
