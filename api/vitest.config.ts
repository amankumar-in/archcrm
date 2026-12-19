import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://archcrm:archcrm@localhost:5432/archcrm_test',
      BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234',
      BETTER_AUTH_URL: 'http://localhost:3000',
      WEB_ORIGINS: 'http://localhost:5173',
    },
    fileParallelism: false,
    hookTimeout: 30000,
  },
});
