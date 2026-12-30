import { defineConfig } from '@playwright/test';

/** Runs against the production build, so the published security policy is tested too. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    // Set PLAYWRIGHT_CHANNEL=chrome to use an installed Chrome instead of downloading a browser.
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
});
