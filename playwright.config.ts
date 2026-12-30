// Playwright: end-to-end test layer (docs/decisions/0013-test-layers.md).
// Tests run against `astro preview` serving the built dist/, so the site
// must be built first. Setup: research/0006-test-layers.md.

import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env.CI;
// Not 4321: that is `make dev`'s port, and locally Playwright reuses any
// server already on its port, so the tests would run against the dev server.
const PORT = 4322;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  workers: CI ? 1 : undefined,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Problem: when an AI agent runs the tests, astro preview starts its
    // server in the background and exits, so Playwright fails with
    // "webServer exited early" and the server is left running.
    // Fix: --ignore-lock keeps the server in the foreground, so Playwright
    // starts it, waits for it and stops it after the tests.
    command: `node_modules/.bin/astro preview --port ${PORT} --ignore-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !CI,
    timeout: 60_000,
  },
});
