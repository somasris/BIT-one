import { apiErrorResponseSchema } from '@bitone/shared';
import { ERROR_CODES } from '@bitone/types';
import { mobileEnv } from '../config/env';
import { mobileTokenStorage, type SecureTokenStorage } from './token-storage';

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

export function getMobileErrorMessage(
  error: unknown,
  fallback = 'An unexpected error occurred',
): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export interface MobileApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  baseUrl?: string;
  skipAuthRefresh?: boolean;
  tokenStorage?: SecureTokenStorage;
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

export function setMobileAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getMobileAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setMobileUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

async function performSingleFlightRefresh(
  baseUrl: string,
  storage: SecureTokenStorage,
): Promise<boolean> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const refreshToken = await storage.getRefreshToken();
      if (!refreshToken) {
        inMemoryAccessToken = null;
        return false;
      }

      const url = `${baseUrl.replace(/\/$/, '')}/api/v1/auth/refresh`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Platform': 'mobile',
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        inMemoryAccessToken = null;
        await storage.clearRefreshToken();
        return false;
      }

      const payload = (await response.json()) as {
        data?: { tokens?: { accessToken?: string; refreshToken?: string } };
      };

      const nextAccess = payload?.data?.tokens?.accessToken ?? null;
      const nextRefresh = payload?.data?.tokens?.refreshToken ?? null;

      if (!nextAccess || !nextRefresh) {
        inMemoryAccessToken = null;
        await storage.clearRefreshToken();
        return false;
      }

      inMemoryAccessToken = nextAccess;
      await storage.setRefreshToken(nextRefresh);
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

async function executeMobileFetch<T>(
  path: string,
  options: MobileApiRequestOptions,
  hasRetried: boolean,
): Promise<T> {
  const {
    body,
    baseUrl = mobileEnv.EXPO_PUBLIC_API_URL,
    headers,
    skipAuthRefresh,
    tokenStorage = mobileTokenStorage,
    ...init
  } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl.replace(/\/$/, '')}${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'X-Client-Platform': 'mobile',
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
    const refreshed = await performSingleFlightRefresh(baseUrl, tokenStorage);
    if (refreshed) {
      return executeMobileFetch<T>(path, options, true);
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

export async function apiRequest<T>(
  path: string,
  options: MobileApiRequestOptions = {},
): Promise<T> {
  return executeMobileFetch<T>(path, options, false);
}
