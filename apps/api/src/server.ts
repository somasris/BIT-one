import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from './app.js';
import { getEnv } from './config/env.js';
import { logger } from './lib/logger.js';
import { disconnectDatabase } from './lib/prisma.js';

if (process.env.NODE_ENV !== 'test' && !process.env.DATABASE_URL) {
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

const env = getEnv();
const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info('server_started', {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
  });
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  logger.info('server_shutting_down', { signal });

  server.close(async () => {
    try {
      await disconnectDatabase();
      logger.info('database_disconnected');
      process.exit(0);
    } catch (error) {
      logger.error('database_disconnect_failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
