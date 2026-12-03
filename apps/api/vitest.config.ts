import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Integration test files share one PostgreSQL database; run files sequentially.
    fileParallelism: false,
    setupFiles: ['src/test/vitest.setup.ts'],
  },
});
