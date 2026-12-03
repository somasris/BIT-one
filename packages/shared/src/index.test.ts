import { describe, expect, it } from 'vitest';
import { createHealthResponse, healthResponseSchema } from './index.js';

describe('@bitone/shared health helpers', () => {
  it('creates a valid health response for PS Core', () => {
    const payload = createHealthResponse('bitone-test');
    const parsed = healthResponseSchema.parse(payload);

    expect(parsed.status).toBe('ok');
    expect(parsed.service).toBe('bitone-test');
    expect(parsed.workspace).toBe('PS Core');
  });
});
