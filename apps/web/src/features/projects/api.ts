import type { z } from 'zod';
import type {
  addProjectMemberSchema,
  createProjectSchema,
  listProjectMembersQuerySchema,
  listProjectsQuerySchema,
  transferProjectOwnershipSchema,
  updateProjectMemberRoleSchema,
  updateProjectSchema,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  PaginationMeta,
  ProjectDetailDto,
  ProjectMembershipDto,
  ProjectSummaryDto,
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

export type ListProjectsQuery = Partial<z.input<typeof listProjectsQuerySchema>>;
export type CreateProjectInput = z.input<typeof createProjectSchema>;
export type UpdateProjectInput = z.input<typeof updateProjectSchema>;
export type TransferProjectOwnershipInput = z.input<typeof transferProjectOwnershipSchema>;
export type ListProjectMembersQuery = Partial<z.input<typeof listProjectMembersQuerySchema>>;
export type AddProjectMemberInput = z.input<typeof addProjectMemberSchema>;
export type UpdateProjectMemberRoleInput = z.input<typeof updateProjectMemberRoleSchema>;

export const projectsApi = {
  list(
    workspaceId: string,
    query: ListProjectsQuery = {},
  ): Promise<{ items: ProjectSummaryDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      visibility: query.visibility,
      status: query.status,
      archived: query.archived,
      membership: query.membership,
      ownerMembershipId: query.ownerMembershipId,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    return requestData(`/api/v1/workspaces/${workspaceId}/projects${qs}`);
  },

  get(workspaceId: string, projectId: string): Promise<{ project: ProjectDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`);
  },

  create(workspaceId: string, input: CreateProjectInput): Promise<{ project: ProjectDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/projects`, {
      method: 'POST',
      body: input,
    });
  },

  update(
    workspaceId: string,
    projectId: string,
    input: UpdateProjectInput,
  ): Promise<{ project: ProjectDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`, {
      method: 'PATCH',
      body: input,
    });
  },

  transferOwnership(
    workspaceId: string,
    projectId: string,
    input: TransferProjectOwnershipInput,
  ): Promise<{ project: ProjectDetailDto }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/transfer-ownership`,
      {
        method: 'POST',
        body: input,
      },
    );
  },

  archive(workspaceId: string, projectId: string): Promise<{ project: ProjectDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/archive`, {
      method: 'POST',
    });
  },

  restore(workspaceId: string, projectId: string): Promise<{ project: ProjectDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/restore`, {
      method: 'POST',
    });
  },

  listMembers(
    workspaceId: string,
    projectId: string,
    query: ListProjectMembersQuery = {},
  ): Promise<{ items: ProjectMembershipDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      role: query.role,
      status: query.status,
    });
    return requestData(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members${qs}`);
  },

  addMember(
    workspaceId: string,
    projectId: string,
    input: AddProjectMemberInput,
  ): Promise<{ member: ProjectMembershipDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members`, {
      method: 'POST',
      body: input,
    });
  },

  updateMemberRole(
    workspaceId: string,
    projectId: string,
    membershipId: string,
    input: UpdateProjectMemberRoleInput,
  ): Promise<{ member: ProjectMembershipDto }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${membershipId}`,
      {
        method: 'PATCH',
        body: input,
      },
    );
  },

  removeMember(
    workspaceId: string,
    projectId: string,
    membershipId: string,
  ): Promise<{ message: string }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${membershipId}`,
      {
        method: 'DELETE',
      },
    );
  },

  leave(workspaceId: string, projectId: string): Promise<{ message: string }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/leave`, {
      method: 'POST',
    });
  },

  listMemberProjects(
    workspaceId: string,
    membershipId: string,
  ): Promise<{ items: ProjectSummaryDto[] }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/people/${membershipId}/projects`);
  },
};
