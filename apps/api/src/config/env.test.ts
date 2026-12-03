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

  it('parses SMTP configuration with safe boolean handling', () => {
    const parsed = parseEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/bitone',
      JWT_ACCESS_SECRET: 'a-very-long-production-secret-at-least-32-chars',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '465',
      SMTP_SECURE: 'true',
      SMTP_USER: 'mailer@example.com',
      SMTP_PASSWORD: 'secret-password',
      SMTP_FROM: 'BITone <noreply@example.com>',
    });

    expect(parsed.EMAIL_PROVIDER).toBe('smtp');
    expect(parsed.SMTP_HOST).toBe('smtp.example.com');
    expect(parsed.SMTP_PORT).toBe(465);
    expect(parsed.SMTP_SECURE).toBe(true);
    expect(parsed.SMTP_FROM).toBe('BITone <noreply@example.com>');

    const falseSecure = parseEnv({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/bitone',
      SMTP_SECURE: 'false',
    });
    expect(falseSecure.SMTP_SECURE).toBe(false);
  });
});
