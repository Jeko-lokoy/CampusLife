import { expect, test, type Page } from '@playwright/test';
import { authCopy, studentCopy as c,mobileWorkflowCopy as ux } from '@campuslife/shared';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

async function signIn(page: Page, account: string) {
  await page.goto('/account');
  await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
  await page.getByLabel(authCopy.email, { exact: true }).fill(`${account}@example.invalid`);
  await page.getByLabel(authCopy.password, { exact: true }).fill('LocalDemoOnly-2026!');
  await page.getByRole('button', { name: authCopy.signIn, exact: true }).click();
  await expect(page.getByRole('heading', { name: authCopy.online, exact: true })).toBeVisible();
  if (account==='demo-administrator') await page.getByRole('button',{name:/Katipunan National High School$/u}).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('tab', { name: 'Students', exact: true }).click();
}
async function search(page: Page, name: string) {
  await page.getByLabel(c.search, { exact: true }).fill(name);
  await page.getByRole('button', { name: c.searchAction, exact: true }).click();
}
test('Administrator creates, edits, changes classification with a reason, views history and archives', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (/Unexpected text node|Text strings must/u.test(message.text())) errors.push(message.text()); });
  await signIn(page, 'demo-administrator');
  const name = `Synthetic Browser ${randomUUID().slice(0, 8)}`;
  await page.getByRole('button', { name: c.add, exact: true }).click();
  await page.getByLabel(c.name, { exact: true }).fill(name);
  await page.getByLabel(c.grade, { exact: true }).fill('Grade 11');
  await page.getByLabel(c.contact, { exact: true }).fill('+63 900 000 0000');
  await page.getByRole('button', { name: 'Gospel Friend', exact: true }).first().click();
  await page.getByRole('button', { name: c.save, exact: true }).click();
  await expect(page.getByText(c.chooseBrotherSister,{exact:true})).toBeVisible();
  await page.getByRole('button', {name:'Sister',exact:true}).click();
  await page.getByRole('button', { name: c.save, exact: true }).click();
  await expect(page.getByText(c.saved, { exact: true })).toBeVisible();
  await search(page, name);
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await page.getByRole('button',{name:ux.manageStudent,exact:true}).click();
  await page.getByRole('button', { name: c.edit, exact: true }).click();
  await page.getByLabel(c.grade, { exact: true }).fill('Grade 12');
  await page.getByLabel(c.contact, { exact: true }).fill('');
  await page.getByRole('button', {name:'Brother',exact:true}).click();
  await page.getByRole('button', { name: c.saveDetails, exact: true }).click();
  await expect(page.getByText(c.saved, { exact: true })).toBeVisible();
  await search(page, name);
  await expect(page.getByText('Grade 12', { exact: true })).toBeVisible();
  await expect(page.getByText('Brother', { exact: true })).toBeVisible();
  await expect(page.getByText('Gospel Friend', { exact: true }).last()).toBeVisible();
  await page.getByRole('button',{name:ux.filters,exact:true}).click();
  await page.getByRole('button',{name:'Sister',exact:true}).click();
  await search(page, name);
  await expect(page.getByText(c.empty,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Brother',exact:true}).click();
  await search(page, name);
  await expect(page.getByRole('heading',{name,exact:true})).toBeVisible();
  await page.getByRole('button',{name:ux.hideFilters,exact:true}).click();
  await page.getByRole('button', { name: c.classify, exact: true }).click();
  await page.getByRole('button', { name: 'Student Saint', exact: true }).first().click();
  await page.getByLabel(c.reason, { exact: true }).fill('Synthetic browser classification review');
  await page.getByRole('button', { name: c.confirmClassify, exact: true }).click();
  await expect(page.getByText(c.saved, { exact: true })).toBeVisible();
  await search(page, name);
  await page.getByRole('button', { name: c.history, exact: true }).click();
  await expect(page.getByText('Synthetic browser classification review', { exact: true })).toBeVisible();
  await page.getByRole('heading', { name: c.history, exact: true }).scrollIntoViewIfNeeded();
  const artifacts = path.resolve(test.info().config.rootDir, '../../../.artifacts/phase7'); await mkdir(artifacts, { recursive: true });
  await page.screenshot({ path: path.join(artifacts, 'classification-history.png') });
  await page.getByRole('button', { name: c.archive, exact: true }).click();
  await page.getByLabel(c.reason, { exact: true }).fill('Synthetic browser archive review');
  await page.getByRole('button', { name: c.confirmArchive, exact: true }).click();
  await expect(page.getByText(c.saved, { exact: true })).toBeVisible();
  await page.getByRole('button',{name:ux.filters,exact:true}).click();
  await page.getByRole('button', { name: c.archived, exact: true }).click();
  await search(page, name);
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: c.edit, exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Serving One sees duplicate warning, creates a separate record and can edit details while classification changes are restricted', async ({ page }) => {
  await signIn(page, 'demo-serving-one');
  const name = `Synthetic Duplicate ${randomUUID().slice(0, 8)}`;
  for (let count = 0; count < 2; count++) {
    await page.getByRole('button', { name: c.add, exact: true }).click();
    await page.getByLabel(c.name, { exact: true }).fill(name);
    await page.getByLabel(c.grade, { exact: true }).fill('Grade 10');
    await page.getByRole('button', { name: 'Gospel Friend', exact: true }).first().click();
    await page.getByRole('button', {name:'Sister',exact:true}).click();
    await page.getByRole('button', { name: c.save, exact: true }).click();
    if (count) {
      await expect(page.getByText(c.duplicate, { exact: true })).toBeVisible();
      await page.getByRole('button', { name: c.separate, exact: true }).click();
    }
    await expect(page.getByText(c.saved, { exact: true })).toBeVisible();
  }
  await search(page, name);
  await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(2);
  await page.getByRole('heading', {name,exact:true}).first().click();
  await expect(page.getByRole('button', { name: c.edit, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: c.classify, exact: true })).toHaveCount(0);
});
