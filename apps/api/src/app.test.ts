import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from '@bitone/shared';
import { createApp } from './app.js';

describe('@bitone/api health endpoint', () => {
  it('GET /health returns 200 with valid PS Core health payload', async () => {
    const app = createApp();
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    const parsed = healthResponseSchema.parse(response.body);
    expect(parsed.status).toBe('ok');
    expect(parsed.service).toBe('bitone-api');
    expect(parsed.workspace).toBe('PS Core');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const app = createApp();
    const response = await request(app).get('/unknown');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      code: 'NOT_FOUND',
      message: 'Resource not found',
    });
  });
});
