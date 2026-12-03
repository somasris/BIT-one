import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AssignUserRoleInput,
  CreateRoleInput,
  SetRolePermissionsInput,
  UpdateRoleInput,
} from '@bitone/shared';
import type { PermissionKey, PermissionScopeType } from '@bitone/types';
import { useAuthStore } from '../../stores/auth.store';
import { rbacApi } from './api';

export const rbacKeys = {
  effective: (scopeType: PermissionScopeType, scopeId?: string | null) =>
    ['rbac', 'effective', scopeType, scopeId ?? null] as const,
  permissions: ['rbac', 'permissions'] as const,
  roles: (scopeType?: PermissionScopeType) => ['rbac', 'roles', scopeType ?? 'all'] as const,
  roleDetail: (roleId: string) => ['rbac', 'role', roleId] as const,
  userRoles: (userId: string) => ['rbac', 'user-roles', userId] as const,
  auditLogs: (page: number) => ['rbac', 'audit-logs', page] as const,
};

export function useEffectivePermissionsQuery(
  scopeType: PermissionScopeType = 'platform',
  scopeId?: string | null,
) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: rbacKeys.effective(scopeType, scopeId),
    queryFn: () => rbacApi.getMyEffectivePermissions(scopeType, scopeId),
    enabled: Boolean(user),
  });
}

export function useHasPermission(
  permission: PermissionKey | string,
  scopeType: PermissionScopeType = 'platform',
  scopeId?: string | null,
): boolean {
  const { data } = useEffectivePermissionsQuery(scopeType, scopeId);
  if (!data) return false;
  return data.permissions.includes(permission) && !data.deniedPermissions.includes(permission);
}

export function useHasAnyPermission(
  permissions: readonly (PermissionKey | string)[],
  scopeType: PermissionScopeType = 'platform',
  scopeId?: string | null,
): boolean {
  const { data } = useEffectivePermissionsQuery(scopeType, scopeId);
  if (!data) return false;
  return permissions.some(
    (p) => data.permissions.includes(p) && !data.deniedPermissions.includes(p),
  );
}

export function usePermissionsQuery(enabled = true) {
  return useQuery({
    queryKey: rbacKeys.permissions,
    queryFn: () => rbacApi.listPermissions(),
    enabled,
  });
}

export function useRolesQuery(scopeType?: PermissionScopeType, enabled = true) {
  return useQuery({
    queryKey: rbacKeys.roles(scopeType),
    queryFn: () => rbacApi.listRoles(scopeType ? { scopeType } : undefined),
    enabled,
  });
}

export function useRoleDetailQuery(roleId: string, enabled = true) {
  return useQuery({
    queryKey: rbacKeys.roleDetail(roleId),
    queryFn: () => rbacApi.getRoleById(roleId),
    enabled: Boolean(roleId) && enabled,
  });
}

export function useCreateRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRoleInput) => rbacApi.createRole(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] });
    },
  });
}

export function useUpdateRoleMutation(roleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateRoleInput) => rbacApi.updateRole(roleId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: rbacKeys.roleDetail(roleId) });
      await queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] });
    },
  });
}

export function useDeleteRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (roleId: string) => rbacApi.deleteRole(roleId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] });
    },
  });
}

export function useSetRolePermissionsMutation(roleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SetRolePermissionsInput) => rbacApi.setRolePermissions(roleId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: rbacKeys.roleDetail(roleId) });
      await queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] });
      await queryClient.invalidateQueries({ queryKey: ['rbac', 'effective'] });
    },
  });
}

export function useUserRolesQuery(userId: string, enabled = true) {
  return useQuery({
    queryKey: rbacKeys.userRoles(userId),
    queryFn: () => rbacApi.listUserRoles(userId),
    enabled: Boolean(userId) && enabled,
  });
}

export function useAssignUserRoleMutation(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AssignUserRoleInput) => rbacApi.assignUserRole(userId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: rbacKeys.userRoles(userId) });
      await queryClient.invalidateQueries({ queryKey: ['rbac', 'effective'] });
    },
  });
}

export function useRevokeUserRoleMutation(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) => rbacApi.revokeUserRole(userId, assignmentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: rbacKeys.userRoles(userId) });
      await queryClient.invalidateQueries({ queryKey: ['rbac', 'effective'] });
    },
  });
}
