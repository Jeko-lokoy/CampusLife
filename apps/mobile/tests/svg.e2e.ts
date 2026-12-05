import {test,expect} from '@playwright/test';
import {authCopy,mobileCopy} from '@campuslife/shared';
test('decorative gradients have valid web accessibility props and do not intercept navigation',async({page})=>{
  const errors:string[]=[];
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
  const gradient=page.locator('svg').filter({has:page.locator('linearGradient')}).first();
  await expect(gradient).toHaveAttribute('aria-hidden','true');await expect(gradient).not.toHaveAttribute('accessible');
  await page.emulateMedia({colorScheme:'dark'});await page.emulateMedia({colorScheme:'light'});
  await page.getByRole('button',{name:mobileCopy.common.openAppearance,exact:true}).click();
  await expect(page.getByRole('radio',{name:'System',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'Open account',exact:true}).click();
  await expect(page.getByLabel(authCopy.email,{exact:true})).toBeVisible();
  expect(errors).toEqual([]);
});

test('configured development preview enables sign-in and authenticates with demo emulators',async({page})=>{
  await page.goto('/account');await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
  await page.getByLabel(authCopy.email,{exact:true}).fill('demo-serving-one@example.invalid');
  await page.getByLabel(authCopy.password,{exact:true}).fill('LocalDemoOnly-2026!');
  const signIn=page.getByRole('button',{name:authCopy.signIn,exact:true});await expect(signIn).toBeEnabled();
  await signIn.click();await expect(page.getByRole('heading',{name:authCopy.online,exact:true})).toBeVisible();
  await page.getByRole('button',{name:authCopy.signOut,exact:true}).click();
  await expect(page.getByRole('heading',{name:authCopy.signedOut,exact:true})).toBeVisible();
});
