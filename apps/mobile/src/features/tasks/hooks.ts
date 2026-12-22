import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  mobileTasksApi,
  type MobileAssignTaskMemberInput,
  type MobileCreateTaskCommentInput,
  type MobileCreateTaskInput,
  type MobileListMyTasksQuery,
  type MobileListProjectTasksQuery,
  type MobileListTaskAssignmentsQuery,
  type MobileTransitionTaskStatusInput,
  type MobileUpdateTaskInput,
} from './api';

export function useMobileProjectTasksQuery(
  workspaceId: string,
  projectId: string,
  query: MobileListProjectTasksQuery = {},
) {
  return useQuery({
    queryKey: ['mobile', 'workspace', workspaceId, 'tasks', 'project', projectId, query],
    queryFn: () => mobileTasksApi.listProjectTasks(workspaceId, projectId, query),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function useMobileMyTasksQuery(workspaceId: string, query: MobileListMyTasksQuery = {}) {
  return useQuery({
    queryKey: ['mobile', 'workspace', workspaceId, 'tasks', 'me', query],
    queryFn: () => mobileTasksApi.listMyTasks(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMobileMemberTasksQuery(workspaceId: string, membershipId: string) {
  return useQuery({
    queryKey: ['mobile', 'workspace', workspaceId, 'tasks', 'member', membershipId],
    queryFn: () => mobileTasksApi.listMemberTasks(workspaceId, membershipId),
    enabled: Boolean(workspaceId && membershipId),
  });
}

export function useMobileTaskDetailQuery(workspaceId: string, taskId: string) {
  return useQuery({
    queryKey: ['mobile', 'workspace', workspaceId, 'tasks', 'detail', taskId],
    queryFn: () => mobileTasksApi.get(workspaceId, taskId),
    enabled: Boolean(workspaceId && taskId),
  });
}

export function useMobileTaskAssignmentsQuery(
  workspaceId: string,
  taskId: string,
  query: MobileListTaskAssignmentsQuery = {},
) {
  return useQuery({
    queryKey: ['mobile', 'workspace', workspaceId, 'tasks', 'assignments', taskId, query],
    queryFn: () => mobileTasksApi.listAssignments(workspaceId, taskId, query),
    enabled: Boolean(workspaceId && taskId),
  });
}

export function useMobileTaskCommentsQuery(workspaceId: string, taskId: string) {
  return useQuery({
    queryKey: ['mobile', 'workspace', workspaceId, 'tasks', 'comments', taskId],
    queryFn: () => mobileTasksApi.listComments(workspaceId, taskId),
    enabled: Boolean(workspaceId && taskId),
  });
}

export function useMobileCreateTaskMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MobileCreateTaskInput) => mobileTasksApi.create(workspaceId, projectId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['mobile', 'workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useMobileUpdateTaskMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MobileUpdateTaskInput) => mobileTasksApi.update(workspaceId, taskId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['mobile', 'workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useMobileTransitionTaskStatusMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MobileTransitionTaskStatusInput) =>
      mobileTasksApi.transitionStatus(workspaceId, taskId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['mobile', 'workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useMobileArchiveTaskMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobileTasksApi.archive(workspaceId, taskId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['mobile', 'workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useMobileRestoreTaskMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobileTasksApi.restore(workspaceId, taskId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['mobile', 'workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useMobileAssignTaskMemberMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MobileAssignTaskMemberInput) =>
      mobileTasksApi.assignMember(workspaceId, taskId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['mobile', 'workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useMobileUnassignTaskMemberMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      mobileTasksApi.unassignMember(workspaceId, taskId, membershipId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['mobile', 'workspace', workspaceId, 'tasks'] });
    },
  });
}

export function useMobileCreateTaskCommentMutation(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MobileCreateTaskCommentInput) =>
      mobileTasksApi.createComment(workspaceId, taskId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['mobile', 'workspace', workspaceId, 'tasks'] });
    },
  });
}
