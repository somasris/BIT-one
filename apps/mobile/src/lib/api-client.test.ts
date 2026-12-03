import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseMobileEnv } from '../config/env';
import { ApiClientError, apiRequest } from './api-client';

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
});
