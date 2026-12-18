/**
 * Playwright E2E test configuration for Solitaire Royale.
 * Tests run against the built Electron app in a headless Docker container.
 */

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60000,
  retries: 1,
  use: {
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'electron',
      use: {
        // Electron apps are tested via main process
      },
    },
  ],
});