import { apiErrorResponseSchema } from '@bitone/shared';
import { ERROR_CODES } from '@bitone/types';
import { webEnv } from '../config/env';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(
    message: string,
    options: {
      status: number;
      code: string;
      details?: unknown;
      requestId?: string;
    },
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
    this.requestId = options.requestId;
  }
}

export function getErrorMessage(error: unknown, fallback = 'An unexpected error occurred'): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  baseUrl?: string;
  skipAuthRefresh?: boolean;
}

const AUTH_NO_REFRESH_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
]);

let inMemoryAccessToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;
let inFlightRefresh: Promise<boolean> | null = null;

export function setWebAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function setWebUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

async function performSingleFlightRefresh(baseUrl: string): Promise<boolean> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const url = `${baseUrl.replace(/\/$/, '')}/api/v1/auth/refresh`;
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        inMemoryAccessToken = null;
        return false;
      }

      const payload = (await response.json()) as {
        data?: { tokens?: { accessToken?: string } };
      };
      const nextToken = payload?.data?.tokens?.accessToken ?? null;
      inMemoryAccessToken = nextToken;
      return true;
    } catch {
      inMemoryAccessToken = null;
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

async function executeFetch<T>(
  path: string,
  options: ApiRequestOptions,
  hasRetried: boolean,
): Promise<T> {
  const { body, baseUrl = webEnv.VITE_API_URL, headers, skipAuthRefresh, ...init } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl.replace(/\/$/, '')}${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      credentials: 'include',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(inMemoryAccessToken ? { Authorization: `Bearer ${inMemoryAccessToken}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw new ApiClientError(error instanceof Error ? error.message : 'Network request failed', {
      status: 0,
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
    });
  }

  if (
    response.status === 401 &&
    !hasRetried &&
    !skipAuthRefresh &&
    !AUTH_NO_REFRESH_PATHS.has(normalizedPath)
  ) {
    const refreshed = await performSingleFlightRefresh(baseUrl);
    if (refreshed) {
      return executeFetch<T>(path, options, true);
    }
    onUnauthorizedHandler?.();
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const parsedError = apiErrorResponseSchema.safeParse(payload);
    if (parsedError.success) {
      throw new ApiClientError(parsedError.data.message, {
        status: response.status,
        code: parsedError.data.code,
        details: parsedError.data.details,
        requestId: parsedError.data.requestId,
      });
    }

    throw new ApiClientError(`Request failed with status ${response.status}`, {
      status: response.status,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    });
  }

  return payload as T;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return executeFetch<T>(path, options, false);
}
