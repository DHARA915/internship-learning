import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    // Tests mock repositories; an unreachable database makes any unmocked query fail instead of touching dev data.
    // Always local storage with no keys: tests must never reach a real bucket, whatever the shell has set.
    env: { NODE_ENV: 'test', LOG_LEVEL: 'silent', STORAGE_DRIVER: 'local', S3_ENDPOINT: '', S3_BUCKET: '', S3_ACCESS_KEY_ID: '', S3_SECRET_ACCESS_KEY: '', DATABASE_URL: 'postgres://test:test@127.0.0.1:1/none' },
  },
});
