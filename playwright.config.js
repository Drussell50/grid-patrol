const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  timeout: 120000,
  expect: { timeout: 20000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'python3 -m http.server 4173 --bind 127.0.0.1',
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'iphone',
      use: { ...devices['iPhone 13'], browserName: 'webkit' },
    },
    {
      name: 'iphone-landscape',
      use: {
        browserName: 'webkit',
        viewport: { width: 667, height: 375 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        userAgent: devices['iPhone SE'].userAgent,
      },
    },
    {
      name: 'ipad',
      use: { ...devices['iPad (gen 7)'], browserName: 'webkit' },
    },
    {
      name: 'desktop',
      use: { browserName: 'webkit', viewport: { width: 1280, height: 800 }, hasTouch: false },
    },
  ],
});
