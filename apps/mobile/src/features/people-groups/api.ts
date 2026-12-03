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
import type {
  ApiSuccessResponse,
  GroupDetailDto,
  GroupMembershipDto,
  GroupSummaryDto,
  MessageResponse,
  PaginationMeta,
  PersonDirectoryItemDto,
  PersonProfileDto,
} from '@bitone/types';
import { apiRequest, type MobileApiRequestOptions } from '../../lib/api-client';

async function mobileApiRequest<T>(path: string, options?: MobileApiRequestOptions): Promise<T> {
  return apiRequest<T>(path, options);
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export const mobilePeopleGroupsApi = {
  async listPeople(
    workspaceId: string,
    query: Partial<PeopleDirectoryQuery> = {},
  ): Promise<{ items: PersonDirectoryItemDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      status: query.status,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    const res = await mobileApiRequest<
      ApiSuccessResponse<{ items: PersonDirectoryItemDto[]; meta: PaginationMeta }>
    >(`/api/v1/workspaces/${workspaceId}/people${qs}`);
    return res.data;
  },

  async getPersonProfile(workspaceId: string, membershipId: string): Promise<PersonProfileDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ profile: PersonProfileDto }>>(
      `/api/v1/workspaces/${workspaceId}/people/${membershipId}`,
    );
    return res.data.profile;
  },

  async updatePersonProfile(
    workspaceId: string,
    membershipId: string,
    input: UpdateMemberProfileInput,
  ): Promise<PersonProfileDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ profile: PersonProfileDto }>>(
      `/api/v1/workspaces/${workspaceId}/people/${membershipId}`,
      { method: 'PATCH', body: input },
    );
    return res.data.profile;
  },

  async listGroups(
    workspaceId: string,
    query: Partial<ListGroupsQuery> = {},
  ): Promise<{ items: GroupSummaryDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      visibility: query.visibility,
      status: query.status,
      membership: query.membership,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    const res = await mobileApiRequest<
      ApiSuccessResponse<{ items: GroupSummaryDto[]; meta: PaginationMeta }>
    >(`/api/v1/workspaces/${workspaceId}/groups${qs}`);
    return res.data;
  },

  async createGroup(workspaceId: string, input: CreateGroupInput): Promise<GroupDetailDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ group: GroupDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/groups`,
      { method: 'POST', body: input },
    );
    return res.data.group;
  },

  async getGroup(workspaceId: string, groupId: string): Promise<GroupDetailDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ group: GroupDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}`,
    );
    return res.data.group;
  },

  async updateGroup(
    workspaceId: string,
    groupId: string,
    input: UpdateGroupInput,
  ): Promise<GroupDetailDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ group: GroupDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}`,
      { method: 'PATCH', body: input },
    );
    return res.data.group;
  },

  async archiveGroup(workspaceId: string, groupId: string): Promise<GroupDetailDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ group: GroupDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}/archive`,
      { method: 'POST' },
    );
    return res.data.group;
  },

  async unarchiveGroup(workspaceId: string, groupId: string): Promise<GroupDetailDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ group: GroupDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}/unarchive`,
      { method: 'POST' },
    );
    return res.data.group;
  },

  async listGroupMembers(
    workspaceId: string,
    groupId: string,
    query: Partial<ListGroupMembersQuery> = {},
  ): Promise<{ items: GroupMembershipDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      role: query.role,
    });
    const res = await mobileApiRequest<
      ApiSuccessResponse<{ items: GroupMembershipDto[]; meta: PaginationMeta }>
    >(`/api/v1/workspaces/${workspaceId}/groups/${groupId}/members${qs}`);
    return res.data;
  },

  async addGroupMember(
    workspaceId: string,
    groupId: string,
    input: AddGroupMemberInput,
  ): Promise<GroupMembershipDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ member: GroupMembershipDto }>>(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}/members`,
      { method: 'POST', body: input },
    );
    return res.data.member;
  },

  async joinGroup(workspaceId: string, groupId: string): Promise<GroupDetailDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ group: GroupDetailDto }>>(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}/join`,
      { method: 'POST' },
    );
    return res.data.group;
  },

  async leaveGroup(workspaceId: string, groupId: string): Promise<MessageResponse> {
    const res = await mobileApiRequest<ApiSuccessResponse<MessageResponse>>(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}/leave`,
      { method: 'POST' },
    );
    return res.data;
  },

  async updateGroupMemberRole(
    workspaceId: string,
    groupId: string,
    membershipId: string,
    input: UpdateGroupMemberRoleInput,
  ): Promise<GroupMembershipDto> {
    const res = await mobileApiRequest<ApiSuccessResponse<{ member: GroupMembershipDto }>>(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}/members/${membershipId}`,
      { method: 'PATCH', body: input },
    );
    return res.data.member;
  },

  async removeGroupMember(
    workspaceId: string,
    groupId: string,
    membershipId: string,
  ): Promise<MessageResponse> {
    const res = await mobileApiRequest<ApiSuccessResponse<MessageResponse>>(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}/members/${membershipId}`,
      { method: 'DELETE' },
    );
    return res.data;
  },
};
