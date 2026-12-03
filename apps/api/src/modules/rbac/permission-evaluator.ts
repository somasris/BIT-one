import { SCOPE_INHERITANCE_PARENTS } from '@bitone/shared';
import type { PermissionEffect, PermissionScopeType } from '@bitone/types';

export interface EvaluablePermissionGrant {
  key: string;
  effect: PermissionEffect | string;
}

export interface EvaluableRoleAssignment {
  id: string;
  userId: string;
  roleId: string;
  roleKey: string;
  roleName: string;
  scopeType: PermissionScopeType | string;
  scopeId: string | null;
  roleScopeType: PermissionScopeType | string;
  roleIsActive: boolean;
  expiresAt: Date | null;
  revokedAt: Date | null;
  permissions: EvaluablePermissionGrant[];
}

export interface EvaluationScopeTarget {
  scopeType: PermissionScopeType;
  scopeId: string | null;
  /**
   * Optional explicit parent scope IDs for hierarchical evaluation in future modules
   * (e.g., workspaceId when evaluating a project or task).
   */
  parentScopes?: Partial<Record<PermissionScopeType, string | null>>;
}

export interface PermissionEvaluationResult {
  userId: string;
  scopeType: PermissionScopeType;
  scopeId: string | null;
  allowed: Set<string>;
  denied: Set<string>;
  effectivePermissions: string[];
  deniedPermissions: string[];
  matchingAssignmentIds: string[];
}

function isAssignmentMatchingScope(
  assignment: EvaluableRoleAssignment,
  target: EvaluationScopeTarget,
): boolean {
  const aScopeType = assignment.scopeType as PermissionScopeType;
  const aScopeId = assignment.scopeId;

  // Direct match on target scope
  if (aScopeType === target.scopeType) {
    if (target.scopeId === null) {
      return aScopeId === null;
    }
    // If role is a scope-level template assigned to a specific scopeId, require exact match.
    return aScopeId === target.scopeId;
  }

  // Inherited parent scopes (e.g. platform -> workspace -> project -> task)
  const allowedParents = SCOPE_INHERITANCE_PARENTS[target.scopeType] ?? [];
  if (!allowedParents.includes(aScopeType)) {
    return false;
  }

  if (aScopeType === 'platform') {
    return aScopeId === null;
  }

  const expectedParentId = target.parentScopes?.[aScopeType];
  if (expectedParentId !== undefined) {
    return aScopeId === expectedParentId;
  }

  return false;
}

/**
 * Evaluates effective permissions for a user at a target scope.
 * Rules:
 * 1. Deny by default: only active, non-revoked, non-expired assignments matching the scope or inherited parent scopes apply.
 * 2. Additive union across matching roles (no implicit role-to-role hierarchy).
 * 3. Explicit 'deny' always overrides 'allow'.
 */
export function evaluatePermissions(
  userId: string,
  assignments: readonly EvaluableRoleAssignment[],
  target: EvaluationScopeTarget = { scopeType: 'platform', scopeId: null },
  now: Date = new Date(),
): PermissionEvaluationResult {
  const allowed = new Set<string>();
  const denied = new Set<string>();
  const matchingAssignmentIds: string[] = [];

  for (const assignment of assignments) {
    if (assignment.userId !== userId) continue;
    if (!assignment.roleIsActive) continue;
    if (assignment.revokedAt !== null) continue;
    if (assignment.expiresAt !== null && assignment.expiresAt <= now) continue;
    if (!isAssignmentMatchingScope(assignment, target)) continue;

    matchingAssignmentIds.push(assignment.id);

    for (const grant of assignment.permissions) {
      if (grant.effect === 'deny') {
        denied.add(grant.key);
      } else if (grant.effect === 'allow') {
        allowed.add(grant.key);
      }
    }
  }

  for (const deniedKey of denied) {
    allowed.delete(deniedKey);
  }

  return {
    userId,
    scopeType: target.scopeType,
    scopeId: target.scopeId,
    allowed,
    denied,
    effectivePermissions: Array.from(allowed).sort(),
    deniedPermissions: Array.from(denied).sort(),
    matchingAssignmentIds,
  };
}

export function hasPermission(result: PermissionEvaluationResult, permissionKey: string): boolean {
  return result.allowed.has(permissionKey) && !result.denied.has(permissionKey);
}

export function hasAnyPermission(
  result: PermissionEvaluationResult,
  permissionKeys: readonly string[],
): boolean {
  return permissionKeys.some((key) => hasPermission(result, key));
}

export function hasAllPermissions(
  result: PermissionEvaluationResult,
  permissionKeys: readonly string[],
): boolean {
  return permissionKeys.every((key) => hasPermission(result, key));
}

/**
 * Prevents privilege escalation: an actor may only delegate permissions they themselves hold.
 */
export function getUndelegatablePermissions(
  actorResult: PermissionEvaluationResult,
  targetPermissionKeys: readonly string[],
): string[] {
  return targetPermissionKeys.filter((key) => !hasPermission(actorResult, key));
}
