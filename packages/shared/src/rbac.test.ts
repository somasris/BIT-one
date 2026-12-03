import { describe, expect, it } from 'vitest';
import {
  PERMISSION_REGISTRY,
  PERMISSION_REGISTRY_MAP,
  SYSTEM_ROLE_DEFINITIONS,
  assignUserRoleSchema,
  createRoleSchema,
  isRegisteredPermission,
  setRolePermissionsSchema,
  updateRoleSchema,
} from './rbac.js';

describe('RBAC Permission Registry & Schemas', () => {
  it('defines unique, well-formed permission keys', () => {
    const keys = PERMISSION_REGISTRY.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const perm of PERMISSION_REGISTRY) {
      expect(perm.key).toMatch(/^[a-z]+:[a-z_]+$/);
      expect(perm.scopeTypes.length).toBeGreaterThan(0);
      expect(isRegisteredPermission(perm.key)).toBe(true);
    }
    expect(PERMISSION_REGISTRY_MAP.size).toBe(keys.length);
    expect(isRegisteredPermission('nonexistent:perm')).toBe(false);
  });

  it('ensures all system role permissions exist in the permission registry', () => {
    for (const role of SYSTEM_ROLE_DEFINITIONS) {
      for (const permKey of role.permissions) {
        expect(isRegisteredPermission(permKey)).toBe(true);
      }
    }
  });

  it('validates createRoleSchema and normalizes role key', () => {
    const parsed = createRoleSchema.parse({
      key: '  Project_Lead ',
      name: 'Project Lead',
      scopeType: 'workspace',
    });
    expect(parsed.key).toBe('project_lead');
    expect(parsed.scopeId).toBeNull();
    expect(parsed.permissionKeys).toEqual([]);
  });

  it('rejects invalid role keys and empty updates', () => {
    expect(() => createRoleSchema.parse({ key: '1bad-key', name: 'Bad' })).toThrow();
    expect(() => updateRoleSchema.parse({})).toThrow();
  });

  it('validates setRolePermissionsSchema and assignUserRoleSchema', () => {
    const perms = setRolePermissionsSchema.parse({
      permissions: [{ key: 'role:read' }, { key: 'role:delete', effect: 'deny' }],
    });
    expect(perms.permissions[0]?.effect).toBe('allow');
    expect(perms.permissions[1]?.effect).toBe('deny');

    const assign = assignUserRoleSchema.parse({
      roleId: '550e8400-e29b-41d4-a716-446655440000',
    });
    expect(assign.scopeType).toBe('platform');
    expect(assign.scopeId).toBeNull();
  });
});
