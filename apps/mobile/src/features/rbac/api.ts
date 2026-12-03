import type { CreateRoleInput } from '@bitone/shared';
import type {
  ApiSuccessResponse,
  EffectivePermissionsResponse,
  MessageResponse,
  PermissionScopeType,
  RoleDetailDto,
  RoleSummaryDto,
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

  async deleteRole(roleId: string): Promise<MessageResponse> {
    const res = await apiRequest<ApiSuccessResponse<MessageResponse>>(`/api/v1/roles/${roleId}`, {
      method: 'DELETE',
    });
    return res.data;
  },
};
