import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({ ...base, testMatch: '**/students.e2e.ts', outputDir: '../../test-results/students', timeout: 180000 });
