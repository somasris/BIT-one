import { afterEach, describe, expect, it, vi } from 'vitest';
import { mobileRbacApi } from './api';
import { evaluateClientAnyPermission, evaluateClientPermission } from './hooks';

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
}));

describe('@bitone/mobile RBAC permission evaluation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('denies permissions by default when effective permissions are undefined or empty', () => {
    expect(evaluateClientPermission(undefined, 'role:read')).toBe(false);
    expect(evaluateClientPermission({ permissions: [], deniedPermissions: [] }, 'role:read')).toBe(
      false,
    );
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

  it('calls /api/v1/permissions and unwraps data envelope in mobileRbacApi', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            permissions: [
              {
                id: 'p1',
                key: 'role:read',
                resource: 'role',
                action: 'read',
                description: 'View roles',
                scopeTypes: ['platform'],
                isSystem: true,
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const perms = await mobileRbacApi.listPermissions();

    expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/api\/v1\/permissions$/);
    expect(perms).toHaveLength(1);
    expect(perms[0]?.key).toBe('role:read');
  });
});
