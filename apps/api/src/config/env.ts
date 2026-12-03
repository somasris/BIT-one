import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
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
