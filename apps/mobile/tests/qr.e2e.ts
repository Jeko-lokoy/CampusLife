import { expect, test, type Page } from '@playwright/test';
import { authCopy, studentCopy as s, qrPrintCopy as q, formatQrPayload,mobileWorkflowCopy as ux } from '@campuslife/shared';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

async function login(page: Page, account: string) {
  await page.goto('/account'); await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
  await page.getByLabel(authCopy.email, { exact: true }).fill(`${account}@example.invalid`);
  await page.getByLabel(authCopy.password, { exact: true }).fill('LocalDemoOnly-2026!');
  await page.getByRole('button', { name: authCopy.signIn, exact: true }).click();
  await expect(page.getByRole('heading', { name: authCopy.online, exact: true })).toBeVisible();
  if (account==='demo-administrator') await page.getByRole('button',{name:/Katipunan National High School$/u}).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('tab', { name: 'Students', exact: true }).click();
}
async function register(page: Page, name: string) {
  await page.getByRole('button', { name: s.add, exact: true }).click();
  await page.getByLabel(s.name, { exact: true }).fill(name); await page.getByLabel(s.grade, { exact: true }).fill('Grade 11');
  await page.getByRole('button', { name: 'Gospel Friend', exact: true }).first().click();
  await page.getByRole('button', {name:'Brother',exact:true}).click();
  await page.getByRole('button', { name: s.save, exact: true }).click();
  await expect(page.getByText(s.saved, { exact: true })).toBeVisible();
}
async function search(page: Page, prefix: string) {
  await page.getByLabel(s.search, { exact: true }).fill(prefix); await page.getByRole('button', { name: s.searchAction, exact: true }).click();
}
async function preview(page: Page) {
  const response = page.waitForResponse(r => r.url().includes('/getQrBatchCall') && r.request().method() === 'POST' && r.status() === 200);
  await page.getByRole('button', { name: q.prepare, exact: true }).click();
  const body = await (await response).json() as { result: { records: { qrToken: string }[] } };
  await expect(page).toHaveURL(/\/qr$/u);
  const frame = page.frameLocator('iframe[title="Sticker preview"]');
  await expect(frame.locator('#status')).toHaveText(q.ready);
  return { frame, payload: formatQrPayload(body.result.records[0].qrToken) };
}
test('real student QR reprint keeps its token; authorized replacement changes it; bulk printing honors selection', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (/Unexpected text node|Text strings must/u.test(message.text())) errors.push(message.text()); });
  await login(page, 'demo-administrator');
  const prefix = `Synthetic QR ${randomUUID().slice(0,8)}`;
  await register(page, `${prefix} Alpha`); await register(page, `${prefix} Beta`);
  await search(page, prefix); await expect(page.getByRole('button', { name: q.choose, exact: true })).toHaveCount(2);
  await page.getByRole('button', { name: q.choose, exact: true }).first().click();
  const first = await preview(page);
  await expect(first.frame.locator('.sticker')).toHaveCount(1);
  await expect(first.frame.locator('.sticker')).not.toContainText('Grade 11');
  const artifacts = path.resolve(test.info().config.rootDir, '../../../.artifacts/phase8'); await mkdir(artifacts, { recursive: true });
  const download = page.waitForEvent('download'); await first.frame.getByRole('button', { name: q.png, exact: true }).click();
  await (await download).saveAs(path.join(artifacts, 'workflow-before.png'));
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  const reprint = await preview(page); expect(reprint.payload).toBe(first.payload);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button',{name:ux.manageStudent,exact:true}).first().click();
  await page.getByRole('button', { name: q.replace, exact: true }).first().click();
  await page.getByLabel(q.reason, { exact: true }).fill('Synthetic browser compromised-code test');
  await page.getByRole('button', { name: q.replaceConfirm, exact: true }).click();
  await expect(page.getByText(q.replaced, { exact: true })).toBeVisible();
  await search(page, prefix); await page.getByRole('button', { name: q.choose, exact: true }).first().click();
  const replacement = await preview(page); expect(replacement.payload).not.toBe(first.payload);
  const replacementDownload = page.waitForEvent('download'); await replacement.frame.getByRole('button', { name: q.png, exact: true }).click();
  await (await replacementDownload).saveAs(path.join(artifacts, 'workflow-after.png'));
  await writeFile(path.join(artifacts, 'workflow.json'), JSON.stringify({ before: first.payload, after: replacement.payload }));
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: q.choose, exact: true }).nth(1).click();
  const bulk = await preview(page); await expect(bulk.frame.locator('.sticker')).toHaveCount(2);
  await expect(bulk.frame.getByRole('button', { name: q.png, exact: true })).toBeHidden();
  await page.screenshot({ path: path.join(artifacts, 'qr-workflow.png') });
  expect(errors).toEqual([]);
});
test('a Serving One can prepare QR stickers but has no token-replacement control', async ({ page }) => {
  await login(page, 'demo-serving-one'); const name = `Synthetic Serving QR ${randomUUID().slice(0,8)}`;
  await register(page, name); await search(page, name);
  await expect(page.getByRole('button', { name: q.replace, exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: q.choose, exact: true }).click();
  const result = await preview(page); await expect(result.frame.locator('.sticker')).toHaveCount(1);
});
