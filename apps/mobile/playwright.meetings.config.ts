import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,testMatch:'**/meetings.e2e.ts',outputDir:'../../test-results/meetings',timeout:180000});
