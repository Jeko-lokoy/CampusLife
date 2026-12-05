import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,testMatch:'**/redesign.e2e.ts',outputDir:'../../test-results/mobile-redesign'});
