import { apiErrorResponseSchema } from '@bitone/shared';
import { ERROR_CODES } from '@bitone/types';
import { mobileEnv } from '../config/env';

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

export interface MobileApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  baseUrl?: string;
}

export async function apiRequest<T>(
  path: string,
  options: MobileApiRequestOptions = {},
): Promise<T> {
  const { body, baseUrl = mobileEnv.EXPO_PUBLIC_API_URL, headers, ...init } = options;
  const url = `${baseUrl.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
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
