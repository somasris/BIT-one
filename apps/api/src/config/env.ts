import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(60).default(15),
  WEB_APP_URL: z.string().url().default('http://localhost:5173'),
  EMAIL_PROVIDER: z.enum(['dev', 'test', 'smtp']).default('dev'),
  SMTP_HOST: z.string().trim().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z
    .preprocess((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') {
        const normalized = val.trim().toLowerCase();
        if (normalized === 'true' || normalized === '1') return true;
        if (normalized === 'false' || normalized === '0' || normalized === '') return false;
      }
      return val;
    }, z.boolean())
    .default(false),
  SMTP_USER: z.string().trim().min(1).optional(),
  SMTP_PASSWORD: z.string().min(1).optional(),
  SMTP_FROM: z.string().trim().min(1).optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(rawEnv: Record<string, string | undefined>): AppEnv {
  const nodeEnv = rawEnv.NODE_ENV ?? 'development';
  const normalizedEnv = {
    ...rawEnv,
    NODE_ENV: nodeEnv,
    DATABASE_URL:
      rawEnv.DATABASE_URL ??
      (nodeEnv === 'test'
        ? 'postgresql://postgres:postgres@localhost:5432/bitone_test?schema=public'
        : undefined),
    JWT_ACCESS_SECRET:
      rawEnv.JWT_ACCESS_SECRET ??
      (nodeEnv !== 'production' ? 'bitone-dev-test-jwt-access-secret-min-32-chars' : undefined),
    EMAIL_PROVIDER:
      rawEnv.EMAIL_PROVIDER ??
      (nodeEnv === 'test' ? 'test' : nodeEnv === 'production' ? 'smtp' : 'dev'),
  };

  return envSchema.parse(normalizedEnv);
}

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
