import { describe, expect, it } from 'vitest';
import {
  apiErrorResponseSchema,
  createApiErrorResponse,
  createApiSuccessResponse,
  createHealthResponse,
  createPaginationMeta,
  createReadinessResponse,
  healthResponseSchema,
  paginationQuerySchema,
  readinessResponseSchema,
  uuidParamSchema,
} from './index.js';

describe('@bitone/shared health and readiness helpers', () => {
  it('creates a valid health response for PS Core', () => {
    const payload = createHealthResponse('bitone-test');
    const parsed = healthResponseSchema.parse(payload);

    expect(parsed.status).toBe('ok');
    expect(parsed.service).toBe('bitone-test');
    expect(parsed.workspace).toBe('PS Core');
  });

  it('creates a valid readiness response for up and down database states', () => {
    const up = readinessResponseSchema.parse(createReadinessResponse('bitone-api', 'up'));
    expect(up.status).toBe('ok');
    expect(up.checks.database).toBe('up');

    const down = readinessResponseSchema.parse(createReadinessResponse('bitone-api', 'down'));
    expect(down.status).toBe('degraded');
    expect(down.checks.database).toBe('down');
  });
});

describe('@bitone/shared API response and validation helpers', () => {
  it('creates standard success and error envelopes', () => {
    expect(createApiSuccessResponse({ id: '1' }, 'req-123')).toEqual({
      data: { id: '1' },
      requestId: 'req-123',
    });

    const err = createApiErrorResponse('BAD_REQUEST', 'Invalid input', {
      details: [{ path: 'name' }],
      requestId: 'req-123',
    });
    expect(apiErrorResponseSchema.parse(err)).toEqual(err);
  });

  it('parses pagination defaults and computes metadata', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(paginationQuerySchema.parse({ page: '2', limit: '50' })).toEqual({ page: 2, limit: 50 });
    expect(() => paginationQuerySchema.parse({ limit: 101 })).toThrow();

    expect(createPaginationMeta(1, 20, 0)).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
    expect(createPaginationMeta(2, 20, 45)).toEqual({
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
    });
  });

  it('validates UUID route params', () => {
    const valid = '550e8400-e29b-41d4-a716-446655440000';
    expect(uuidParamSchema.parse({ id: valid })).toEqual({ id: valid });
    expect(() => uuidParamSchema.parse({ id: 'not-a-uuid' })).toThrow();
  });
});
