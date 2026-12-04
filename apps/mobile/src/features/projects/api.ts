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

export type MobileListProjectsQuery = Partial<z.input<typeof listProjectsQuerySchema>>;
export type MobileCreateProjectInput = z.input<typeof createProjectSchema>;
export type MobileUpdateProjectInput = z.input<typeof updateProjectSchema>;
export type MobileTransferOwnershipInput = z.input<typeof transferProjectOwnershipSchema>;
export type MobileListProjectMembersQuery = Partial<z.input<typeof listProjectMembersQuerySchema>>;
export type MobileAddProjectMemberInput = z.input<typeof addProjectMemberSchema>;
export type MobileUpdateProjectMemberRoleInput = z.input<typeof updateProjectMemberRoleSchema>;

export const mobileProjectsApi = {
  async list(
    workspaceId: string,
    query: MobileListProjectsQuery = {},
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
    const res = await apiRequest<
      ApiSuccessResponse<{ items: ProjectSummaryDto[]; meta: PaginationMeta }>
    >(`/api/v1/workspaces/${workspaceId}/projects${qs}`);
    return res.data;
  },

  async get(workspaceId: string, projectId: string): Promise<{ project: ProjectDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ project: ProjectDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}`,
    );
    return res.data;
  },

  async create(
    workspaceId: string,
    input: MobileCreateProjectInput,
  ): Promise<{ project: ProjectDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ project: ProjectDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/projects`,
      { method: 'POST', body: input },
    );
    return res.data;
  },

  async update(
    workspaceId: string,
    projectId: string,
    input: MobileUpdateProjectInput,
  ): Promise<{ project: ProjectDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ project: ProjectDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}`,
      { method: 'PATCH', body: input },
    );
    return res.data;
  },

  async transferOwnership(
    workspaceId: string,
    projectId: string,
    input: MobileTransferOwnershipInput,
  ): Promise<{ project: ProjectDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ project: ProjectDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/transfer-ownership`,
      { method: 'POST', body: input },
    );
    return res.data;
  },

  async archive(workspaceId: string, projectId: string): Promise<{ project: ProjectDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ project: ProjectDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/archive`,
      { method: 'POST' },
    );
    return res.data;
  },

  async restore(workspaceId: string, projectId: string): Promise<{ project: ProjectDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ project: ProjectDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/restore`,
      { method: 'POST' },
    );
    return res.data;
  },

  async listMembers(
    workspaceId: string,
    projectId: string,
    query: MobileListProjectMembersQuery = {},
  ): Promise<{ items: ProjectMembershipDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      role: query.role,
      status: query.status,
    });
    const res = await apiRequest<
      ApiSuccessResponse<{ items: ProjectMembershipDto[]; meta: PaginationMeta }>
    >(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members${qs}`);
    return res.data;
  },

  async addMember(
    workspaceId: string,
    projectId: string,
    input: MobileAddProjectMemberInput,
  ): Promise<{ member: ProjectMembershipDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ member: ProjectMembershipDto }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/members`,
      { method: 'POST', body: input },
    );
    return res.data;
  },

  async updateMemberRole(
    workspaceId: string,
    projectId: string,
    membershipId: string,
    input: MobileUpdateProjectMemberRoleInput,
  ): Promise<{ member: ProjectMembershipDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ member: ProjectMembershipDto }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${membershipId}`,
      { method: 'PATCH', body: input },
    );
    return res.data;
  },

  async removeMember(
    workspaceId: string,
    projectId: string,
    membershipId: string,
  ): Promise<{ message: string }> {
    const res = await apiRequest<ApiSuccessResponse<{ message: string }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${membershipId}`,
      { method: 'DELETE' },
    );
    return res.data;
  },

  async leave(workspaceId: string, projectId: string): Promise<{ message: string }> {
    const res = await apiRequest<ApiSuccessResponse<{ message: string }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/leave`,
      { method: 'POST' },
    );
    return res.data;
  },

  async listMemberProjects(
    workspaceId: string,
    membershipId: string,
  ): Promise<{ items: ProjectSummaryDto[] }> {
    const res = await apiRequest<ApiSuccessResponse<{ items: ProjectSummaryDto[] }>>(
      `/api/v1/workspaces/${workspaceId}/people/${membershipId}/projects`,
    );
    return res.data;
  },
};
