import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, apiRequest } from './api-client';

describe('@bitone/web apiRequest', () => {
  afterEach(() => {
    vi.restoreAllMocks();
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

  it('throws ApiClientError with parsed ApiErrorResponse details on error responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          code: 'NOT_FOUND',
          message: 'Resource not found',
          requestId: 'req-404',
        }),
        {
          status: 404,
          headers: { 'content-type': 'application/json' },
        },
      ),
    );

    await expect(
      apiRequest('/missing', { baseUrl: 'http://localhost:4000' }),
    ).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 404,
      code: 'NOT_FOUND',
      message: 'Resource not found',
      requestId: 'req-404',
    });
  });

  it('wraps network failures in ApiClientError with status 0', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Failed to fetch'));

    try {
      await apiRequest('/health', { baseUrl: 'http://localhost:4000' });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      expect((err as ApiClientError).status).toBe(0);
    }
  });

  it('performs single-flight refresh on concurrent 401 responses and retries requests', async () => {
    let refreshCalls = 0;
    let meCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/refresh')) {
        refreshCalls += 1;
        return new Response(
          JSON.stringify({ data: { tokens: { accessToken: 'new-access-token' } } }),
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

      return new Response(JSON.stringify({ data: { user: { id: 'u1' } } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    const [r1, r2] = await Promise.all([
      apiRequest<{ data: { user: { id: string } } }>('/api/v1/auth/me', {
        baseUrl: 'http://localhost:4000',
      }),
      apiRequest<{ data: { user: { id: string } } }>('/api/v1/auth/me', {
        baseUrl: 'http://localhost:4000',
      }),
    ]);

    expect(refreshCalls).toBe(1);
    expect(r1.data.user.id).toBe('u1');
    expect(r2.data.user.id).toBe('u1');
  });
});
