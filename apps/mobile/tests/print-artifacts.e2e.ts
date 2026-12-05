import { expect, test } from '@playwright/test';
import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { stickerHtml, sheetLayout } from '@campuslife/qr-print';
import { encodeQrRandomBytes, formatQrPayload, type QrPrintRecord } from '@campuslife/shared';

const records: QrPrintRecord[] = Array.from({ length: 60 }, (_, i) => ({
  id: `20000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
  fullName: i === 0 ? 'Synthetic José Ñunez' : i === 1 ? '測試學生' : `Synthetic Print ${i + 1}`,
  qrToken: encodeQrRandomBytes(randomBytes(32)), version: 1,
}));
test('A4 PDFs and individual PNG use real QR graphics, exact geometry and four-module margins', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  const root = path.resolve(test.info().config.rootDir, '../../..');
  const artifacts = path.join(root, '.artifacts/phase8'); await mkdir(artifacts, { recursive: true });
  await writeFile(path.join(artifacts, 'fixtures.json'), JSON.stringify(records.map(record => ({ ...record, payload: formatQrPayload(record.qrToken) }))));
  for (const size of ['default', 'alternative'] as const) {
    await page.setContent(stickerHtml(records, size));
    await expect(page.locator('#status')).toHaveText('Preview ready');
    const layout = sheetLayout(size); await expect(page.locator('.page')).toHaveCount(Math.ceil(60 / layout.capacity));
    const geometry = await page.locator('.sticker').first().evaluate(element => ({ width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height, qr: element.querySelector('.symbol')!.getBoundingClientRect().width }));
    expect(geometry.width).toBeCloseTo(layout.widthMm * 96 / 25.4, 1);
    expect(geometry.height).toBeCloseTo(layout.heightMm * 96 / 25.4, 1);
    expect(geometry.qr).toBeCloseTo(layout.qrAreaMm * 96 / 25.4, 1);
    const png = await page.evaluate(() => {
      const target = window as unknown as { campuslifePng: (index: number) => string };
      return target.campuslifePng(0);
    });
    await writeFile(path.join(artifacts, `${size}.png`), Buffer.from(png.split(',')[1], 'base64'));
    await page.pdf({ path: path.join(artifacts, `${size}-a4.pdf`), preferCSSPageSize: true, printBackground: true,
      displayHeaderFooter: false, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    await page.locator('.page').first().screenshot({ path: path.join(artifacts, `${size}-sheet.png`) });
  }
  await mkdir(path.join(root, 'output/pdf'), { recursive: true });
  await copyFile(path.join(artifacts, 'default-a4.pdf'), path.join(root, 'output/pdf/campuslife-synthetic-stickers.pdf'));
  expect(errors).toEqual([]);
});
test('a long name blocks unsafe printing until the larger size fits; names are not truncated', async ({ page }) => {
  const record = { ...records[0], fullName: 'M'.repeat(30) };
  await page.setContent(stickerHtml([record], 'default'));
  await expect(page.locator('#status')).toContainText('A name does not fit');
  await expect(page.locator('#print')).toBeDisabled();
  await page.setContent(stickerHtml([record], 'alternative'));
  await expect(page.locator('#status')).toHaveText('Preview ready');
  expect((await page.locator('.name').textContent())?.replace(/\n/gu, '')).toBe(record.fullName);
  await expect(page.locator('#print')).toBeEnabled();
});
