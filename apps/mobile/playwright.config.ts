import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests', testMatch: '**/mobile.e2e.ts', workers: 1, fullyParallel: false,
  retries: 0, timeout: 90_000, reporter: 'list',
  expect: { timeout: 30_000 },
  outputDir: '../../test-results/mobile',
  use: {
    baseURL: 'http://127.0.0.1:8087', viewport: { width: 390, height: 844 },
    colorScheme: 'light', headless: true,
    channel: process.platform === 'win32' ? 'msedge' : undefined,
    trace: 'retain-on-failure',
  },
});
