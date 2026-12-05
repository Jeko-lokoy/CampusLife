import {defineConfig} from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,testMatch:'**/loading.e2e.ts',outputDir:'../../test-results/mobile-loading',timeout:120000});
