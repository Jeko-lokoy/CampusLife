import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({ ...base, testMatch: '**/qr.e2e.ts', outputDir: '../../test-results/qr', timeout: 180000 });
