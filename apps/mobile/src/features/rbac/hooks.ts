import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AssignUserRoleInput,
  CreateRoleInput,
  SetRolePermissionsInput,
  UpdateRoleInput,
} from '@bitone/shared';
import type {
  EffectivePermissionsResponse,
  PermissionKey,
  PermissionScopeType,
} from '@bitone/types';
import { useMobileAuthStore } from '../../stores/auth.store';
import { mobileRbacApi } from './api';

export const mobileRbacKeys = {
  effective: (scopeType: PermissionScopeType, scopeId?: string | null) =>
    ['mobile-rbac', 'effective', scopeType, scopeId ?? null] as const,
  permissions: ['mobile-rbac', 'permissions'] as const,
  roles: (scopeType?: PermissionScopeType) => ['mobile-rbac', 'roles', scopeType ?? 'all'] as const,
  roleDetail: (roleId: string) => ['mobile-rbac', 'role', roleId] as const,
  userRoles: (userId: string) => ['mobile-rbac', 'user-roles', userId] as const,
};

export function evaluateClientPermission(
  data: Pick<EffectivePermissionsResponse, 'permissions' | 'deniedPermissions'> | undefined,
  permission: PermissionKey | string,
): boolean {
  if (!data) return false;
  return data.permissions.includes(permission) && !data.deniedPermissions.includes(permission);
}

export function evaluateClientAnyPermission(
  data: Pick<EffectivePermissionsResponse, 'permissions' | 'deniedPermissions'> | undefined,
  permissions: readonly (PermissionKey | string)[],
): boolean {
  if (!data) return false;
  return permissions.some((p) => evaluateClientPermission(data, p));
}

export function useMobileEffectivePermissionsQuery(
  scopeType: PermissionScopeType = 'platform',
  scopeId?: string | null,
) {
  const user = useMobileAuthStore((s) => s.user);
  return useQuery({
    queryKey: mobileRbacKeys.effective(scopeType, scopeId),
    queryFn: () => mobileRbacApi.getMyEffectivePermissions(scopeType, scopeId),
    enabled: Boolean(user),
  });
}

export function useMobileHasPermission(
  permission: PermissionKey | string,
  scopeType: PermissionScopeType = 'platform',
  scopeId?: string | null,
): boolean {
  const { data } = useMobileEffectivePermissionsQuery(scopeType, scopeId);
  return evaluateClientPermission(data, permission);
}

export function useMobileHasAnyPermission(
  permissions: readonly (PermissionKey | string)[],
  scopeType: PermissionScopeType = 'platform',
  scopeId?: string | null,
): boolean {
  const { data } = useMobileEffectivePermissionsQuery(scopeType, scopeId);
  return evaluateClientAnyPermission(data, permissions);
}

export function useMobilePermissionsQuery(enabled = true) {
  return useQuery({
    queryKey: mobileRbacKeys.permissions,
    queryFn: () => mobileRbacApi.listPermissions(),
    enabled,
  });
}

export function useMobileRolesQuery(scopeType?: PermissionScopeType, enabled = true) {
  return useQuery({
    queryKey: mobileRbacKeys.roles(scopeType),
    queryFn: () => mobileRbacApi.listRoles(scopeType),
    enabled,
  });
}

export function useMobileRoleDetailQuery(roleId: string, enabled = true) {
  return useQuery({
    queryKey: mobileRbacKeys.roleDetail(roleId),
    queryFn: () => mobileRbacApi.getRoleById(roleId),
    enabled: Boolean(roleId) && enabled,
  });
}

export function useMobileCreateRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRoleInput) => mobileRbacApi.createRole(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['mobile-rbac', 'roles'] });
    },
  });
}

export function useMobileUpdateRoleMutation(roleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateRoleInput) => mobileRbacApi.updateRole(roleId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: mobileRbacKeys.roleDetail(roleId) });
      await queryClient.invalidateQueries({ queryKey: ['mobile-rbac', 'roles'] });
    },
  });
}

export function useMobileSetRolePermissionsMutation(roleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SetRolePermissionsInput) =>
      mobileRbacApi.setRolePermissions(roleId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: mobileRbacKeys.roleDetail(roleId) });
      await queryClient.invalidateQueries({ queryKey: ['mobile-rbac', 'roles'] });
      await queryClient.invalidateQueries({ queryKey: ['mobile-rbac', 'effective'] });
    },
  });
}

export function useMobileDeleteRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (roleId: string) => mobileRbacApi.deleteRole(roleId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['mobile-rbac', 'roles'] });
    },
  });
}

export function useMobileUserRolesQuery(userId: string, enabled = true) {
  return useQuery({
    queryKey: mobileRbacKeys.userRoles(userId),
    queryFn: () => mobileRbacApi.listUserRoles(userId),
    enabled: Boolean(userId) && enabled,
  });
}

export function useMobileAssignUserRoleMutation(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AssignUserRoleInput) => mobileRbacApi.assignUserRole(userId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: mobileRbacKeys.userRoles(userId) });
      await queryClient.invalidateQueries({ queryKey: ['mobile-rbac', 'effective'] });
    },
  });
}

export function useMobileRevokeUserRoleMutation(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) => mobileRbacApi.revokeUserRole(userId, assignmentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: mobileRbacKeys.userRoles(userId) });
      await queryClient.invalidateQueries({ queryKey: ['mobile-rbac', 'effective'] });
    },
  });
}
