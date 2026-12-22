import { z } from 'zod';
import {
  INITIAL_WORKSPACE_NAME,
  type ApiErrorResponse,
  type ApiSuccessResponse,
  type ErrorCode,
  type HealthResponse,
  type PaginationMeta,
  type ReadinessCheckStatus,
  type ReadinessResponse,
} from '@bitone/types';

export * from './auth.js';
export * from './rbac.js';
export * from './workspace.js';
export * from './people-groups.js';
export * from './projects.js';
export * from './responsibilities.js';
export * from './tasks.js';
export * from './milestones-calendar.js';
export * from './availability.js';
export * from './communication.js';

export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string().min(1),
  workspace: z.string().min(1),
  timestamp: z.string().datetime(),
});

export const readinessResponseSchema = healthResponseSchema.extend({
  checks: z.object({
    database: z.enum(['up', 'down']),
  }),
});

export const apiErrorResponseSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.unknown().optional(),
  requestId: z.string().min(1).optional(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const uuidParamSchema = z.object({
  id: z.string().uuid(),
});

export function createHealthResponse(service: string): HealthResponse {
  return {
    status: 'ok',
    service,
    workspace: INITIAL_WORKSPACE_NAME,
    timestamp: new Date().toISOString(),
  };
}

export function createReadinessResponse(
  service: string,
  databaseStatus: ReadinessCheckStatus,
): ReadinessResponse {
  return {
    status: databaseStatus === 'up' ? 'ok' : 'degraded',
    service,
    workspace: INITIAL_WORKSPACE_NAME,
    timestamp: new Date().toISOString(),
    checks: {
      database: databaseStatus,
    },
  };
}

export function createApiSuccessResponse<T>(data: T, requestId?: string): ApiSuccessResponse<T> {
  return requestId ? { data, requestId } : { data };
}

export function createApiErrorResponse(
  code: ErrorCode | string,
  message: string,
  options?: { details?: unknown; requestId?: string },
): ApiErrorResponse {
  return {
    code,
    message,
    ...(options?.details !== undefined ? { details: options.details } : {}),
    ...(options?.requestId !== undefined ? { requestId: options.requestId } : {}),
  };
}

export function createPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  const safeTotal = Math.max(0, total);
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / limit);
  return {
    page,
    limit,
    total: safeTotal,
    totalPages,
  };
}
