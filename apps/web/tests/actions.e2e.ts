import {test,expect} from '@playwright/test';
import {authCopy} from '@campuslife/shared';
test('one overview click executes during a focus refresh without navigating away and back',async({page})=>{
  await page.goto('/');await page.getByLabel(authCopy.email,{exact:true}).fill('demo-serving-one@example.invalid');await page.getByLabel(authCopy.password,{exact:true}).fill('LocalDemoOnly-2026!');await page.getByRole('button',{name:authCopy.signIn,exact:true}).click();await expect(page.getByRole('heading',{name:'Overview',exact:true})).toBeVisible();
  let release!:()=>void,blocked!:()=>void,held=false,overviewRequests=0;const gate=new Promise<void>(resolve=>{release=resolve;}),started=new Promise<void>(resolve=>{blocked=resolve;});
  page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/overviewCall'))overviewRequests++;});
  await page.route('**/securetoken.googleapis.com/**',async route=>{if(!held){held=true;blocked();await gate;}await route.continue();});
  try{
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await started;
    await page.getByRole('button',{name:'Refresh overview',exact:true}).click();
    await expect(page.getByText('Working. Please wait...',{exact:true})).toBeVisible();expect(overviewRequests).toBe(0);
    release();await expect(page.getByText('Latest meeting gathered',{exact:true})).toBeVisible();expect(overviewRequests).toBe(1);
    await expect(page.getByText('Working. Please wait...',{exact:true})).toHaveCount(0);
    await page.getByRole('navigation').getByRole('button',{name:'Campus Students',exact:true}).click();await page.getByRole('button',{name:'Load records',exact:true}).click();await expect(page.getByRole('columnheader',{name:'Name',exact:true})).toBeVisible();
  }finally{release();await page.unrouteAll({behavior:'wait'});}
});


test('web activity extends the fifteen-minute limit and expiry removes the workspace',async({page})=>{
  await page.goto('/');await page.getByLabel(authCopy.email,{exact:true}).fill('demo-serving-one@example.invalid');await page.getByLabel(authCopy.password,{exact:true}).fill('LocalDemoOnly-2026!');await page.getByRole('button',{name:authCopy.signIn,exact:true}).click();await expect(page.getByRole('heading',{name:'Overview',exact:true})).toBeVisible();
  const base=Date.now();await page.clock.setFixedTime(base+14*60*1000);await page.keyboard.press('Shift');
  await page.clock.setFixedTime(base+28*60*1000);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(page.getByRole('navigation',{name:'Administration'})).toBeVisible();
  await page.clock.setFixedTime(base+29*60*1000+1000);await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await expect(page.getByRole('navigation',{name:'Administration'})).toHaveCount(0);await expect(page.getByLabel(authCopy.email,{exact:true})).toBeVisible();
});
