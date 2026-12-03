import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn().mockResolvedValue(null),
  setItemAsync: vi.fn().mockResolvedValue(undefined),
  deleteItemAsync: vi.fn().mockResolvedValue(undefined),
}));

import { parseMobileEnv } from '../config/env';
import {
  ApiClientError,
  apiRequest,
  getMobileAccessToken,
  setMobileAccessToken,
} from './api-client';
import type { SecureTokenStorage } from './token-storage';

describe('@bitone/mobile env and apiRequest', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses EXPO_PUBLIC_API_URL with localhost fallback and device host resolution', () => {
    expect(parseMobileEnv({}).EXPO_PUBLIC_API_URL).toBe('http://localhost:4000');
    expect(parseMobileEnv({}, { devHostUri: '192.168.1.42:8081' }).EXPO_PUBLIC_API_URL).toBe(
      'http://192.168.1.42:4000',
    );
    expect(
      parseMobileEnv(
        { EXPO_PUBLIC_API_URL: 'http://localhost:4000' },
        { devHostUri: '192.168.1.42:8081' },
      ).EXPO_PUBLIC_API_URL,
    ).toBe('http://192.168.1.42:4000');
    expect(
      parseMobileEnv(
        { EXPO_PUBLIC_API_URL: 'http://10.0.2.2:4000' },
        { devHostUri: '192.168.1.42:8081' },
      ).EXPO_PUBLIC_API_URL,
    ).toBe('http://10.0.2.2:4000');
  });

  it('returns parsed JSON payload on 2xx responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const result = await apiRequest<{ status: string }>('/health', {
      baseUrl: 'http://localhost:4000',
    });
    expect(result).toEqual({ status: 'ok' });
  });

  it('throws ApiClientError on error responses and network failures', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          code: 'BAD_REQUEST',
          message: 'Bad request',
          requestId: 'req-mob-1',
        }),
        {
          status: 400,
          headers: { 'content-type': 'application/json' },
        },
      ),
    );

    await expect(apiRequest('/bad', { baseUrl: 'http://localhost:4000' })).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 400,
      code: 'BAD_REQUEST',
      requestId: 'req-mob-1',
    });

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network down'));
    await expect(
      apiRequest('/health', { baseUrl: 'http://localhost:4000' }),
    ).rejects.toBeInstanceOf(ApiClientError);
  });

  it('performs single-flight refresh with SecureTokenStorage and rotates tokens', async () => {
    let storedRefresh: string | null = 'old-refresh-token';
    const mockStorage: SecureTokenStorage = {
      getRefreshToken: async () => storedRefresh,
      setRefreshToken: async (token) => {
        storedRefresh = token;
      },
      clearRefreshToken: async () => {
        storedRefresh = null;
      },
    };

    setMobileAccessToken('expired-access');
    let refreshCalls = 0;
    let meCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/refresh')) {
        refreshCalls += 1;
        return new Response(
          JSON.stringify({
            data: {
              tokens: {
                accessToken: 'new-access',
                refreshToken: 'new-refresh-token',
              },
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      meCalls += 1;
      if (meCalls <= 2) {
        return new Response(JSON.stringify({ code: 'UNAUTHORIZED', message: 'Expired' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ data: { user: { id: 'm1' } } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    const [r1, r2] = await Promise.all([
      apiRequest<{ data: { user: { id: string } } }>('/api/v1/auth/me', {
        baseUrl: 'http://localhost:4000',
        tokenStorage: mockStorage,
      }),
      apiRequest<{ data: { user: { id: string } } }>('/api/v1/auth/me', {
        baseUrl: 'http://localhost:4000',
        tokenStorage: mockStorage,
      }),
    ]);

    expect(refreshCalls).toBe(1);
    expect(storedRefresh).toBe('new-refresh-token');
    expect(getMobileAccessToken()).toBe('new-access');
    expect(r1.data.user.id).toBe('m1');
    expect(r2.data.user.id).toBe('m1');
  });
});
