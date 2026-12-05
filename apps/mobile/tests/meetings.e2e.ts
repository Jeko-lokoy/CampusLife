import { test,expect,type Page } from '@playwright/test';
import { mobileDesignCopy as design,authCopy,meetingCopy as c,mobileWorkflowCopy as ux } from '@campuslife/shared';
import { randomUUID } from 'node:crypto';
import { mkdir,writeFile } from 'node:fs/promises';
import path from 'node:path';
const runId=randomUUID().slice(0,8);
const editedTitle=`Synthetic Edited Browser Meeting ${runId}`;
const date=`${2028+Math.floor(Math.random()*100)}-${String(1+Math.floor(Math.random()*12)).padStart(2,'0')}-${String(1+Math.floor(Math.random()*28)).padStart(2,'0')}`;
async function signIn(page:Page,account:string){await page.goto('/account');await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
  await page.getByLabel(authCopy.email,{exact:true}).fill(`${account}@example.invalid`);await page.getByLabel(authCopy.password,{exact:true}).fill('LocalDemoOnly-2026!');
  await page.getByRole('button',{name:authCopy.signIn,exact:true}).click();await expect(page.getByRole('heading',{name:authCopy.online,exact:true})).toBeVisible();
  if(account==='demo-administrator')await page.getByRole('button',{name:/Katipunan National High School$/u}).click();
  await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('tab',{name:'Meetings',exact:true}).click();}
test('Administrator creates, selects, shares and manages an audited meeting lifecycle',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));await signIn(page,'demo-administrator');
  await page.getByRole('button',{name:design.createMeeting,exact:true}).click();await page.getByLabel(c.name,{exact:true}).fill('Synthetic Browser Meeting');
  await page.getByLabel(c.date,{exact:true}).fill(date);await page.getByRole('button',{name:c.save,exact:true}).click();
  await expect(page.getByText(c.saved,{exact:true})).toBeVisible();await page.getByRole('button',{name:ux.meetingOptions,exact:true}).click();await page.getByRole('button',{name:c.select,exact:true}).click();await expect(page.getByText(c.selected,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:c.share,exact:true}).click();await expect(page.getByLabel('Campus Meeting setup QR')).toBeVisible();
  await expect(page.getByText(/^CLM1:/)).toBeVisible();
  const artifacts=path.resolve(test.info().config.rootDir,'../../../.artifacts/phase9');await mkdir(artifacts,{recursive:true});
  await page.getByLabel('Campus Meeting setup QR').screenshot({path:path.join(artifacts,'meeting-setup-qr.png')});
  await writeFile(path.join(artifacts,'meeting-setup-code.txt'),await page.getByText(/^CLM1:/).innerText(),'utf8');
  await page.screenshot({path:path.join(artifacts,'meeting-setup-screen.png')});
  await page.getByRole('button',{name:c.cancelForm,exact:true}).click();
  for(const action of ['edit','close','reopen','cancel'] as const){await page.getByRole('button',{name:c[action],exact:true}).click();
    if(action==='edit')await page.getByLabel(c.name,{exact:true}).fill(editedTitle);
    await page.getByLabel(c.reason,{exact:true}).fill('Synthetic browser lifecycle check');await page.getByRole('button',{name:c.confirm,exact:true}).click();
    await expect(page.getByText(c.saved,{exact:true})).toBeVisible();}
  const record=page.getByRole('heading',{name:editedTitle,exact:true}).locator('../../..');
  await expect(record.getByText(c.cancelled,{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:c.reopen,exact:true})).toHaveCount(0);expect(errors).toEqual([]);
});
test('Serving One can browse assigned-campus meetings without management controls or fake browser offline storage',async({page})=>{
  await signIn(page,'demo-serving-one');await expect(page.getByRole('button',{name:design.createMeeting,exact:true})).toBeEnabled();
  await page.getByRole('button',{name:design.meetingTools,exact:true}).click();await page.getByRole('button',{name:ux.filters,exact:true}).click();await page.getByLabel(c.from,{exact:true}).fill(date);await page.getByLabel(c.to,{exact:true}).fill(date);await page.getByRole('button',{name:c.load,exact:true}).click();await page.getByRole('tab',{name:design.past,exact:true}).click();await expect(page.getByRole('heading',{name:editedTitle,exact:true})).toBeVisible();
  for(const label of [c.edit,c.close,c.reopen,c.cancel,c.createOffline,c.importAction])await expect(page.getByRole('button',{name:label,exact:true})).toHaveCount(0);
});
