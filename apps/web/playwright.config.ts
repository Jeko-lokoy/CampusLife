import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'**/*.e2e.ts',workers:1,fullyParallel:false,timeout:120000,expect:{timeout:30000},outputDir:'../../test-results/web-admin',use:{baseURL:'http://127.0.0.1:8088',viewport:{width:1440,height:1000},channel:process.platform==='win32'?'msedge':undefined,headless:true,trace:'retain-on-failure'}});
