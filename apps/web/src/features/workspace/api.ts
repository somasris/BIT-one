import type {
  AddWorkspaceMemberInput,
  CreateWorkspaceInput,
  CreateWorkspaceInvitationInput,
  UpdateWorkspaceInput,
  UpdateWorkspaceMembershipInput,
  UpdateWorkspaceSettingsInput,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  MessageResponse,
  UserPendingInvitationDto,
  WorkspaceDetailDto,
  WorkspaceInvitationDto,
  WorkspaceMembershipDto,
  WorkspaceSettingsDto,
  WorkspaceSummaryDto,
  WorkspaceSwitchResponse,
} from '@bitone/types';
import { apiRequest, type ApiRequestOptions } from '../../lib/api-client';

async function requestData<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  const res = await apiRequest<ApiSuccessResponse<T>>(path, options);
  return res.data;
}

export const workspaceApi = {
  listWorkspaces(includeInactive = false): Promise<{ workspaces: WorkspaceSummaryDto[] }> {
    const qs = includeInactive ? '?includeInactive=true' : '';
    return requestData(`/api/v1/workspaces${qs}`);
  },

  createWorkspace(input: CreateWorkspaceInput): Promise<{ workspace: WorkspaceDetailDto }> {
    return requestData('/api/v1/workspaces', {
      method: 'POST',
      body: input,
    });
  },

  switchWorkspace(workspaceId: string): Promise<WorkspaceSwitchResponse> {
    return requestData('/api/v1/workspaces/switch', {
      method: 'POST',
      body: { workspaceId },
    });
  },

  getWorkspace(workspaceId: string): Promise<{ workspace: WorkspaceDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}`);
  },

  updateWorkspace(
    workspaceId: string,
    input: UpdateWorkspaceInput,
  ): Promise<{ workspace: WorkspaceDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: input,
    });
  },

  getSettings(workspaceId: string): Promise<{ settings: WorkspaceSettingsDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/settings`);
  },

  updateSettings(
    workspaceId: string,
    input: UpdateWorkspaceSettingsInput,
  ): Promise<{ settings: WorkspaceSettingsDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/settings`, {
      method: 'PATCH',
      body: input,
    });
  },

  deactivateWorkspace(workspaceId: string): Promise<{ workspace: WorkspaceDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/deactivate`, {
      method: 'POST',
    });
  },

  activateWorkspace(workspaceId: string): Promise<{ workspace: WorkspaceDetailDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/activate`, {
      method: 'POST',
    });
  },

  listMembers(workspaceId: string): Promise<{ members: WorkspaceMembershipDto[] }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/members`);
  },

  addMember(
    workspaceId: string,
    input: AddWorkspaceMemberInput,
  ): Promise<{ member: WorkspaceMembershipDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: input,
    });
  },

  updateMembershipStatus(
    workspaceId: string,
    membershipId: string,
    input: UpdateWorkspaceMembershipInput,
  ): Promise<{ member: WorkspaceMembershipDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/members/${membershipId}`, {
      method: 'PATCH',
      body: input,
    });
  },

  removeMember(workspaceId: string, membershipId: string): Promise<MessageResponse> {
    return requestData(`/api/v1/workspaces/${workspaceId}/members/${membershipId}`, {
      method: 'DELETE',
    });
  },

  leaveWorkspace(workspaceId: string): Promise<MessageResponse> {
    return requestData(`/api/v1/workspaces/${workspaceId}/leave`, {
      method: 'POST',
    });
  },

  listInvitations(workspaceId: string): Promise<{ invitations: WorkspaceInvitationDto[] }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/invitations`);
  },

  createInvitation(
    workspaceId: string,
    input: CreateWorkspaceInvitationInput,
  ): Promise<{ invitation: WorkspaceInvitationDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/invitations`, {
      method: 'POST',
      body: input,
    });
  },

  revokeInvitation(
    workspaceId: string,
    invitationId: string,
  ): Promise<{ invitation: WorkspaceInvitationDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/invitations/${invitationId}/revoke`, {
      method: 'POST',
    });
  },

  resendInvitation(
    workspaceId: string,
    invitationId: string,
  ): Promise<{ invitation: WorkspaceInvitationDto }> {
    return requestData(`/api/v1/workspaces/${workspaceId}/invitations/${invitationId}/resend`, {
      method: 'POST',
    });
  },

  listMyInvitations(): Promise<{ invitations: UserPendingInvitationDto[] }> {
    return requestData('/api/v1/invitations/me');
  },

  acceptInvitation(token: string): Promise<{ workspace: WorkspaceDetailDto }> {
    return requestData(`/api/v1/invitations/${encodeURIComponent(token)}/accept`, {
      method: 'POST',
    });
  },

  rejectInvitation(token: string): Promise<MessageResponse> {
    return requestData(`/api/v1/invitations/${encodeURIComponent(token)}/reject`, {
      method: 'POST',
    });
  },
};
