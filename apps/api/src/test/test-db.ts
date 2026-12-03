import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEnvCache } from '../config/env.js';

const DEFAULT_TEST_DATABASE_URL =
  'postgresql://postgres:postgres@localhost:5432/bitone_test?schema=public';

function readEnvFileKey(filePath: string, key: string): string | undefined {
  if (!existsSync(filePath)) {
    return undefined;
  }
  const content = readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const k = line.slice(0, eqIndex).trim();
    if (k !== key) {
      continue;
    }
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    return val;
  }
  return undefined;
}

export function deriveTestDatabaseUrl(devDatabaseUrl: string): string {
  const url = new URL(devDatabaseUrl);
  const currentDb = url.pathname.replace(/^\//, '');
  if (!currentDb) {
    url.pathname = '/bitone_test';
    return url.toString();
  }
  url.pathname = currentDb.endsWith('_test') ? `/${currentDb}` : `/${currentDb}_test`;
  return url.toString();
}

export function assertTestDatabaseUrl(databaseUrl: string): void {
  const url = new URL(databaseUrl);
  const dbName = url.pathname.replace(/^\//, '');
  if (!dbName || (!dbName.endsWith('_test') && dbName !== 'test')) {
    throw new Error(
      `Refusing to run destructive integration tests against non-test database "${dbName}". ` +
        'Set TEST_DATABASE_URL (or DATABASE_URL in test mode) to a dedicated *_test database.',
    );
  }
}

export function resolveTestDatabaseUrl(cwd: string = process.cwd()): string {
  if (process.env.TEST_DATABASE_URL) {
    assertTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    return process.env.TEST_DATABASE_URL;
  }

  if (process.env.DATABASE_URL) {
    assertTestDatabaseUrl(process.env.DATABASE_URL);
    return process.env.DATABASE_URL;
  }

  const envTestPath = resolve(cwd, '.env.test');
  const testFileUrl =
    readEnvFileKey(envTestPath, 'TEST_DATABASE_URL') ?? readEnvFileKey(envTestPath, 'DATABASE_URL');
  if (testFileUrl) {
    assertTestDatabaseUrl(testFileUrl);
    return testFileUrl;
  }

  const envPath = resolve(cwd, '.env');
  const explicitTestFromEnv = readEnvFileKey(envPath, 'TEST_DATABASE_URL');
  if (explicitTestFromEnv) {
    assertTestDatabaseUrl(explicitTestFromEnv);
    return explicitTestFromEnv;
  }

  const devUrl = readEnvFileKey(envPath, 'DATABASE_URL');
  if (devUrl) {
    const derived = deriveTestDatabaseUrl(devUrl);
    assertTestDatabaseUrl(derived);
    return derived;
  }

  return DEFAULT_TEST_DATABASE_URL;
}

export function loadTestEnv(options?: { emailProvider?: 'test' | 'dev' | 'smtp' }): string {
  const testDbUrl = resolveTestDatabaseUrl();
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = testDbUrl;
  if (options?.emailProvider) {
    process.env.EMAIL_PROVIDER = options.emailProvider;
  }
  resetEnvCache();
  return testDbUrl;
}
