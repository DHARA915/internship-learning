
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',

  fullyParallel: true,

  forbidOnly: !!process.env.CI,

  retries: process.env.CI ? 2 : 0,

  workers: process.env.CI ? 2 : undefined,

  // HTML test report
  reporter: 'html',

  use: {
    baseURL: 'http://127.0.0.1:5173',
    browserName: 'chromium',

    // Capture screenshot when test fails
    screenshot: 'only-on-failure',

    // Keep video when test fails
    video: 'retain-on-failure',

    // Record trace on first retry
    trace: 'on-first-retry',
  },

  // Automatically start React application
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1',
    cwd: './sample-app',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
