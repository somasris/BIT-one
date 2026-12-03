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
import { apiRequest, type ApiRequestOptions } from '../../lib/api-client';

async function requestData<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  const res = await apiRequest<ApiSuccessResponse<T>>(path, options);
  return res.data;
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

export const peopleGroupsApi = {
  listPeople(
    workspaceId: string,
    query: Partial<PeopleDirectoryQuery> = {},
  ): Promise<{ items: PersonDirectoryItemDto[]; meta: PaginationMeta }> {
    const qs = toQueryString({
      page: query.page,
      limit: query.limit,
      q: query.q,
      status: query.status,
      roleId: query.roleId,
      groupId: query.groupId,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    return requestData(`/api/v1/workspaces/${workspaceId}/people${qs}`);
  },

  getPersonProfile(
    workspaceId: string,
    membershipId: string,
  ): Promise<{ profile: PersonProfileDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/people/${membershipId}`);
  },

  updatePersonProfile(
    workspaceId: string,
    membershipId: string,
    input: UpdateMemberProfileInput,
  ): Promise<{ profile: PersonProfileDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/people/${membershipId}`, {
      method: 'PATCH',
      body: input,
    });
  },

  listGroups(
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
    return requestData(`/api/v1/workspaces/${workspaceId}/groups${qs}`);
  },

  createGroup(workspaceId: string, input: CreateGroupInput): Promise<{ group: GroupDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/groups`, {
      method: 'POST',
      body: input,
    });
  },

  getGroup(workspaceId: string, groupId: string): Promise<{ group: GroupDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/groups/${groupId}`);
  },

  updateGroup(
    workspaceId: string,
    groupId: string,
    input: UpdateGroupInput,
  ): Promise<{ group: GroupDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/groups/${groupId}`, {
      method: 'PATCH',
      body: input,
    });
  },

  archiveGroup(workspaceId: string, groupId: string): Promise<{ group: GroupDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/groups/${groupId}/archive`, {
      method: 'POST',
    });
  },

  unarchiveGroup(workspaceId: string, groupId: string): Promise<{ group: GroupDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/groups/${groupId}/unarchive`, {
      method: 'POST',
    });
  },

  listGroupMembers(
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
    return requestData(`/api/v1/workspaces/${workspaceId}/groups/${groupId}/members${qs}`);
  },

  addGroupMember(
    workspaceId: string,
    groupId: string,
    input: AddGroupMemberInput,
  ): Promise<{ member: GroupMembershipDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/groups/${groupId}/members`, {
      method: 'POST',
      body: input,
    });
  },

  joinGroup(workspaceId: string, groupId: string): Promise<{ group: GroupDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/groups/${groupId}/join`, {
      method: 'POST',
    });
  },

  leaveGroup(workspaceId: string, groupId: string): Promise<MessageResponse> {
    return requestData(`/api/v1/workspaces/${workspaceId}/groups/${groupId}/leave`, {
      method: 'POST',
    });
  },

  updateGroupMemberRole(
    workspaceId: string,
    groupId: string,
    membershipId: string,
    input: UpdateGroupMemberRoleInput,
  ): Promise<{ member: GroupMembershipDto }> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}/members/${membershipId}`,
      {
        method: 'PATCH',
        body: input,
      },
    );
  },

  removeGroupMember(
    workspaceId: string,
    groupId: string,
    membershipId: string,
  ): Promise<MessageResponse> {
    return requestData(
      `/api/v1/workspaces/${workspaceId}/groups/${groupId}/members/${membershipId}`,
      {
        method: 'DELETE',
      },
    );
  },
};
