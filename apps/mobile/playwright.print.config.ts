import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({ ...base, testMatch: '**/print-artifacts.e2e.ts', outputDir: '../../test-results/print', timeout: 120000 });
