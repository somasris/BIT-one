import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateWorkspaceInput,
  CreateWorkspaceInvitationInput,
  UpdateWorkspaceInput,
  UpdateWorkspaceMembershipInput,
  UpdateWorkspaceSettingsInput,
} from '@bitone/shared';
import { useAuthStore } from '../../stores/auth.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { rbacKeys } from '../rbac/hooks';
import { workspaceApi } from './api';

export const workspaceKeys = {
  all: ['workspaces'] as const,
  list: (includeInactive = false) => ['workspaces', 'list', includeInactive] as const,
  detail: (workspaceId: string) => ['workspace', workspaceId, 'detail'] as const,
  settings: (workspaceId: string) => ['workspace', workspaceId, 'settings'] as const,
  members: (workspaceId: string) => ['workspace', workspaceId, 'members'] as const,
  invitations: (workspaceId: string) => ['workspace', workspaceId, 'invitations'] as const,
  myInvitations: ['workspaces', 'my-invitations'] as const,
};

export function useWorkspacesQuery(includeInactive = false) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: workspaceKeys.list(includeInactive),
    queryFn: async () => {
      const res = await workspaceApi.listWorkspaces(includeInactive);
      return res.workspaces;
    },
    enabled: Boolean(user),
  });
}

export function useWorkspaceDetailQuery(workspaceId: string | null) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: workspaceKeys.detail(workspaceId ?? ''),
    queryFn: async () => {
      const res = await workspaceApi.getWorkspace(workspaceId!);
      return res.workspace;
    },
    enabled: Boolean(user && workspaceId),
  });
}

export function useWorkspaceSettingsQuery(workspaceId: string | null) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: workspaceKeys.settings(workspaceId ?? ''),
    queryFn: async () => {
      const res = await workspaceApi.getSettings(workspaceId!);
      return res.settings;
    },
    enabled: Boolean(user && workspaceId),
  });
}

export function useWorkspaceMembersQuery(workspaceId: string | null) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: workspaceKeys.members(workspaceId ?? ''),
    queryFn: async () => {
      const res = await workspaceApi.listMembers(workspaceId!);
      return res.members;
    },
    enabled: Boolean(user && workspaceId),
  });
}

export function useWorkspaceInvitationsQuery(workspaceId: string | null) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: workspaceKeys.invitations(workspaceId ?? ''),
    queryFn: async () => {
      const res = await workspaceApi.listInvitations(workspaceId!);
      return res.invitations;
    },
    enabled: Boolean(user && workspaceId),
  });
}

export function useMyInvitationsQuery() {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: workspaceKeys.myInvitations,
    queryFn: async () => {
      const res = await workspaceApi.listMyInvitations();
      return res.invitations;
    },
    enabled: Boolean(user),
  });
}

export function useCreateWorkspaceMutation() {
  const queryClient = useQueryClient();
  const setActiveWorkspace = useWorkspaceStore((s) => s.setActiveWorkspace);
  return useMutation({
    mutationFn: (input: CreateWorkspaceInput) => workspaceApi.createWorkspace(input),
    onSuccess: ({ workspace }) => {
      setActiveWorkspace(workspace);
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
      void queryClient.invalidateQueries({
        queryKey: rbacKeys.effective('workspace', workspace.id),
      });
    },
  });
}

export function useSwitchWorkspaceMutation() {
  const queryClient = useQueryClient();
  const setActiveWorkspace = useWorkspaceStore((s) => s.setActiveWorkspace);
  return useMutation({
    mutationFn: (workspaceId: string) => workspaceApi.switchWorkspace(workspaceId),
    onSuccess: (data) => {
      // Remove stale non-active workspace-scoped queries to enforce client cache isolation
      queryClient.removeQueries({
        predicate: (query) =>
          query.queryKey[0] === 'workspace' && query.queryKey[1] !== data.workspace.id,
      });
      setActiveWorkspace(data.workspace);
      void queryClient.invalidateQueries({
        queryKey: rbacKeys.effective('workspace', data.workspace.id),
      });
    },
  });
}

export function useUpdateWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateWorkspaceInput) => workspaceApi.updateWorkspace(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.detail(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
    },
  });
}

export function useUpdateWorkspaceSettingsMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateWorkspaceSettingsInput) =>
      workspaceApi.updateSettings(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.settings(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.detail(workspaceId) });
    },
  });
}

export function useDeactivateWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => workspaceApi.deactivateWorkspace(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.detail(workspaceId) });
    },
  });
}

export function useActivateWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => workspaceApi.activateWorkspace(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.detail(workspaceId) });
    },
  });
}

export function useUpdateMembershipStatusMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      membershipId,
      input,
    }: {
      membershipId: string;
      input: UpdateWorkspaceMembershipInput;
    }) => workspaceApi.updateMembershipStatus(workspaceId, membershipId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.members(workspaceId) });
    },
  });
}

export function useRemoveMemberMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) => workspaceApi.removeMember(workspaceId, membershipId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.members(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.detail(workspaceId) });
    },
  });
}

export function useLeaveWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  const clearWorkspaceContext = useWorkspaceStore((s) => s.clearWorkspaceContext);
  return useMutation({
    mutationFn: () => workspaceApi.leaveWorkspace(workspaceId),
    onSuccess: () => {
      clearWorkspaceContext();
      queryClient.removeQueries({
        predicate: (q) => q.queryKey[0] === 'workspace' && q.queryKey[1] === workspaceId,
      });
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
    },
  });
}

export function useCreateInvitationMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkspaceInvitationInput) =>
      workspaceApi.createInvitation(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.invitations(workspaceId) });
    },
  });
}

export function useRevokeInvitationMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) => workspaceApi.revokeInvitation(workspaceId, invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.invitations(workspaceId) });
    },
  });
}

export function useResendInvitationMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) => workspaceApi.resendInvitation(workspaceId, invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.invitations(workspaceId) });
    },
  });
}

export function useAcceptInvitationMutation() {
  const queryClient = useQueryClient();
  const setActiveWorkspace = useWorkspaceStore((s) => s.setActiveWorkspace);
  return useMutation({
    mutationFn: (token: string) => workspaceApi.acceptInvitation(token),
    onSuccess: ({ workspace }) => {
      setActiveWorkspace(workspace);
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.myInvitations });
    },
  });
}

export function useRejectInvitationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => workspaceApi.rejectInvitation(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.myInvitations });
    },
  });
}
