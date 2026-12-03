import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

describe('@bitone/api env validation', () => {
  it('parses valid environment variables with defaults', () => {
    const parsed = parseEnv({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/bitone',
    });

    expect(parsed.PORT).toBe(4000);
    expect(parsed.CORS_ORIGIN).toBe('http://localhost:5173');
    expect(parsed.LOG_LEVEL).toBe('info');
  });

  it('throws when DATABASE_URL is missing outside test mode', () => {
    expect(() => parseEnv({ NODE_ENV: 'production' })).toThrow();
  });

  it('provides a test database fallback when NODE_ENV is test', () => {
    const parsed = parseEnv({ NODE_ENV: 'test' });
    expect(parsed.DATABASE_URL).toContain('bitone_test');
  });
});
