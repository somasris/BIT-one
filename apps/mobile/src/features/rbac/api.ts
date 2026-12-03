import type {
  AssignUserRoleInput,
  CreateRoleInput,
  SetRolePermissionsInput,
  UpdateRoleInput,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  EffectivePermissionsResponse,
  MessageResponse,
  PermissionDto,
  PermissionScopeType,
  RoleDetailDto,
  RoleSummaryDto,
  UserRoleAssignmentDto,
} from '@bitone/types';
import { apiRequest } from '../../lib/api-client';

export const mobileRbacApi = {
  async getMyEffectivePermissions(
    scopeType: PermissionScopeType = 'platform',
    scopeId?: string | null,
  ): Promise<EffectivePermissionsResponse> {
    const params = new URLSearchParams({ scopeType });
    if (scopeId) params.set('scopeId', scopeId);
    const res = await apiRequest<ApiSuccessResponse<EffectivePermissionsResponse>>(
      `/api/v1/authz/me?${params.toString()}`,
    );
    return res.data;
  },

  async listPermissions(): Promise<PermissionDto[]> {
    const res = await apiRequest<ApiSuccessResponse<{ permissions: PermissionDto[] }>>(
      '/api/v1/permissions',
    );
    return res.data.permissions;
  },

  async listRoles(scopeType?: PermissionScopeType): Promise<RoleSummaryDto[]> {
    const qs = scopeType ? `?scopeType=${encodeURIComponent(scopeType)}` : '';
    const res = await apiRequest<ApiSuccessResponse<{ roles: RoleSummaryDto[] }>>(
      `/api/v1/roles${qs}`,
    );
    return res.data.roles;
  },

  async getRoleById(roleId: string): Promise<RoleDetailDto> {
    const res = await apiRequest<ApiSuccessResponse<{ role: RoleDetailDto }>>(
      `/api/v1/roles/${roleId}`,
    );
    return res.data.role;
  },

  async createRole(input: CreateRoleInput): Promise<RoleDetailDto> {
    const res = await apiRequest<ApiSuccessResponse<{ role: RoleDetailDto }>>('/api/v1/roles', {
      method: 'POST',
      body: input,
    });
    return res.data.role;
  },

  async updateRole(roleId: string, input: UpdateRoleInput): Promise<RoleDetailDto> {
    const res = await apiRequest<ApiSuccessResponse<{ role: RoleDetailDto }>>(
      `/api/v1/roles/${roleId}`,
      {
        method: 'PATCH',
        body: input,
      },
    );
    return res.data.role;
  },

  async deleteRole(roleId: string): Promise<MessageResponse> {
    const res = await apiRequest<ApiSuccessResponse<MessageResponse>>(`/api/v1/roles/${roleId}`, {
      method: 'DELETE',
    });
    return res.data;
  },

  async setRolePermissions(
    roleId: string,
    input: SetRolePermissionsInput,
  ): Promise<RoleDetailDto> {
    const res = await apiRequest<ApiSuccessResponse<{ role: RoleDetailDto }>>(
      `/api/v1/roles/${roleId}/permissions`,
      {
        method: 'PUT',
        body: input,
      },
    );
    return res.data.role;
  },

  async listUserRoles(userId: string): Promise<UserRoleAssignmentDto[]> {
    const res = await apiRequest<ApiSuccessResponse<{ assignments: UserRoleAssignmentDto[] }>>(
      `/api/v1/users/${userId}/roles`,
    );
    return res.data.assignments;
  },

  async assignUserRole(
    userId: string,
    input: AssignUserRoleInput,
  ): Promise<UserRoleAssignmentDto> {
    const res = await apiRequest<ApiSuccessResponse<{ assignment: UserRoleAssignmentDto }>>(
      `/api/v1/users/${userId}/roles`,
      {
        method: 'POST',
        body: input,
      },
    );
    return res.data.assignment;
  },

  async revokeUserRole(userId: string, assignmentId: string): Promise<MessageResponse> {
    const res = await apiRequest<ApiSuccessResponse<MessageResponse>>(
      `/api/v1/users/${userId}/roles/${assignmentId}`,
      {
        method: 'DELETE',
      },
    );
    return res.data;
  },
};
