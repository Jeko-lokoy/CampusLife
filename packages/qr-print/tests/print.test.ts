import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import { encodeQrRandomBytes, formatQrPayload, qrBatchInputSchema, type QrPrintRecord } from '@campuslife/shared';
import { qrMatrix, sheetLayout, stickerHtml } from '../src/index';

const record: QrPrintRecord = { id: '20000000-0000-4000-8000-000000000001', fullName: 'Synthetic Print Student',
  qrToken: encodeQrRandomBytes(new Uint8Array(32)), version: 1 };
test('QR token encoding matches independent base64url and never contains personal fields', () => {
  for (let i = 0; i < 20; i++) { const bytes = randomBytes(32); assert.equal(encodeQrRandomBytes(bytes), bytes.toString('base64url')); }
  assert.throws(() => encodeQrRandomBytes(new Uint8Array(31)));
  assert.equal(formatQrPayload(record.qrToken).length, 47);
});
test('real encoder creates a stable symbol on reprint; payload rotation changes the matrix', () => {
  const first = qrMatrix(record.qrToken); assert.deepEqual(first, qrMatrix(record.qrToken));
  assert.equal(first.length, 33); assert.ok(first.every(row => row.length === 33));
  assert.notDeepEqual(first, qrMatrix(encodeQrRandomBytes(new Uint8Array(32).fill(1))));
});
test('A4 capacity uses dimensions and gaps; every last sticker stays inside margins', () => {
  for (const [size, capacity] of [['default', 56], ['alternative', 42]] as const) {
    const l = sheetLayout(size); assert.equal(l.capacity, capacity);
    assert.ok(l.left >= 10 && l.top >= 10);
    assert.ok(l.left + l.columns * l.widthMm + (l.columns - 1) * l.gap <= 200);
    assert.ok(l.top + l.rows * l.heightMm + (l.rows - 1) * l.gap <= 287);
  }
});
test('print markup escapes names, bounds batches and includes no membership/contact fields', () => {
  const html = stickerHtml([{ ...record, fullName: 'Synthetic <img onerror="alert(1)"> Name' }]);
  assert.ok(!html.includes('<img onerror=')); assert.ok(html.includes('&lt;img'));
  assert.ok(!html.includes('gospel_friend') && !html.includes('contactNumber') && !html.includes('gradeLevel'));
  assert.throws(() => stickerHtml([])); assert.throws(() => stickerHtml([record, record]));
  assert.equal(qrBatchInputSchema.safeParse({ campusId: record.id, studentIds: [record.id, record.id] }).success, false);
});
