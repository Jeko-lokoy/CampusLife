import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({ ...base, testMatch: '**/auth.e2e.ts',
  outputDir: '../../test-results/auth', timeout: 120000,
});
