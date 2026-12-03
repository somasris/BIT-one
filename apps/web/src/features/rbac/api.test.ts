import { afterEach, describe, expect, it, vi } from 'vitest';
import { rbacApi } from './api';

describe('@bitone/web rbacApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls /api/v1/authz/me and unwraps data envelope', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            userId: 'u1',
            scopeType: 'platform',
            scopeId: null,
            permissions: ['role:read'],
            deniedPermissions: [],
            assignments: [],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await rbacApi.getMyEffectivePermissions('platform');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/v1/authz/me?scopeType=platform',
      expect.objectContaining({ credentials: 'include' }),
    );
    expect(res.permissions).toEqual(['role:read']);
  });

  it('calls /api/v1/roles with single-serialized JSON body on createRole', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            role: {
              id: 'r1',
              key: 'auditor',
              name: 'Auditor',
              description: null,
              scopeType: 'platform',
              scopeId: null,
              isSystem: false,
              isActive: true,
              permissions: [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const role = await rbacApi.createRole({
      key: 'auditor',
      name: 'Auditor',
      scopeType: 'platform',
      scopeId: null,
      permissionKeys: [],
    });

    const callInit = fetchMock.mock.calls[0]?.[1];
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:4000/api/v1/roles');
    expect(callInit?.body).toBe(
      JSON.stringify({
        key: 'auditor',
        name: 'Auditor',
        scopeType: 'platform',
        scopeId: null,
        permissionKeys: [],
      }),
    );
    expect(role.key).toBe('auditor');
  });
});
