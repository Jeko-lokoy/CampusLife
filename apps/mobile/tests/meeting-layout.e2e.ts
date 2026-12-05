import {test,expect} from '@playwright/test';
import {authCopy,meetingCopy,mobileDesignCopy as c,toManilaMeetingDate} from '@campuslife/shared';
import {randomUUID} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
for(const mode of ['light','dark'] as const)test(`Meetings wireframe: ${mode} segments, cards and compact tools`,async({page})=>{
  await page.setViewportSize({width:mode==='dark'?320:390,height:844});await page.emulateMedia({colorScheme:mode});
  const today=toManilaMeetingDate(new Date().toISOString());const shift=(days:number)=>toManilaMeetingDate(new Date(Date.parse(`${today}T12:00:00+08:00`)+days*86400000).toISOString());
  // Read-only UI fixtures. Real lifecycle/authorization is covered separately.
  const rows=[{title:'Synthetic Active Meeting',meetingDate:today,status:'open'},{title:'Synthetic Upcoming Meeting',meetingDate:shift(7),status:'open'},{title:'Synthetic Past Meeting',meetingDate:shift(-7),status:'closed'}].map(row=>({...row,id:randomUUID(),campusId:'10000000-0000-4000-8000-000000000001',createdBy:randomUUID(),version:1,createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'}));
  await page.route('**/listMeetingsCall',route=>route.fulfill({json:{result:{meetings:rows,next:null}}}));
  await page.goto('/account');await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
  await page.getByLabel(authCopy.email,{exact:true}).fill('demo-campus-serving-one@example.invalid');await page.getByLabel(authCopy.password,{exact:true}).fill('LocalDemoOnly-2026!');
  await page.getByRole('button',{name:authCopy.signIn,exact:true}).click();await expect(page.getByRole('heading',{name:authCopy.online,exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('tab',{name:'Meetings',exact:true}).click();
  await expect(page.getByRole('heading',{name:c.meetingsTitle,exact:true})).toBeVisible();await expect(page.getByRole('button',{name:c.createMeeting,exact:true})).toBeEnabled();
  const tabs=page.getByRole('tablist').filter({has:page.getByRole('tab',{name:c.upcoming,exact:true})});await expect(tabs.getByRole('tab')).toHaveCount(3);
  await expect(page.getByRole('tab',{name:c.upcoming,exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('heading',{name:'Synthetic Upcoming Meeting',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:meetingCopy.load,exact:true})).toHaveCount(0);
  await mkdir('../../.artifacts/meeting-wireframe',{recursive:true});
  for(const segment of [c.upcoming,c.active,c.past]){await page.getByRole('tab',{name:segment,exact:true}).click();await page.screenshot({path:`../../.artifacts/meeting-wireframe/${segment.toLowerCase()}-${mode}.png`});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
  await expect(page.getByRole('heading',{name:'Synthetic Past Meeting',exact:true})).toBeVisible();
  await page.getByRole('button',{name:c.meetingTools,exact:true}).click();await expect(page.getByRole('button',{name:meetingCopy.load,exact:true})).toBeVisible();
  await page.getByRole('button',{name:c.allMeetings,exact:true}).click();for(const row of rows)await expect(page.getByRole('heading',{name:row.title,exact:true})).toBeVisible();
});
