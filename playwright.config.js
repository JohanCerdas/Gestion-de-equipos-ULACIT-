import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/playwright', open: 'never' }],
    ['json', { outputFile: 'reports/playwright-results.json' }],
  ],
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    {
      name: 'panel',
      testMatch: /(?:app|integration)\.spec\.js/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:5175' },
    },
    {
      name: 'campus-desktop',
      testIgnore: /(?:app|integration)\.spec\.js/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:4174' },
    },
    {
      name: 'campus-mobile',
      testIgnore: /(?:app|integration)\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        defaultBrowserType: 'chromium',
        baseURL: 'http://127.0.0.1:4174',
      },
    },
  ],
  webServer: [
    {
      command: 'npm run build && npm run preview -- --port 5175 --strictPort',
      url: 'http://127.0.0.1:5175',
      reuseExistingServer: false,
    },
    {
      command: 'node scripts/build.mjs --test-demo && node scripts/serve.mjs',
      url: 'http://127.0.0.1:4174',
      env: { PORT: '4174', STATIC_DIRECTORY: '.test-dist' },
      reuseExistingServer: false,
    },
  ],
});
