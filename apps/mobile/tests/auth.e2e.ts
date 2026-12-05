import { expect, test } from '@playwright/test';
import { authCopy as c } from '@campuslife/shared';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

for (const surface of ['mobile', 'web'] as const) {
  test(`${surface}: real emulator sign-in, campus scope, refresh, logout and failure UI`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(surface === 'mobile' ? '/account' : 'http://127.0.0.1:8088/');
    const signIn = page.getByRole('button', { name: c.signIn, exact: true });
    const status = (text: string) => surface === 'mobile'
      ? page.getByRole('heading', { name: text, exact: true })
      : page.getByRole('status').filter({ hasText: text });
    await expect(signIn).toBeVisible();
    await page.getByLabel(c.email, { exact: true }).fill('demo-serving-one@example.invalid');
    await page.getByLabel(c.password, { exact: true }).fill('incorrect-password');
    await signIn.click();
    await expect(page.getByText(c.failure, { exact: true })).toBeVisible();
    await expect(page.getByLabel(c.password, { exact: true })).toHaveValue('');
    await page.getByLabel(c.password, { exact: true }).fill('LocalDemoOnly-2026!');
    await signIn.click();
    await expect(status(c.online)).toBeVisible();
    await expect(page.getByText(c.role.volunteer, { exact: true })).toBeVisible();
    if (surface === 'mobile') {
      await expect(page.getByRole('button', { name: /Katipunan National High School/u })).toBeVisible();
      await expect(page.getByRole('button', { name: /Sinonoc/u })).toHaveCount(0);
    } else {
      await expect(page.getByRole('combobox')).toHaveValue('10000000-0000-4000-8000-000000000001');
      await expect(page.getByRole('option')).toHaveCount(1);
    }
    const artifacts = path.resolve(test.info().config.rootDir, '../../../.artifacts/phase6');
    await mkdir(artifacts, { recursive: true });
    await page.screenshot({ path: path.join(artifacts, `${surface}-account.png`) });
    await page.getByRole('button', { name: c.refresh, exact: true }).click();
    await expect(status(c.online)).toBeVisible();
    await page.getByRole('button', { name: c.signOut, exact: true }).click();
    await expect(status(c.signedOut)).toBeVisible();
    await expect(page.getByLabel(c.password, { exact: true })).toHaveValue('');
    expect(errors).toEqual([]);
  });
}
