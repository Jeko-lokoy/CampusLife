import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import { mobileDesignCopy as design, mobileCopy as copy, terminology as t } from '@campuslife/shared';

const test = base.extend<{ browserErrors: string[] }>({
  browserErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use(errors);
    expect(errors, 'Uncaught browser errors').toEqual([]);
  }, { auto: true }],
});
async function capture(page: Page, filename: string) {
  const artifacts = path.resolve(test.info().config.rootDir, '../../../.artifacts/phase5');
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({ path: path.join(artifacts, filename) });
}

async function openPage(page: Page, href: string) {
  await page.goto(href);
  // Wait for the mounted client/navigation, not merely the preview HTML response.
  await expect(page.getByTestId('mobile-ui-ready')).toBeVisible({ timeout: 30_000 });
}

test('all five tabs navigate and future data actions remain unavailable', async ({ page }) => {
  await openPage(page, '/');
  await expect(page.getByRole('tab')).toHaveCount(5);
  await expect(page.getByText(copy.home.noMeeting, { exact: true })).toBeVisible();
  await capture(page, 'home-light.png');
  await page.getByRole('tab', { name: 'Students', exact: true }).click();
  await expect(page).toHaveURL(/\/students$/u);
  await expect(page.getByRole('heading', { name: t.students, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: t.registerStudent, exact: true })).toBeDisabled();
  await page.getByRole('tab', { name: 'Scan', exact: true }).click();
  await expect(page).toHaveURL(/\/scan$/u);
  await expect(page.getByRole('button', { name: copy.scan.action, exact: true })).toBeDisabled();
  await page.getByRole('tab', { name: 'Meetings', exact: true }).click();
  await expect(page).toHaveURL(/\/meetings$/u);
  await expect(page.getByRole('button', { name: design.createMeeting, exact: true })).toBeDisabled();
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  await expect(page).toHaveURL(/\/more$/u);
  await expect(page.getByRole('button', { name: t.volunteers, exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: copy.common.about, exact: true }).click();
  await expect(page.getByText(copy.about.affiliation, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: copy.common.back, exact: true }).click();
  await expect(page).toHaveURL(/\/more$/u);
});

test('appearance choice updates the UI and survives navigation for the session', async ({ page }) => {
  await openPage(page, '/');
  await page.getByRole('button', { name: copy.common.openAppearance, exact: true }).click();
  await page.getByRole('radio', { name: 'Dark', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Dark', exact: true })).toBeChecked();
  await expect(page.getByRole('heading', { name: copy.appearance.title, exact: true })).toHaveCSS('color', 'rgb(248, 250, 252)');
  await page.getByRole('button', { name: copy.common.back, exact: true }).click();
  await expect(page.getByText(t.appName, { exact: true })).toHaveCSS('color', 'rgb(248, 250, 252)');
  await capture(page, 'home-dark.png');
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: copy.common.appearance, exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Dark', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: 'Light', exact: true }).click();
  await expect(page.getByRole('heading', { name: copy.appearance.title, exact: true })).toHaveCSS('color', 'rgb(15, 23, 42)');
  await capture(page, 'appearance-light.png');
});

test('System responds to device color preference and restart restores System', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openPage(page, '/settings');
  await expect(page.getByRole('radio', { name: 'System', exact: true })).toBeChecked();
  await expect(page.getByRole('heading', { name: copy.appearance.title, exact: true })).toHaveCSS('color', 'rgb(248, 250, 252)');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.getByRole('heading', { name: copy.appearance.title, exact: true })).toHaveCSS('color', 'rgb(15, 23, 42)');
  await page.getByRole('radio', { name: 'Dark', exact: true }).click();
  await page.reload();
  await expect(page.getByTestId('mobile-ui-ready')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'System', exact: true })).toBeChecked();
});

test('narrow layout stays within viewport and keyboard can open appearance', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await openPage(page, '/more');
  await expect(page.getByRole('button', { name: copy.common.appearance, exact: true })).toBeVisible();
  const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, content: document.documentElement.scrollWidth }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  await capture(page, 'more-narrow.png');
  await page.getByRole('button', { name: copy.common.appearance, exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: copy.appearance.title, exact: true })).toBeVisible();
});

test('unknown routes offer a working return to Home', async ({ page }) => {
  await openPage(page, '/not-a-campuslife-page');
  await expect(page.getByRole('heading', { name: copy.common.notFoundTitle, exact: true })).toBeVisible();
  await page.getByRole('button', { name: copy.common.goHome, exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Home', exact: true })).toHaveAttribute('aria-selected', 'true');
});
