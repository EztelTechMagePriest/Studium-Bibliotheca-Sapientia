import { defineConfig } from '@playwright/test';

// End-to-end tests against the local stack: `supabase start` must be running.
// The API and the web dev server are started here unless they already are.
export default defineConfig({
  testDir: 'e2e',
  // the specs share the seed accounts, so they run one at a time
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  globalTeardown: './e2e/teardown.ts',
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node --env-file=.env src/server.ts',
      cwd: '../studium-api',
      url: 'http://localhost:3000/api/v1/health',
      env: { PORT: '3000', LOG_LEVEL: 'warn' },
      reuseExistingServer: true,
    },
    {
      command: 'node node_modules/vite/bin/vite.js --port 5173 --strictPort',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
    },
  ],
});
