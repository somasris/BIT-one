import { describe, expect, it, vi } from 'vitest';
import { evaluateClientAnyPermission, evaluateClientPermission } from './hooks';

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
}));

describe('@bitone/mobile RBAC permission evaluation', () => {
  it('denies permissions by default when effective permissions are undefined or empty', () => {
    expect(evaluateClientPermission(undefined, 'role:read')).toBe(false);
    expect(
      evaluateClientPermission({ permissions: [], deniedPermissions: [] }, 'role:read'),
    ).toBe(false);
  });

  it('respects allowed permissions and explicit deny overrides', () => {
    const data = {
      permissions: ['role:read', 'role:create'],
      deniedPermissions: ['role:create'],
    };

    expect(evaluateClientPermission(data, 'role:read')).toBe(true);
    expect(evaluateClientPermission(data, 'role:create')).toBe(false);
    expect(evaluateClientAnyPermission(data, ['role:delete', 'role:read'])).toBe(true);
    expect(evaluateClientAnyPermission(data, ['role:create', 'role:delete'])).toBe(false);
  });
});
