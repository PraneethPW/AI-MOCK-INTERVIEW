import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:5190',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
  ],
  webServer: {
    command: 'npm run start -w backend',
    url: 'http://127.0.0.1:5190/api/health',
    reuseExistingServer: false,
    env: {
      PORT: '5190',
      NODE_ENV: 'test',
      DATABASE_URL: '',
      OPENROUTER_API_KEY: '',
      SQLITE_PATH: ':memory:',
      CLIENT_URL: 'http://127.0.0.1:5190',
    },
    timeout: 30_000,
  },
})
