import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  tasksApi,
  type AssignTaskMemberInput,
  type CreateTaskCommentInput,
  type CreateTaskInput,
  type ListMyTasksQuery,
  type ListProjectTasksQuery,
  type ListTaskAssignmentsQuery,
  type TransitionTaskStatusInput,
  type UpdateTaskCommentInput,
  type UpdateTaskInput,
} from './api';

export function useProjectTasksQuery(
  workspaceId: string,
  projectId: string,
  query: ListProjectTasksQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'tasks', 'project', projectId, query],
    queryFn: () => tasksApi.listProjectTasks(workspaceId, projectId, query),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function useMyTasksQuery(workspaceId: string, query: ListMyTasksQuery = {}) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'tasks', 'me', query],
    queryFn: () => tasksApi.listMyTasks(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMemberTasksQuery(workspaceId: string, membershipId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'tasks', 'member', membershipId],
    queryFn: () => tasksApi.listMemberTasks(workspaceId, membershipId),
    enabled: Boolean(workspaceId && membershipId),
  });
}

export function useTaskDetailQuery(workspaceId: string, taskId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'tasks', 'detail', taskId],
    queryFn: () => tasksApi.get(workspaceId, taskId),
    enabled: Boolean(workspaceId && taskId),
  });
}

export function useTaskAssignmentsQuery(
  workspaceId: string,
  taskId: string,
  query: ListTaskAssignmentsQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'tasks', 'assignments', taskId, query],
    queryFn: () => tasksApi.listAssignments(workspaceId, taskId, query),
    enabled: Boolean(workspaceId && taskId),
  });
}

export function useTaskCommentsQuery(workspaceId: string, taskId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'tasks', 'comments', taskId],
    queryFn: () => tasksApi.listComments(workspaceId, taskId),
    enabled: Boolean(workspaceId && taskId),
  });
}

export function useCreateTaskMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTaskInput) => tasksApi.create(workspaceId, projectId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useUpdateTaskMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateTaskInput) => tasksApi.update(workspaceId, taskId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useTransitionTaskStatusMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TransitionTaskStatusInput) =>
      tasksApi.transitionStatus(workspaceId, taskId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useArchiveTaskMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => tasksApi.archive(workspaceId, taskId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useRestoreTaskMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => tasksApi.restore(workspaceId, taskId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useAssignTaskMemberMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AssignTaskMemberInput) => tasksApi.assignMember(workspaceId, taskId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useUnassignTaskMemberMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) => tasksApi.unassignMember(workspaceId, taskId, membershipId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useCreateTaskCommentMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTaskCommentInput) =>
      tasksApi.createComment(workspaceId, taskId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useUpdateTaskCommentMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, input }: { commentId: string; input: UpdateTaskCommentInput }) =>
      tasksApi.updateComment(workspaceId, taskId, commentId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useDeleteTaskCommentMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => tasksApi.deleteComment(workspaceId, taskId, commentId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'tasks'] });
    },
  });
}
