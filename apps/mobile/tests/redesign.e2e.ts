import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {authCopy,studentCopy,meetingCopy,mobileCopy,mobileDesignCopy as c} from '@campuslife/shared';

for(const width of [320,390,768]) for(const mode of ['light','dark'] as const){
  test(`${width}px ${mode}: dashboard, navigation and content fit`,async({page})=>{
    const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
    await page.setViewportSize({width,height:844});await page.emulateMedia({colorScheme:mode,reducedMotion:'reduce'});
    await page.goto('/');await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
    await expect(page.getByRole('heading',{name:/Good (morning|afternoon|evening)!/u})).toBeVisible();
    await expect(page.getByRole('button',{name:c.newMeeting,exact:true})).toBeDisabled();
    await expect(page.getByRole('tab')).toHaveCount(5);
    await expect(page.getByText(c.registered,{exact:true})).toHaveCount(1);
    await mkdir('../../.artifacts/mobile-redesign',{recursive:true});
    await page.getByRole('tab',{name:'Home',exact:true}).scrollIntoViewIfNeeded();
    // Scroll to the banner before capturing the visible dashboard.
    await page.getByRole('heading',{name:/Good (morning|afternoon|evening)!/u}).scrollIntoViewIfNeeded();
    await page.screenshot({path:`../../.artifacts/mobile-redesign/home-${width}-${mode}.png`,fullPage:true});
    for(const label of ['Students','Scan','Meetings','Settings']){
      await page.getByRole('tab',{name:label,exact:true}).click();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:`../../.artifacts/mobile-redesign/${label.toLowerCase()}-${width}-${mode}.png`});
    }
    await page.getByRole('button',{name:mobileCopy.common.appearance,exact:true}).click();
    await expect(page.getByRole('radio',{name:'System',exact:true})).toBeChecked();
    expect(errors).toEqual([]);
  });
}

test('Home quick actions open real forms and campus selector contains assigned campuses only',async({page})=>{
  await page.goto('/account');await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
  await page.getByLabel(authCopy.email,{exact:true}).fill('demo-serving-one@example.invalid');
  await page.getByLabel(authCopy.password,{exact:true}).fill('LocalDemoOnly-2026!');
  await page.getByRole('button',{name:authCopy.signIn,exact:true}).click();
  await expect(page.getByRole('heading',{name:authCopy.online,exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:c.chooseCampus,exact:true}).click();
  await expect(page.getByRole('button',{name:'Katipunan National High School',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/Sinonoc/u})).toHaveCount(0);
  await page.getByRole('button',{name:'Katipunan National High School',exact:true}).click();
  await page.getByRole('button',{name:c.add,exact:true}).click();
  await expect(page.getByLabel(studentCopy.name,{exact:true})).toBeVisible();
  const brand=page.getByTestId(`app-header-${studentCopy.title}`);const headerY=(await brand.boundingBox())!.y;
  await page.getByRole('button',{name:studentCopy.cancel,exact:true}).scrollIntoViewIfNeeded();
  await expect(brand).toBeVisible();expect((await brand.boundingBox())!.y).toBe(headerY);
  await page.getByRole('button',{name:studentCopy.cancel,exact:true}).click();
  await page.getByLabel(studentCopy.search,{exact:true}).fill('Synthetic');
  const loaded=page.waitForResponse(response=>response.url().endsWith('/listStudentsCall')&&response.status()===200);
  await page.getByRole('button',{name:studentCopy.searchAction,exact:true}).click();await loaded;
  await page.getByLabel(studentCopy.search,{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:'../../.artifacts/mobile-redesign/reference-students.png'});
  await page.getByRole('tab',{name:'Home',exact:true}).click();
  await page.getByRole('button',{name:c.newMeeting,exact:true}).click();
  await expect(page.getByLabel(meetingCopy.name,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:meetingCopy.cancelForm,exact:true}).click();
  await page.getByRole('tab',{name:c.upcoming,exact:true}).click();
  await expect(page.getByText(c.loadedMeetings,{exact:true})).toBeVisible();
});
