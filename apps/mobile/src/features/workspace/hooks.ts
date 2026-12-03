import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateWorkspaceInput,
  CreateWorkspaceInvitationInput,
  UpdateWorkspaceInput,
  UpdateWorkspaceMembershipInput,
  UpdateWorkspaceSettingsInput,
} from '@bitone/shared';
import { useMobileAuthStore } from '../../stores/auth.store';
import { useMobileWorkspaceStore } from '../../stores/workspace.store';
import { mobileRbacKeys } from '../rbac/hooks';
import { mobileWorkspaceApi } from './api';

export const mobileWorkspaceKeys = {
  all: ['mobile-workspaces'] as const,
  list: (includeInactive = false) => ['mobile-workspaces', 'list', includeInactive] as const,
  detail: (workspaceId: string) => ['mobile-workspace', workspaceId, 'detail'] as const,
  members: (workspaceId: string) => ['mobile-workspace', workspaceId, 'members'] as const,
  invitations: (workspaceId: string) => ['mobile-workspace', workspaceId, 'invitations'] as const,
  myInvitations: ['mobile-workspaces', 'my-invitations'] as const,
};

export function useMobileWorkspacesQuery(includeInactive = false) {
  const user = useMobileAuthStore((s) => s.user);
  return useQuery({
    queryKey: mobileWorkspaceKeys.list(includeInactive),
    queryFn: async () => {
      const res = await mobileWorkspaceApi.listWorkspaces(includeInactive);
      return res.workspaces;
    },
    enabled: Boolean(user),
  });
}

export function useMobileWorkspaceDetailQuery(workspaceId: string | null) {
  const user = useMobileAuthStore((s) => s.user);
  return useQuery({
    queryKey: mobileWorkspaceKeys.detail(workspaceId ?? ''),
    queryFn: async () => {
      const res = await mobileWorkspaceApi.getWorkspace(workspaceId!);
      return res.workspace;
    },
    enabled: Boolean(user && workspaceId),
  });
}

export function useMobileWorkspaceMembersQuery(workspaceId: string | null) {
  const user = useMobileAuthStore((s) => s.user);
  return useQuery({
    queryKey: mobileWorkspaceKeys.members(workspaceId ?? ''),
    queryFn: async () => {
      const res = await mobileWorkspaceApi.listMembers(workspaceId!);
      return res.members;
    },
    enabled: Boolean(user && workspaceId),
  });
}

export function useMobileWorkspaceInvitationsQuery(workspaceId: string | null) {
  const user = useMobileAuthStore((s) => s.user);
  return useQuery({
    queryKey: mobileWorkspaceKeys.invitations(workspaceId ?? ''),
    queryFn: async () => {
      const res = await mobileWorkspaceApi.listInvitations(workspaceId!);
      return res.invitations;
    },
    enabled: Boolean(user && workspaceId),
  });
}

export function useMobileMyInvitationsQuery() {
  const user = useMobileAuthStore((s) => s.user);
  return useQuery({
    queryKey: mobileWorkspaceKeys.myInvitations,
    queryFn: async () => {
      const res = await mobileWorkspaceApi.listMyInvitations();
      return res.invitations;
    },
    enabled: Boolean(user),
  });
}

export function useMobileCreateWorkspaceMutation() {
  const queryClient = useQueryClient();
  const setActiveWorkspace = useMobileWorkspaceStore((s) => s.setActiveWorkspace);
  return useMutation({
    mutationFn: (input: CreateWorkspaceInput) => mobileWorkspaceApi.createWorkspace(input),
    onSuccess: async ({ workspace }) => {
      await setActiveWorkspace(workspace);
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.all });
      void queryClient.invalidateQueries({
        queryKey: mobileRbacKeys.effective('workspace', workspace.id),
      });
    },
  });
}

export function useMobileSwitchWorkspaceMutation() {
  const queryClient = useQueryClient();
  const setActiveWorkspace = useMobileWorkspaceStore((s) => s.setActiveWorkspace);
  return useMutation({
    mutationFn: (workspaceId: string) => mobileWorkspaceApi.switchWorkspace(workspaceId),
    onSuccess: async (data) => {
      queryClient.removeQueries({
        predicate: (q) =>
          q.queryKey[0] === 'mobile-workspace' && q.queryKey[1] !== data.workspace.id,
      });
      await setActiveWorkspace(data.workspace);
      void queryClient.invalidateQueries({
        queryKey: mobileRbacKeys.effective('workspace', data.workspace.id),
      });
    },
  });
}

export function useMobileUpdateWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateWorkspaceInput) =>
      mobileWorkspaceApi.updateWorkspace(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.detail(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.all });
    },
  });
}

export function useMobileUpdateWorkspaceSettingsMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateWorkspaceSettingsInput) =>
      mobileWorkspaceApi.updateSettings(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.detail(workspaceId) });
    },
  });
}

export function useMobileDeactivateWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => mobileWorkspaceApi.deactivateWorkspace(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.all });
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.detail(workspaceId) });
    },
  });
}

export function useMobileActivateWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => mobileWorkspaceApi.activateWorkspace(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.all });
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.detail(workspaceId) });
    },
  });
}

export function useMobileUpdateMembershipStatusMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      membershipId,
      input,
    }: {
      membershipId: string;
      input: UpdateWorkspaceMembershipInput;
    }) => mobileWorkspaceApi.updateMembershipStatus(workspaceId, membershipId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.members(workspaceId) });
    },
  });
}

export function useMobileRemoveMemberMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      mobileWorkspaceApi.removeMember(workspaceId, membershipId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.members(workspaceId) });
    },
  });
}

export function useMobileLeaveWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  const clearWorkspaceContext = useMobileWorkspaceStore((s) => s.clearWorkspaceContext);
  return useMutation({
    mutationFn: () => mobileWorkspaceApi.leaveWorkspace(workspaceId),
    onSuccess: async () => {
      await clearWorkspaceContext();
      queryClient.removeQueries({
        predicate: (q) => q.queryKey[0] === 'mobile-workspace' && q.queryKey[1] === workspaceId,
      });
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.all });
    },
  });
}

export function useMobileCreateInvitationMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkspaceInvitationInput) =>
      mobileWorkspaceApi.createInvitation(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: mobileWorkspaceKeys.invitations(workspaceId),
      });
    },
  });
}

export function useMobileRevokeInvitationMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      mobileWorkspaceApi.revokeInvitation(workspaceId, invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: mobileWorkspaceKeys.invitations(workspaceId),
      });
    },
  });
}

export function useMobileResendInvitationMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      mobileWorkspaceApi.resendInvitation(workspaceId, invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: mobileWorkspaceKeys.invitations(workspaceId),
      });
    },
  });
}

export function useMobileAcceptInvitationMutation() {
  const queryClient = useQueryClient();
  const setActiveWorkspace = useMobileWorkspaceStore((s) => s.setActiveWorkspace);
  return useMutation({
    mutationFn: (token: string) => mobileWorkspaceApi.acceptInvitation(token),
    onSuccess: async ({ workspace }) => {
      await setActiveWorkspace(workspace);
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.all });
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.myInvitations });
    },
  });
}

export function useMobileRejectInvitationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => mobileWorkspaceApi.rejectInvitation(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mobileWorkspaceKeys.myInvitations });
    },
  });
}
