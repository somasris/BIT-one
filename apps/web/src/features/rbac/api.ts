import type {
  AssignUserRoleInput,
  CreateRoleInput,
  SetRolePermissionsInput,
  UpdateRoleInput,
} from '@bitone/shared';
import type {
  AuthorizationAuditLogDto,
  EffectivePermissionsResponse,
  PaginationMeta,
  PermissionDto,
  PermissionScopeType,
  RoleDetailDto,
  RoleSummaryDto,
  UserRoleAssignmentDto,
} from '@bitone/types';
import { apiRequest } from '../../lib/api-client';

export const rbacApi = {
  getMyEffectivePermissions(
    scopeType: PermissionScopeType = 'platform',
    scopeId?: string | null,
  ): Promise<EffectivePermissionsResponse> {
    const params = new URLSearchParams({ scopeType });
    if (scopeId) params.set('scopeId', scopeId);
    return apiRequest<EffectivePermissionsResponse>(`/authz/me?${params.toString()}`);
  },

  async listPermissions(): Promise<PermissionDto[]> {
    const res = await apiRequest<{ permissions: PermissionDto[] }>('/permissions');
    return res.permissions;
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
    const res = await apiRequest<{ roles: RoleSummaryDto[] }>(`/roles${qs ? `?${qs}` : ''}`);
    return res.roles;
  },

  async getRoleById(roleId: string): Promise<RoleDetailDto> {
    const res = await apiRequest<{ role: RoleDetailDto }>(`/roles/${roleId}`);
    return res.role;
  },

  async createRole(input: CreateRoleInput): Promise<RoleDetailDto> {
    const res = await apiRequest<{ role: RoleDetailDto }>('/roles', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.role;
  },

  async updateRole(roleId: string, input: UpdateRoleInput): Promise<RoleDetailDto> {
    const res = await apiRequest<{ role: RoleDetailDto }>(`/roles/${roleId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return res.role;
  },

  async deleteRole(roleId: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(`/roles/${roleId}`, {
      method: 'DELETE',
    });
  },

  async setRolePermissions(
    roleId: string,
    input: SetRolePermissionsInput,
  ): Promise<RoleDetailDto> {
    const res = await apiRequest<{ role: RoleDetailDto }>(`/roles/${roleId}/permissions`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.role;
  },

  async listUserRoles(userId: string): Promise<UserRoleAssignmentDto[]> {
    const res = await apiRequest<{ assignments: UserRoleAssignmentDto[] }>(
      `/users/${userId}/roles`,
    );
    return res.assignments;
  },

  async assignUserRole(
    userId: string,
    input: AssignUserRoleInput,
  ): Promise<UserRoleAssignmentDto> {
    const res = await apiRequest<{ assignment: UserRoleAssignmentDto }>(
      `/users/${userId}/roles`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    return res.assignment;
  },

  async revokeUserRole(userId: string, assignmentId: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(`/users/${userId}/roles/${assignmentId}`, {
      method: 'DELETE',
    });
  },

  listAuditLogs(page = 1, limit = 20): Promise<{
    data: AuthorizationAuditLogDto[];
    meta: PaginationMeta;
  }> {
    return apiRequest<{ data: AuthorizationAuditLogDto[]; meta: PaginationMeta }>(
      `/authz/audit-logs?page=${page}&limit=${limit}`,
    );
  },
};
