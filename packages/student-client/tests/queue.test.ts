import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { RegistrationQueue, serializedStudentDatabase, type SqlExecutor, type SqlValue } from '../src/registration-queue';
import { studentCommandSchema, type RegistrationCommand } from '@campuslife/shared';

const campusId = '10000000-0000-4000-8000-000000000001';
const command: RegistrationCommand = { action: 'register', operationId: '50000000-0000-4000-8000-000000000080', campusId,
  originDeviceId: '40000000-0000-4000-8000-000000000001', observedAt: '2026-12-03T00:00:00.000Z', acknowledgeDuplicate: false,
  student: { id: '20000000-0000-4000-8000-000000000080', campusId, fullName: 'Synthetic Queue Student', gradeLevel: 'Grade 10', classification: 'gospel_friend', brotherSister: 'sister' } };
function open(filename: string, failOutbox = false) {
  const sqlite = new DatabaseSync(filename); sqlite.exec('PRAGMA foreign_keys=ON;');
  const executor: SqlExecutor = {
    run: async (sql, ...params: SqlValue[]) => { if (failOutbox && sql.startsWith('INSERT INTO registration_outbox')) throw Error('Interrupted write'); sqlite.prepare(sql).run(...params); },
    all: async <T>(sql: string, ...params: SqlValue[]) => sqlite.prepare(sql).all(...params) as T[],
  };
  const db = serializedStudentDatabase(executor, async sql => { sqlite.exec(sql); });
  return { sqlite, queue: new RegistrationQueue(db) };
}
function cleanup(directory: string) {
  const target = path.resolve(directory);
  if (path.dirname(target) !== path.resolve(tmpdir()) || !path.basename(target).startsWith('campuslife-student-test-')) throw Error('Unsafe test cleanup target.');
  rmSync(target, { recursive: true });
}
test('SQLite registration and outbox commit together, survive reopen and isolate accounts/campuses', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'campuslife-student-test-'));
  const filename = path.join(directory, 'synthetic.db');
  let opened = open(filename);
  try {
    await opened.queue.initialize();
    assert.throws(() => opened.sqlite.prepare("INSERT INTO registration_outbox(owner_uid,campus_id,student_id,operation_id,status) VALUES(?,?,?,?,'pending')")
      .run('demo-owner', campusId, 'missing-student', 'orphan-operation'), /FOREIGN KEY/u);
    await Promise.all([opened.queue.save('demo-owner', command), opened.queue.save('demo-owner', command)]);
    assert.equal((await opened.queue.list('demo-owner', campusId)).length, 1);
    assert.deepEqual(await opened.queue.list('different-owner', campusId), []);
    assert.deepEqual(await opened.queue.list('demo-owner', '10000000-0000-4000-8000-000000000002'), []);
    opened.sqlite.close(); opened = open(filename); await opened.queue.initialize();
    assert.deepEqual((await opened.queue.list('demo-owner', campusId))[0].command, studentCommandSchema.parse(command));
    assert.equal((await opened.queue.duplicateNames('demo-owner', campusId, '  SYNTHETIC   Queue Student ')).length, 1);
    await opened.queue.flagDuplicate('demo-owner', command);
    const acknowledged = await opened.queue.acknowledge('demo-owner', command);
    assert.equal(acknowledged.operationId, command.operationId); assert.equal(acknowledged.acknowledgeDuplicate, true);
    await opened.queue.complete('demo-owner', acknowledged, { ...command.student, active: true, version: 1, createdAt: command.observedAt, updatedAt: command.observedAt });
    assert.deepEqual(await opened.queue.list('demo-owner', campusId), []);
    assert.equal((opened.sqlite.prepare('SELECT COUNT(*) AS count FROM registration_drafts').get()!).count, 1);
  } finally {
    opened.sqlite.close();
    cleanup(directory);
  }
});
test('a pre-upgrade draft keeps its IDs and QR token when its classification is supplied', async () => {
  const { queue, sqlite } = open(':memory:');
  try {
    await queue.initialize();
    const owner = 'demo-owner';
    const { brotherSister, ...student } = command.student;
    const legacy = { ...command, student, qrToken: 'A'.repeat(43) };
    const payload = JSON.stringify(studentCommandSchema.parse(legacy));
    await assert.rejects(queue.save(owner, legacy), /requires Brother or Sister/u);
    sqlite.prepare('INSERT INTO registration_drafts VALUES(?,?,?,?,?)')
      .run(owner, campusId, student.id, 'synthetic queue student', payload);
    sqlite.prepare('INSERT INTO registration_outbox VALUES(?,?,?,?,?,?)')
      .run(owner, campusId, student.id, command.operationId, 'pending', null);
    assert.equal((await queue.list(owner, campusId))[0].command.student.brotherSister, undefined);
    await assert.rejects(queue.classifyLegacyDraft('another-owner', legacy, brotherSister!));
    const upgraded = await queue.classifyLegacyDraft(owner, legacy, brotherSister!);
    assert.deepEqual(upgraded, { ...legacy, student: { ...student, brotherSister } });
    await assert.rejects(queue.classifyLegacyDraft(owner, legacy, 'brother'));
    assert.deepEqual((await queue.list(owner, campusId))[0].command, upgraded);
  } finally { sqlite.close(); }
});

test('interrupted outbox insert rolls back the draft; retry uses original IDs', async () => {
  const { queue, sqlite } = open(':memory:', true);
  try {
    await queue.initialize(); await assert.rejects(queue.save('demo-owner', command));
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM registration_drafts').get()!.count, 0);
    assert.deepEqual(await queue.list('demo-owner', campusId), []);
  } finally { sqlite.close(); }
});
test('pending registrations cannot be acknowledged without server duplicate review; mismatched receipts cannot complete', async () => {
  const { queue, sqlite } = open(':memory:');
  try {
    await queue.initialize(); await queue.save('demo-owner', command);
    await assert.rejects(queue.acknowledge('demo-owner', command));
    await assert.rejects(queue.complete('demo-owner', command, { ...command.student,
      id: '20000000-0000-4000-8000-000000000081', active: true, version: 1, createdAt: command.observedAt, updatedAt: command.observedAt }));
    assert.equal((await queue.list('demo-owner', campusId)).length, 1);
  } finally { sqlite.close(); }
});
test('an unknown future local schema fails without creating or overwriting student tables', async () => {
  const { queue, sqlite } = open(':memory:');
  try {
    sqlite.exec('CREATE TABLE student_schema(version INTEGER PRIMARY KEY); INSERT INTO student_schema VALUES(3);');
    await assert.rejects(queue.initialize(), /Unsupported student schema/u);
    assert.equal(sqlite.prepare("SELECT name FROM sqlite_master WHERE name='registration_drafts'").get(), undefined);
    assert.equal(sqlite.prepare('SELECT version FROM student_schema').get()!.version, 3);
  } finally { sqlite.close(); }
});
test('v1 migration preserves legacy draft bytes and retries while QR cache is owner-scoped and versioned', async () => {
  const { queue, sqlite } = open(':memory:');
  try {
    await queue.initialize(); await queue.save('demo-owner', command);
    const original = sqlite.prepare('SELECT payload FROM registration_drafts').get()!.payload;
    sqlite.exec('DROP TABLE qr_print_cache; UPDATE student_schema SET version=1;');
    await queue.initialize();
    assert.equal(sqlite.prepare('SELECT version FROM student_schema').get()!.version, 2);
    assert.equal(sqlite.prepare('SELECT payload FROM registration_drafts').get()!.payload, original);
    assert.equal((await queue.list('demo-owner', campusId))[0].command.qrToken, undefined);
    const record = { id: command.student.id, fullName: command.student.fullName, qrToken: 'A'.repeat(43), version: 2 };
    await queue.cacheQr('demo-owner', campusId, [record]);
    await queue.cacheQr('demo-owner', campusId, [{ ...record, version: 1, fullName: 'Stale name' }]);
    assert.equal((await queue.cachedQr('demo-owner', campusId))[0].fullName, record.fullName);
    assert.deepEqual(await queue.cachedQr('different-owner', campusId), []);
    assert.deepEqual(await queue.cachedQr('demo-owner', '10000000-0000-4000-8000-000000000002'), []);
    await queue.invalidateQr('demo-owner', campusId, record.id); assert.deepEqual(await queue.cachedQr('demo-owner', campusId), []);
  } finally { sqlite.close(); }
});
test('new offline registration persists the same token through retry, reopen and duplicate acknowledgment', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'campuslife-student-test-')); const filename = path.join(directory, 'synthetic.db');
  let opened = open(filename);
  try {
    const next = { ...command, qrToken: 'A'.repeat(43) };
    await opened.queue.initialize(); await opened.queue.save('demo-owner', next);
    opened.sqlite.close(); opened = open(filename); await opened.queue.initialize();
    const draft = (await opened.queue.list('demo-owner', campusId))[0];
    assert.equal(draft.command.qrToken, next.qrToken);
    await opened.queue.flagDuplicate('demo-owner', draft.command);
    const acknowledged = await opened.queue.acknowledge('demo-owner', draft.command);
    assert.equal(acknowledged.qrToken, next.qrToken);
    await opened.queue.complete('demo-owner', acknowledged, { ...command.student, active: true, version: 1, createdAt: command.observedAt, updatedAt: command.observedAt });
    assert.equal((await opened.queue.cachedQr('demo-owner', campusId))[0].qrToken, next.qrToken);
  } finally { opened.sqlite.close(); cleanup(directory); }
});
test('QR cache pagination retains access beyond the first bounded page', async () => {
  const { queue, sqlite } = open(':memory:');
  try {
    await queue.initialize();
    const records = Array.from({ length: 101 }, (_, index) => ({ id: `20000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,
      fullName: `Synthetic Cached ${index+1}`, qrToken: 'A'.repeat(43), version: 1 }));
    await queue.cacheQr('demo-owner', campusId, records.slice(0,100)); await queue.cacheQr('demo-owner', campusId, records.slice(100));
    const first = await queue.cachedQr('demo-owner', campusId); const second = await queue.cachedQr('demo-owner', campusId, first.at(-1)!.id);
    assert.equal(first.length, 100); assert.equal(second.length, 1); assert.equal(second[0].id, records[100].id);
  } finally { sqlite.close(); }
});
