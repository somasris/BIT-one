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
import { mobilePeopleGroupsApi } from './api';

export const mobilePeopleGroupsKeys = {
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

export function useMobilePeopleDirectoryQuery(
  workspaceId: string,
  query: Partial<PeopleDirectoryQuery>,
) {
  return useQuery({
    queryKey: mobilePeopleGroupsKeys.peopleList(workspaceId, query),
    queryFn: () => mobilePeopleGroupsApi.listPeople(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMobilePersonProfileQuery(workspaceId: string, membershipId: string) {
  return useQuery({
    queryKey: mobilePeopleGroupsKeys.personProfile(workspaceId, membershipId),
    queryFn: () => mobilePeopleGroupsApi.getPersonProfile(workspaceId, membershipId),
    enabled: Boolean(workspaceId && membershipId),
  });
}

export function useMobileUpdatePersonProfileMutation(workspaceId: string, membershipId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMemberProfileInput) =>
      mobilePeopleGroupsApi.updatePersonProfile(workspaceId, membershipId, input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: mobilePeopleGroupsKeys.personProfile(workspaceId, membershipId),
        }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}

export function useMobileGroupsDirectoryQuery(
  workspaceId: string,
  query: Partial<ListGroupsQuery>,
) {
  return useQuery({
    queryKey: mobilePeopleGroupsKeys.groupsList(workspaceId, query),
    queryFn: () => mobilePeopleGroupsApi.listGroups(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMobileGroupDetailQuery(workspaceId: string, groupId: string) {
  return useQuery({
    queryKey: mobilePeopleGroupsKeys.groupDetail(workspaceId, groupId),
    queryFn: () => mobilePeopleGroupsApi.getGroup(workspaceId, groupId),
    enabled: Boolean(workspaceId && groupId),
  });
}

export function useMobileGroupMembersQuery(
  workspaceId: string,
  groupId: string,
  query: Partial<ListGroupMembersQuery>,
) {
  return useQuery({
    queryKey: mobilePeopleGroupsKeys.groupMembers(workspaceId, groupId, query),
    queryFn: () => mobilePeopleGroupsApi.listGroupMembers(workspaceId, groupId, query),
    enabled: Boolean(workspaceId && groupId),
  });
}

export function useMobileCreateGroupMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateGroupInput) => mobilePeopleGroupsApi.createGroup(workspaceId, input),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.groupsRoot(workspaceId) });
    },
  });
}

export function useMobileUpdateGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateGroupInput) =>
      mobilePeopleGroupsApi.updateGroup(workspaceId, groupId, input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: mobilePeopleGroupsKeys.groupDetail(workspaceId, groupId),
        }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.groupsRoot(workspaceId) }),
      ]);
    },
  });
}

export function useMobileArchiveGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobilePeopleGroupsApi.archiveGroup(workspaceId, groupId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: mobilePeopleGroupsKeys.groupDetail(workspaceId, groupId),
        }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.groupsRoot(workspaceId) }),
      ]);
    },
  });
}

export function useMobileUnarchiveGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobilePeopleGroupsApi.unarchiveGroup(workspaceId, groupId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: mobilePeopleGroupsKeys.groupDetail(workspaceId, groupId),
        }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.groupsRoot(workspaceId) }),
      ]);
    },
  });
}

export function useMobileJoinGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobilePeopleGroupsApi.joinGroup(workspaceId, groupId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: mobilePeopleGroupsKeys.groupDetail(workspaceId, groupId),
        }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.groupsRoot(workspaceId) }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}

export function useMobileLeaveGroupMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobilePeopleGroupsApi.leaveGroup(workspaceId, groupId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: mobilePeopleGroupsKeys.groupDetail(workspaceId, groupId),
        }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.groupsRoot(workspaceId) }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}

export function useMobileAddGroupMemberMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AddGroupMemberInput) =>
      mobilePeopleGroupsApi.addGroupMember(workspaceId, groupId, input),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: mobilePeopleGroupsKeys.groupDetail(workspaceId, groupId),
        }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.groupsRoot(workspaceId) }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}

export function useMobileUpdateGroupMemberRoleMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { membershipId: string; input: UpdateGroupMemberRoleInput }) =>
      mobilePeopleGroupsApi.updateGroupMemberRole(
        workspaceId,
        groupId,
        params.membershipId,
        params.input,
      ),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: mobilePeopleGroupsKeys.groupDetail(workspaceId, groupId),
        }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.groupsRoot(workspaceId) }),
      ]);
    },
  });
}

export function useMobileRemoveGroupMemberMutation(workspaceId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      mobilePeopleGroupsApi.removeGroupMember(workspaceId, groupId, membershipId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: mobilePeopleGroupsKeys.groupDetail(workspaceId, groupId),
        }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.groupsRoot(workspaceId) }),
        qc.invalidateQueries({ queryKey: mobilePeopleGroupsKeys.peopleRoot(workspaceId) }),
      ]);
    },
  });
}
