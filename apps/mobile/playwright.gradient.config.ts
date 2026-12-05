import {defineConfig} from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,testMatch:'**/gradient-bounds.e2e.ts',outputDir:'../../test-results/gradient-bounds'});
