import type { z } from 'zod';
import type {
  assignTaskMemberSchema,
  createTaskCommentSchema,
  createTaskSchema,
  listMyTasksQuerySchema,
  listProjectTasksQuerySchema,
  listTaskAssignmentsQuerySchema,
  transitionTaskStatusSchema,
  updateTaskCommentSchema,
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

export type ListProjectTasksQuery = Partial<z.input<typeof listProjectTasksQuerySchema>>;
export type ListMyTasksQuery = Partial<z.input<typeof listMyTasksQuerySchema>>;
export type ListTaskAssignmentsQuery = Partial<z.input<typeof listTaskAssignmentsQuerySchema>>;
export type CreateTaskInput = z.input<typeof createTaskSchema>;
export type UpdateTaskInput = z.input<typeof updateTaskSchema>;
export type TransitionTaskStatusInput = z.input<typeof transitionTaskStatusSchema>;
export type AssignTaskMemberInput = z.input<typeof assignTaskMemberSchema>;
export type CreateTaskCommentInput = z.input<typeof createTaskCommentSchema>;
export type UpdateTaskCommentInput = z.input<typeof updateTaskCommentSchema>;

export const tasksApi = {
  listProjectTasks(
    workspaceId: string,
    projectId: string,
    query: ListProjectTasksQuery = {},
  ): Promise<{ items: TaskSummaryDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      status: query.status,
      priority: query.priority,
      assigneeMembershipId: query.assigneeMembershipId,
      createdByMe: query.createdByMe,
      overdue: query.overdue,
      dueSoon: query.dueSoon,
      archived: query.archived,
      parentTaskId: query.parentTaskId,
      includeSubtasks: query.includeSubtasks,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    return requestData(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks${qs}`);
  },

  listMyTasks(
    workspaceId: string,
    query: ListMyTasksQuery = {},
  ): Promise<{ items: TaskSummaryDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      scope: query.scope,
      projectId: query.projectId,
      status: query.status,
      priority: query.priority,
      overdue: query.overdue,
      dueSoon: query.dueSoon,
      archived: query.archived,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/me${qs}`);
  },

  listMemberTasks(
    workspaceId: string,
    membershipId: string,
  ): Promise<{ items: TaskSummaryDto[] }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/people/${membershipId}/tasks`);
  },

  get(workspaceId: string, taskId: string): Promise<{ task: TaskDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}`);
  },

  create(
    workspaceId: string,
    projectId: string,
    input: CreateTaskInput,
  ): Promise<{ task: TaskDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks`, {
      method: 'POST',
      body: input,
    });
  },

  update(
    workspaceId: string,
    taskId: string,
    input: UpdateTaskInput,
  ): Promise<{ task: TaskDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: input,
    });
  },

  transitionStatus(
    workspaceId: string,
    taskId: string,
    input: TransitionTaskStatusInput,
  ): Promise<{ task: TaskDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/status`, {
      method: 'POST',
      body: input,
    });
  },

  archive(workspaceId: string, taskId: string): Promise<{ task: TaskDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/archive`, {
      method: 'POST',
    });
  },

  restore(workspaceId: string, taskId: string): Promise<{ task: TaskDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/restore`, {
      method: 'POST',
    });
  },

  listAssignments(
    workspaceId: string,
    taskId: string,
    query: ListTaskAssignmentsQuery = {},
  ): Promise<{ items: TaskAssignmentDto[] }> {
    const qs = toQueryString({ status: query.status });
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/assignments${qs}`);
  },

  assignMember(
    workspaceId: string,
    taskId: string,
    input: AssignTaskMemberInput,
  ): Promise<{ assignment: TaskAssignmentDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/assignments`, {
      method: 'POST',
      body: input,
    });
  },

  unassignMember(
    workspaceId: string,
    taskId: string,
    membershipId: string,
  ): Promise<{ unassigned: boolean }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/tasks/${taskId}/assignments/${membershipId}`,
      { method: 'DELETE' },
    );
  },

  listComments(workspaceId: string, taskId: string): Promise<{ items: TaskCommentDto[] }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/comments`);
  },

  createComment(
    workspaceId: string,
    taskId: string,
    input: CreateTaskCommentInput,
  ): Promise<{ comment: TaskCommentDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/comments`, {
      method: 'POST',
      body: input,
    });
  },

  updateComment(
    workspaceId: string,
    taskId: string,
    commentId: string,
    input: UpdateTaskCommentInput,
  ): Promise<{ comment: TaskCommentDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/comments/${commentId}`, {
      method: 'PATCH',
      body: input,
    });
  },

  deleteComment(
    workspaceId: string,
    taskId: string,
    commentId: string,
  ): Promise<{ deleted: boolean }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/comments/${commentId}`, {
      method: 'DELETE',
    });
  },
};
