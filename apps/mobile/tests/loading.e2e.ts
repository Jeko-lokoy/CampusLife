import {test,expect} from '@playwright/test';
import {authCopy,studentCopy as c,mobileWorkflowCopy as ux} from '@campuslife/shared';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
test('students load on opening, a single tap survives foreground verification and filters stay optional',async({page})=>{
  await page.goto('/account');await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();await page.getByLabel(authCopy.email,{exact:true}).fill('demo-serving-one@example.invalid');await page.getByLabel(authCopy.password,{exact:true}).fill('LocalDemoOnly-2026!');await page.getByRole('button',{name:authCopy.signIn,exact:true}).click();await expect(page.getByRole('heading',{name:authCopy.online,exact:true})).toBeVisible();await page.getByRole('button',{name:'Back',exact:true}).click();
  let reads=0;page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/listStudentsCall'))reads++;});const first=page.waitForResponse(response=>response.url().endsWith('/listStudentsCall'));
  await page.getByRole('tab',{name:'Students',exact:true}).click();expect((await first).status()).toBe(200);await expect(page.getByText(ux.loadingStudents,{exact:true})).toHaveCount(0);expect(reads).toBe(1);await expect(page.getByLabel(c.gradeFilter,{exact:true})).toHaveCount(0);
  let release!:()=>void,signal!:()=>void,held=false;const gate=new Promise<void>(resolve=>{release=resolve;}),started=new Promise<void>(resolve=>{signal=resolve;});await page.route('**/securetoken.googleapis.com/**',async route=>{if(!held){held=true;signal();await gate;}await route.continue();});
  try{
    await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'));});await started;
    await page.getByRole('button',{name:c.searchAction,exact:true}).click();await expect(page.getByText(ux.loadingStudents,{exact:true})).toBeVisible();expect(reads).toBe(1);const refreshed=page.waitForResponse(response=>response.url().endsWith('/listStudentsCall'));release();expect((await refreshed).status()).toBe(200);await expect(page.getByText(ux.loadingStudents,{exact:true})).toHaveCount(0);expect(reads).toBe(2);
    await page.getByRole('button',{name:ux.filters,exact:true}).click();await expect(page.getByLabel(c.gradeFilter,{exact:true})).toBeVisible();await page.getByRole('button',{name:ux.hideFilters,exact:true}).click();await expect(page.getByLabel(c.gradeFilter,{exact:true})).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await mkdir(path.resolve('../../.artifacts/mobile-ux'),{recursive:true});await page.screenshot({path:'../../.artifacts/mobile-ux/students.png',fullPage:true});
  }finally{release();await page.unrouteAll({behavior:'wait'});}
});
