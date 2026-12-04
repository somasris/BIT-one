import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  mobileProjectsApi,
  type MobileAddProjectMemberInput,
  type MobileCreateProjectInput,
  type MobileListProjectMembersQuery,
  type MobileListProjectsQuery,
  type MobileTransferOwnershipInput,
  type MobileUpdateProjectInput,
  type MobileUpdateProjectMemberRoleInput,
} from './api';

export function useMobileProjectsQuery(workspaceId: string, query: MobileListProjectsQuery = {}) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'projects', 'list', query],
    queryFn: () => mobileProjectsApi.list(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMobileProjectDetailQuery(workspaceId: string, projectId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'projects', 'detail', projectId],
    queryFn: () => mobileProjectsApi.get(workspaceId, projectId),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function useMobileProjectMembersQuery(
  workspaceId: string,
  projectId: string,
  query: MobileListProjectMembersQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'projects', 'members', projectId, query],
    queryFn: () => mobileProjectsApi.listMembers(workspaceId, projectId, query),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function useMobileMemberProjectsQuery(workspaceId: string, membershipId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'projects', 'member', membershipId],
    queryFn: () => mobileProjectsApi.listMemberProjects(workspaceId, membershipId),
    enabled: Boolean(workspaceId && membershipId),
  });
}

export function useMobileCreateProjectMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MobileCreateProjectInput) => mobileProjectsApi.create(workspaceId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useMobileUpdateProjectMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MobileUpdateProjectInput) =>
      mobileProjectsApi.update(workspaceId, projectId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useMobileTransferOwnershipMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MobileTransferOwnershipInput) =>
      mobileProjectsApi.transferOwnership(workspaceId, projectId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useMobileArchiveProjectMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobileProjectsApi.archive(workspaceId, projectId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useMobileRestoreProjectMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobileProjectsApi.restore(workspaceId, projectId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useMobileAddProjectMemberMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MobileAddProjectMemberInput) =>
      mobileProjectsApi.addMember(workspaceId, projectId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useMobileUpdateProjectMemberRoleMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      membershipId,
      input,
    }: {
      membershipId: string;
      input: MobileUpdateProjectMemberRoleInput;
    }) => mobileProjectsApi.updateMemberRole(workspaceId, projectId, membershipId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
    },
  });
}

export function useMobileRemoveProjectMemberMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      mobileProjectsApi.removeMember(workspaceId, projectId, membershipId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useMobileLeaveProjectMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobileProjectsApi.leave(workspaceId, projectId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'projects'] });
      await qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}
