import { describe, expect, it } from 'vitest';
import {
  evaluatePermissions,
  getUndelegatablePermissions,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  type EvaluableRoleAssignment,
} from './permission-evaluator.js';

function makeAssignment(overrides: Partial<EvaluableRoleAssignment> = {}): EvaluableRoleAssignment {
  return {
    id: 'assign-1',
    userId: 'user-1',
    roleId: 'role-1',
    roleKey: 'workspace_member',
    roleName: 'Workspace Member',
    scopeType: 'workspace',
    scopeId: 'ws-1',
    roleScopeType: 'workspace',
    roleIsActive: true,
    expiresAt: null,
    revokedAt: null,
    permissions: [
      { key: 'project:read', effect: 'allow' },
      { key: 'task:create', effect: 'allow' },
    ],
    ...overrides,
  };
}

describe('permission-evaluator', () => {
  it('denies access by default when user has no assignments', () => {
    const result = evaluatePermissions('user-1', [], { scopeType: 'platform', scopeId: null });
    expect(result.effectivePermissions).toEqual([]);
    expect(hasPermission(result, 'role:read')).toBe(false);
    expect(hasAnyPermission(result, ['role:read', 'user:read'])).toBe(false);
    expect(hasAllPermissions(result, ['role:read'])).toBe(false);
  });

  it('evaluates additive union across multiple roles in the same scope', () => {
    const assignments = [
      makeAssignment({
        id: 'a1',
        permissions: [{ key: 'project:read', effect: 'allow' }],
      }),
      makeAssignment({
        id: 'a2',
        roleId: 'role-2',
        permissions: [{ key: 'task:create', effect: 'allow' }],
      }),
    ];

    const result = evaluatePermissions('user-1', assignments, {
      scopeType: 'workspace',
      scopeId: 'ws-1',
    });

    expect(hasPermission(result, 'project:read')).toBe(true);
    expect(hasPermission(result, 'task:create')).toBe(true);
    expect(hasAllPermissions(result, ['project:read', 'task:create'])).toBe(true);
    expect(hasPermission(result, 'role:delete')).toBe(false);
  });

  it('enforces explicit deny override over allow', () => {
    const assignments = [
      makeAssignment({
        id: 'a1',
        permissions: [
          { key: 'task:create', effect: 'allow' },
          { key: 'task:delete', effect: 'allow' },
        ],
      }),
      makeAssignment({
        id: 'a2',
        roleId: 'role-deny',
        permissions: [{ key: 'task:delete', effect: 'deny' }],
      }),
    ];

    const result = evaluatePermissions('user-1', assignments, {
      scopeType: 'workspace',
      scopeId: 'ws-1',
    });

    expect(hasPermission(result, 'task:create')).toBe(true);
    expect(hasPermission(result, 'task:delete')).toBe(false);
    expect(result.deniedPermissions).toEqual(['task:delete']);
  });

  it('isolates scopes and prevents cross-workspace permission leakage', () => {
    const assignments = [
      makeAssignment({
        id: 'a-ws1',
        scopeType: 'workspace',
        scopeId: 'ws-1',
        permissions: [{ key: 'project:read', effect: 'allow' }],
      }),
    ];

    const ws2Result = evaluatePermissions('user-1', assignments, {
      scopeType: 'workspace',
      scopeId: 'ws-2',
    });

    expect(hasPermission(ws2Result, 'project:read')).toBe(false);
  });

  it('inherits platform and explicit parent scope permissions downward', () => {
    const assignments = [
      makeAssignment({
        id: 'a-platform',
        scopeType: 'platform',
        scopeId: null,
        permissions: [{ key: 'workspace:read', effect: 'allow' }],
      }),
      makeAssignment({
        id: 'a-ws1',
        scopeType: 'workspace',
        scopeId: 'ws-1',
        permissions: [{ key: 'project:read', effect: 'allow' }],
      }),
    ];

    const projectResult = evaluatePermissions('user-1', assignments, {
      scopeType: 'project',
      scopeId: 'proj-1',
      parentScopes: { workspace: 'ws-1' },
    });

    expect(hasPermission(projectResult, 'workspace:read')).toBe(true);
    expect(hasPermission(projectResult, 'project:read')).toBe(true);
  });

  it('ignores revoked, expired, and inactive role assignments', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    const assignments = [
      makeAssignment({ id: 'revoked', revokedAt: new Date('2026-12-03T11:00:00Z') }),
      makeAssignment({ id: 'expired', expiresAt: new Date('2026-12-03T11:59:00Z') }),
      makeAssignment({ id: 'inactive', roleIsActive: false }),
    ];

    const result = evaluatePermissions(
      'user-1',
      assignments,
      { scopeType: 'workspace', scopeId: 'ws-1' },
      now,
    );

    expect(result.effectivePermissions).toEqual([]);
  });

  it('detects undelegatable permissions to prevent privilege escalation', () => {
    const actorEval = evaluatePermissions(
      'actor-1',
      [
        makeAssignment({
          userId: 'actor-1',
          scopeType: 'platform',
          scopeId: null,
          permissions: [
            { key: 'role:read', effect: 'allow' },
            { key: 'role:assign', effect: 'allow' },
          ],
        }),
      ],
      { scopeType: 'platform', scopeId: null },
    );

    expect(getUndelegatablePermissions(actorEval, ['role:read'])).toEqual([]);
    expect(getUndelegatablePermissions(actorEval, ['role:read', 'role:delete', 'admin:access'])).toEqual([
      'role:delete',
      'admin:access',
    ]);
  });
});
