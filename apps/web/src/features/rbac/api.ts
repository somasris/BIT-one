import type {
  AssignUserRoleInput,
  CreateRoleInput,
  SetRolePermissionsInput,
  UpdateRoleInput,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  AuthorizationAuditLogDto,
  EffectivePermissionsResponse,
  MessageResponse,
  PaginationMeta,
  PermissionDto,
  PermissionScopeType,
  RoleDetailDto,
  RoleSummaryDto,
  UserRoleAssignmentDto,
} from '@bitone/types';
import { apiRequest } from '../../lib/api-client';

export const rbacApi = {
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

  async listRoles(filter?: {
    scopeType?: PermissionScopeType;
    scopeId?: string;
    includeInactive?: boolean;
  }): Promise<RoleSummaryDto[]> {
    const params = new URLSearchParams();
    if (filter?.scopeType) params.set('scopeType', filter.scopeType);
    if (filter?.scopeId) params.set('scopeId', filter.scopeId);
    if (filter?.includeInactive) params.set('includeInactive', 'true');
    const qs = params.toString();
    const res = await apiRequest<ApiSuccessResponse<{ roles: RoleSummaryDto[] }>>(
      `/api/v1/roles${qs ? `?${qs}` : ''}`,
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

  listAuditLogs(page = 1, limit = 20): Promise<{
    data: AuthorizationAuditLogDto[];
    meta: PaginationMeta;
  }> {
    return apiRequest<{ data: AuthorizationAuditLogDto[]; meta: PaginationMeta }>(
      `/api/v1/authz/audit-logs?page=${page}&limit=${limit}`,
    );
  },
};
