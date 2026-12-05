import {defineConfig} from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,testMatch:'**/feedback.e2e.ts',outputDir:'../../test-results/feedback'});
