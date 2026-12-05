import assert from 'node:assert/strict';
import { test } from 'node:test';
import { studentCommandSchema, studentQuerySchema } from '@campuslife/shared';

const base = { operationId: '50000000-0000-4000-8000-000000000080', campusId: '10000000-0000-4000-8000-000000000001',
  studentId: '20000000-0000-4000-8000-000000000080', expectedVersion: 1 };
test('student commands reject classification/campus injection and missing change reasons', () => {
  assert.equal(studentCommandSchema.safeParse({ ...base, action: 'edit', acknowledgeDuplicate: false,
    details: { fullName: 'Synthetic Name', gradeLevel: 'Year 1', classification: 'student_saint' } }).success, false);
  assert.equal(studentCommandSchema.safeParse({ ...base, action: 'classify', classification: 'student_saint', reason: '' }).success, false);
  assert.equal(studentCommandSchema.safeParse({ ...base, action: 'archive', reason: 'Synthetic test', effectiveAt: '2020-01-01T00:00:00.000Z' }).success, false);
});
test('list query bounds pages and uses validated stable cursors', () => {
  assert.equal(studentQuerySchema.safeParse({ campusId: base.campusId, limit: 51 }).success, false);
  assert.equal(studentQuerySchema.safeParse({ campusId: base.campusId, cursor: { name: 'same name', id: '../wrong' } }).success, false);
  assert.equal(studentQuerySchema.parse({ campusId: base.campusId }).limit, 25);
});
