import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    // Tests mock repositories; an unreachable database makes any unmocked query fail instead of touching dev data.
    env: { NODE_ENV: 'test', LOG_LEVEL: 'silent', DATABASE_URL: 'postgres://test:test@127.0.0.1:1/none' },
  },
});
