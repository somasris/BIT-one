import type { z } from 'zod';
import type {
  assignTaskMemberSchema,
  createTaskCommentSchema,
  createTaskSchema,
  listMyTasksQuerySchema,
  listProjectTasksQuerySchema,
  listTaskAssignmentsQuerySchema,
  transitionTaskStatusSchema,
  updateTaskSchema,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  PaginationMeta,
  TaskAssignmentDto,
  TaskCommentDto,
  TaskDetailDto,
  TaskSummaryDto,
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

export type MobileListProjectTasksQuery = Partial<z.input<typeof listProjectTasksQuerySchema>>;
export type MobileListMyTasksQuery = Partial<z.input<typeof listMyTasksQuerySchema>>;
export type MobileListTaskAssignmentsQuery = Partial<z.input<typeof listTaskAssignmentsQuerySchema>>;
export type MobileCreateTaskInput = z.input<typeof createTaskSchema>;
export type MobileUpdateTaskInput = z.input<typeof updateTaskSchema>;
export type MobileTransitionTaskStatusInput = z.input<typeof transitionTaskStatusSchema>;
export type MobileAssignTaskMemberInput = z.input<typeof assignTaskMemberSchema>;
export type MobileCreateTaskCommentInput = z.input<typeof createTaskCommentSchema>;

export const mobileTasksApi = {
  async listProjectTasks(
    workspaceId: string,
    projectId: string,
    query: MobileListProjectTasksQuery = {},
  ): Promise<{ items: TaskSummaryDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      status: query.status,
      priority: query.priority,
      overdue: query.overdue,
      dueSoon: query.dueSoon,
      archived: query.archived,
    });
    const res = await apiRequest<
      ApiSuccessResponse<{ items: TaskSummaryDto[]; meta: PaginationMeta }>
    >(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks${qs}`);
    return res.data;
  },

  async listMyTasks(
    workspaceId: string,
    query: MobileListMyTasksQuery = {},
  ): Promise<{ items: TaskSummaryDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      scope: query.scope,
      status: query.status,
      priority: query.priority,
      overdue: query.overdue,
      dueSoon: query.dueSoon,
      archived: query.archived,
    });
    const res = await apiRequest<
      ApiSuccessResponse<{ items: TaskSummaryDto[]; meta: PaginationMeta }>
    >(`/api/v1/workspaces/${workspaceId}/tasks/me${qs}`);
    return res.data;
  },

  async listMemberTasks(
    workspaceId: string,
    membershipId: string,
  ): Promise<{ items: TaskSummaryDto[] }> {
    const res = await apiRequest<ApiSuccessResponse<{ items: TaskSummaryDto[] }>>(
      `/api/v1/workspaces/${workspaceId}/people/${membershipId}/tasks`,
    );
    return res.data;
  },

  async get(workspaceId: string, taskId: string): Promise<{ task: TaskDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ task: TaskDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}`,
    );
    return res.data;
  },

  async create(
    workspaceId: string,
    projectId: string,
    input: MobileCreateTaskInput,
  ): Promise<{ task: TaskDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ task: TaskDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks`,
      { method: 'POST', body: input },
    );
    return res.data;
  },

  async update(
    workspaceId: string,
    taskId: string,
    input: MobileUpdateTaskInput,
  ): Promise<{ task: TaskDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ task: TaskDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}`,
      { method: 'PATCH', body: input },
    );
    return res.data;
  },

  async transitionStatus(
    workspaceId: string,
    taskId: string,
    input: MobileTransitionTaskStatusInput,
  ): Promise<{ task: TaskDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ task: TaskDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}/status`,
      { method: 'POST', body: input },
    );
    return res.data;
  },

  async archive(workspaceId: string, taskId: string): Promise<{ task: TaskDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ task: TaskDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}/archive`,
      { method: 'POST' },
    );
    return res.data;
  },

  async restore(workspaceId: string, taskId: string): Promise<{ task: TaskDetailDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ task: TaskDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}/restore`,
      { method: 'POST' },
    );
    return res.data;
  },

  async listAssignments(
    workspaceId: string,
    taskId: string,
    query: MobileListTaskAssignmentsQuery = {},
  ): Promise<{ items: TaskAssignmentDto[] }> {
    const qs = toQueryString({ status: query.status });
    const res = await apiRequest<ApiSuccessResponse<{ items: TaskAssignmentDto[] }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}/assignments${qs}`,
    );
    return res.data;
  },

  async assignMember(
    workspaceId: string,
    taskId: string,
    input: MobileAssignTaskMemberInput,
  ): Promise<{ assignment: TaskAssignmentDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ assignment: TaskAssignmentDto }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}/assignments`,
      { method: 'POST', body: input },
    );
    return res.data;
  },

  async unassignMember(
    workspaceId: string,
    taskId: string,
    membershipId: string,
  ): Promise<{ unassigned: boolean }> {
    const res = await apiRequest<ApiSuccessResponse<{ unassigned: boolean }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}/assignments/${membershipId}`,
      { method: 'DELETE' },
    );
    return res.data;
  },

  async listComments(workspaceId: string, taskId: string): Promise<{ items: TaskCommentDto[] }> {
    const res = await apiRequest<ApiSuccessResponse<{ items: TaskCommentDto[] }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}/comments`,
    );
    return res.data;
  },

  async createComment(
    workspaceId: string,
    taskId: string,
    input: MobileCreateTaskCommentInput,
  ): Promise<{ comment: TaskCommentDto }> {
    const res = await apiRequest<ApiSuccessResponse<{ comment: TaskCommentDto }>>(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}/comments`,
      { method: 'POST', body: input },
    );
    return res.data;
  },
};
