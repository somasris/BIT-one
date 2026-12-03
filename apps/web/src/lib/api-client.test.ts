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
});
