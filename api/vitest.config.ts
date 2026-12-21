import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://archcrm:archcrm@localhost:5432/archcrm_test',
      BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234',
      BETTER_AUTH_URL: 'http://localhost:3000',
      WEB_ORIGINS: 'http://localhost:5173',
      META_APP_ID: 'test-app',
      META_APP_SECRET: 'test-app-secret',
      META_VERIFY_TOKEN: 'test-verify',
      INBOUND_EMAIL_DOMAIN: 'leads.example.com',
      INBOUND_EMAIL_SECRET: 'inbound-secret',
      DISABLE_JOBS: 'true',
    },
    fileParallelism: false,
    hookTimeout: 30000,
    // Long end-to-end tests (custom fields makes ~40 calls) can pass 5 s when the machine is busy.
    testTimeout: 15000,
  },
});
