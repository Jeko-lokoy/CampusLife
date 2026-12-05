import {defineConfig} from '@playwright/test';
import base from './playwright.config';
// Use a development preview: production React omits invalid DOM attribute warnings.
export default defineConfig({...base,testMatch:'**/svg.e2e.ts',outputDir:'../../test-results/svg',use:{...base.use,baseURL:process.env.CAMPUSLIFE_DEV_WEB_URL??'http://127.0.0.1:8081'}});
