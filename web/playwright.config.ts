// Browser regression tests for screens (npm run e2e). They need the API and web dev servers running
// (API on 3010, web on 5191 with API_PROXY) and a local database; global-setup makes a fresh test firm.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: process.env.E2E_BASE ?? 'http://localhost:5191',
    storageState: 'e2e/.auth/state.json',
    trace: 'off',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
});
