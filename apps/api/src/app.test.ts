import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { healthResponseSchema, readinessResponseSchema } from '@bitone/shared';
import { createApp } from './app.js';
import * as prismaLib from './lib/prisma.js';
import { errorHandler } from './middleware/error-handler.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { validateRequest } from './middleware/validate.js';

describe('@bitone/api platform endpoints and middleware', () => {
  it('GET /health returns 200 with valid PS Core health payload and X-Request-Id', async () => {
    const app = createApp();
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();

    const parsed = healthResponseSchema.parse(res.body);
    expect(parsed.status).toBe('ok');
    expect(parsed.service).toBe('bitone-api');
    expect(parsed.workspace).toBe('PS Core');
  });

  it('GET /api/v1/health returns 200 and preserves safe incoming X-Request-Id', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/health').set('X-Request-Id', 'req-custom-01');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe('req-custom-01');
  });

  it('GET /health/ready returns 200 when database is up and 503 when down', async () => {
    const app = createApp();
    const spy = vi.spyOn(prismaLib, 'checkDatabaseHealth');

    spy.mockResolvedValueOnce('up');
    const upRes = await request(app).get('/health/ready');
    expect(upRes.status).toBe(200);
    expect(readinessResponseSchema.parse(upRes.body).checks.database).toBe('up');

    spy.mockResolvedValueOnce('down');
    const downRes = await request(app).get('/health/ready');
    expect(downRes.status).toBe(503);
    expect(readinessResponseSchema.parse(downRes.body).checks.database).toBe('down');

    spy.mockRestore();
  });

  it('returns standard 404 ApiErrorResponse with requestId for unknown routes', async () => {
    const app = createApp();
    const res = await request(app).get('/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      code: 'NOT_FOUND',
      message: 'Resource not found',
      requestId: res.headers['x-request-id'],
    });
  });

  it('validates request payloads with Zod and returns 400 VALIDATION_ERROR', async () => {
    const testApp = express();
    testApp.use(requestIdMiddleware);
    testApp.use(express.json());
    testApp.post(
      '/test-validate',
      validateRequest({ body: z.object({ name: z.string().min(2) }) }),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    testApp.use(errorHandler);

    const res = await request(testApp).post('/test-validate').send({ name: '' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
    expect(Array.isArray(res.body.details)).toBe(true);
  });
});
