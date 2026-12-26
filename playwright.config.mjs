import { defineConfig } from '@playwright/test';

const desktop = { width: 1200, height: 900 };
const phone = { width: 390, height: 844 };

// In Chromium every test runs four times: two themes, two widths. The theme is driven
// through prefers-color-scheme, which is how the kit picks it without JS.
// Firefox and WebKit (Safari's engine) run everything except the screenshots, twice: between
// the two runs both themes and both widths are covered. Baselines per engine would triple the
// images to review and mostly record how each one draws text.
const noScreenshots = { testIgnore: 'visual.spec.mjs' };

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  snapshotPathTemplate: 'tests/__screenshots__/{projectName}/{arg}{ext}',
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' },
  },
  use: {
    baseURL: 'http://127.0.0.1:8765',
    browserName: 'chromium',
    deviceScaleFactor: 1,
  },
  projects: [
    { name: 'desktop-dark', use: { viewport: desktop, colorScheme: 'dark' } },
    { name: 'desktop-light', use: { viewport: desktop, colorScheme: 'light' } },
    { name: 'phone-dark', use: { viewport: phone, colorScheme: 'dark' } },
    { name: 'phone-light', use: { viewport: phone, colorScheme: 'light' } },
    { name: 'firefox-desktop-dark', ...noScreenshots, use: { browserName: 'firefox', viewport: desktop, colorScheme: 'dark' } },
    { name: 'firefox-phone-light', ...noScreenshots, use: { browserName: 'firefox', viewport: phone, colorScheme: 'light' } },
    { name: 'webkit-desktop-dark', ...noScreenshots, use: { browserName: 'webkit', viewport: desktop, colorScheme: 'dark' } },
    { name: 'webkit-phone-light', ...noScreenshots, use: { browserName: 'webkit', viewport: phone, colorScheme: 'light' } },
  ],
  webServer: {
    command: 'node scripts/serve.mjs 8765',
    url: 'http://127.0.0.1:8765/index.html',
    reuseExistingServer: !process.env.CI,
  },
});
