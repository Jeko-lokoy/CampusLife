import {defineConfig} from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,testMatch:'**/meeting-layout.e2e.ts',outputDir:'../../test-results/meeting-layout'});
