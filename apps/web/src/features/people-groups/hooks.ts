import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AddGroupMemberInput,
  CreateGroupInput,
  ListGroupMembersQuery,
  ListGroupsQuery,
  PeopleDirectoryQuery,
  UpdateGroupInput,
  UpdateGroupMemberRoleInput,
  UpdateMemberProfileInput,
} from '@bitone/shared';
import { peopleGroupsApi } from './api';

export const peopleGroupsKeys = {
  peopleRoot: (workspaceId: string) => ['workspace', workspaceId, 'people'] as const,
  peopleList: (workspaceId: string, query: Partial<PeopleDirectoryQuery>) =>
    ['workspace', workspaceId, 'people', 'list', query] as const,
  personProfile: (workspaceId: string, membershipId: string) =>
    ['workspace', workspaceId, 'people', 'detail', membershipId] as const,
  groupsRoot: (workspaceId: string) => ['workspace', workspaceId, 'groups'] as const,
  groupsList: (workspaceId: string, query: Partial<ListGroupsQuery>) =>
    ['workspace', workspaceId, 'groups', 'list', query] as const,
  groupDetail: (workspaceId: string, groupId: string) =>
    ['workspace', workspaceId, 'groups', 'detail', groupId] as const,
  groupMembers: (workspaceId: string, groupId: string, query: Partial<ListGroupMembersQuery>) =>
    ['workspace', workspaceId, 'groups', 'members', groupId, query] as const,
};

export function usePeopleDirectoryQuery(workspaceId: string, query: Partial<PeopleDirectoryQuery>) {
  return useQuery({
    queryKey: peopleGroupsKeys.peopleList(workspaceId, query),
    queryFn: () => peopleGroupsApi.listPeople(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function usePersonProfileQuery(workspaceId: string, membershipId: string) {
  return useQuery({
    queryKey: peopleGroupsKeys.personProfile(workspaceId, membershipId),
    queryFn: async () =>
      (await peopleGroupsApi.getPersonProfile(workspaceId, membershipId)).profile,
    enabled: Boolean(workspaceId && membershipId),
  });
}

export function useUpdatePersonProfileMutation(workspaceId: string, membershipId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMemberProfileInput) =>
      peopleGroupsApi.updatePersonProfile(workspaceId, membershipId, input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: peopleGroupsKeys.personProfile(workspaceId, membershipId),
        }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}

export function useGroupsDirectoryQuery(workspaceId: string, query: Partial<ListGroupsQuery>) {
  return useQuery({
    queryKey: peopleGroupsKeys.groupsList(workspaceId, query),
    queryFn: () => peopleGroupsApi.listGroups(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useGroupDetailQuery(workspaceId: string, groupId: string) {
  return useQuery({
    queryKey: peopleGroupsKeys.groupDetail(workspaceId, groupId),
    queryFn: async () => (await peopleGroupsApi.getGroup(workspaceId, groupId)).group,
    enabled: Boolean(workspaceId && groupId),
  });
}

export function useGroupMembersQuery(
  workspaceId: string,
  groupId: string,
  query: Partial<ListGroupMembersQuery>,
) {
  return useQuery({
    queryKey: peopleGroupsKeys.groupMembers(workspaceId, groupId, query),
    queryFn: () => peopleGroupsApi.listGroupMembers(workspaceId, groupId, query),
    enabled: Boolean(workspaceId && groupId),
  });
}

export function useCreateGroupMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateGroupInput) => peopleGroupsApi.createGroup(workspaceId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupsRoot(workspaceId) });
    },
  });
}

export function useUpdateGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateGroupInput) =>
      peopleGroupsApi.updateGroup(workspaceId, groupId, input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupDetail(workspaceId, groupId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupsRoot(workspaceId) }),
      ]);
    },
  });
}

export function useArchiveGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => peopleGroupsApi.archiveGroup(workspaceId, groupId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupDetail(workspaceId, groupId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupsRoot(workspaceId) }),
      ]);
    },
  });
}

export function useUnarchiveGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => peopleGroupsApi.unarchiveGroup(workspaceId, groupId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupDetail(workspaceId, groupId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupsRoot(workspaceId) }),
      ]);
    },
  });
}

export function useJoinGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => peopleGroupsApi.joinGroup(workspaceId, groupId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupDetail(workspaceId, groupId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupsRoot(workspaceId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}

export function useLeaveGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => peopleGroupsApi.leaveGroup(workspaceId, groupId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupDetail(workspaceId, groupId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupsRoot(workspaceId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}

export function useAddGroupMemberMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AddGroupMemberInput) =>
      peopleGroupsApi.addGroupMember(workspaceId, groupId, input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupDetail(workspaceId, groupId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupsRoot(workspaceId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}

export function useUpdateGroupMemberRoleMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { membershipId: string; input: UpdateGroupMemberRoleInput }) =>
      peopleGroupsApi.updateGroupMemberRole(
        workspaceId,
        groupId,
        params.membershipId,
        params.input,
      ),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupDetail(workspaceId, groupId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupsRoot(workspaceId) }),
      ]);
    },
  });
}

export function useRemoveGroupMemberMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      peopleGroupsApi.removeGroupMember(workspaceId, groupId, membershipId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupDetail(workspaceId, groupId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.groupsRoot(workspaceId) }),
        qc.invalidateQueries({ queryKey: peopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}
