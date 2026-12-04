import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  projectsApi,
  type AddProjectMemberInput,
  type CreateProjectInput,
  type ListProjectMembersQuery,
  type ListProjectsQuery,
  type TransferProjectOwnershipInput,
  type UpdateProjectInput,
  type UpdateProjectMemberRoleInput,
} from './api';

export function useProjectsQuery(workspaceId: string, query: ListProjectsQuery = {}) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'projects', 'list', query],
    queryFn: () => projectsApi.list(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useProjectDetailQuery(workspaceId: string, projectId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'projects', 'detail', projectId],
    queryFn: () => projectsApi.get(workspaceId, projectId),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function useProjectMembersQuery(
  workspaceId: string,
  projectId: string,
  query: ListProjectMembersQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'projects', 'members', projectId, query],
    queryFn: () => projectsApi.listMembers(workspaceId, projectId, query),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function useMemberProjectsQuery(workspaceId: string, membershipId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'projects', 'member', membershipId],
    queryFn: () => projectsApi.listMemberProjects(workspaceId, membershipId),
    enabled: Boolean(workspaceId && membershipId),
  });
}

export function useCreateProjectMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjectInput) => projectsApi.create(workspaceId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useUpdateProjectMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProjectInput) => projectsApi.update(workspaceId, projectId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useTransferProjectOwnershipMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TransferProjectOwnershipInput) =>
      projectsApi.transferOwnership(workspaceId, projectId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useArchiveProjectMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => projectsApi.archive(workspaceId, projectId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useRestoreProjectMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => projectsApi.restore(workspaceId, projectId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useAddProjectMemberMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AddProjectMemberInput) =>
      projectsApi.addMember(workspaceId, projectId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useUpdateProjectMemberRoleMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      membershipId,
      input,
    }: {
      membershipId: string;
      input: UpdateProjectMemberRoleInput;
    }) => projectsApi.updateMemberRole(workspaceId, projectId, membershipId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useRemoveProjectMemberMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      projectsApi.removeMember(workspaceId, projectId, membershipId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useLeaveProjectMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => projectsApi.leave(workspaceId, projectId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}
