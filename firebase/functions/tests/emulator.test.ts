import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { assertFails, assertSucceeds, initializeTestEnvironment,
  type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, collectionGroup, doc, getDoc, getDocs, limit, orderBy, query, setDoc, where } from 'firebase/firestore';
import { z } from 'zod';
import { createCampus, getCampusContext } from '../src/campuses';
import { assertEmulatorEnvironment, demoProjectId } from '../src/environment';
import { demoAccounts, demoCampuses, seedDemo } from '../scripts/seed';
import type { Principal } from '../src/authorization';
import { SessionClient, memoryCredentialStore } from '@campuslife/auth-client';
import { getAuth } from 'firebase-admin/auth';
import { studentCommand, listStudents, classificationHistory } from '../src/students';
import { randomUUID,randomBytes } from 'node:crypto';
import { createHash } from 'node:crypto';
import { getQrBatch, replaceQr } from '../src/qr';
import { meetingCommand, listMeetings, resolveMeeting } from '../src/meetings';
import { scanStudentPage } from '../src/scanner';
import { uploadObservation,reviewObservation,pullChanges,bootstrapPage,listTimeReviews } from '../src/synchronization';
import { processHistoryJob } from '../src/history-jobs';
import { observationEnvelopeSchema,toManilaMeetingDate } from '@campuslife/shared';
import { encodeQrRandomBytes, studentCommandSchema } from '@campuslife/shared';

assertEmulatorEnvironment();
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18080');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19099');
const app = initializeApp({ projectId: demoProjectId }, 'backend-tests');
const db = getFirestore(app);
let rules: RulesTestEnvironment;
const campusId = demoCampuses[0].id;
const otherCampusId = demoCampuses[1].id;
const adminAccount = demoAccounts[0];
const leaderAccount = demoAccounts[1];
const volunteerAccount = demoAccounts[2];
const studentId = '20000000-0000-4000-8000-000000000001';
const meetingId = '30000000-0000-4000-8000-000000000001';
const principal = (account = adminAccount): Principal => ({ uid: account.uid, claims: {
  role: account.role, authorizationVersion: 1, deviceId: account.deviceId,
} });
const client = (account = volunteerAccount, claims: Record<string, unknown> = {}) =>
  rules.authenticatedContext(account.uid, { ...principal(account).claims, ...claims }).firestore();
const command = {
  operationId: '50000000-0000-4000-8000-000000000001',
  campusId: '10000000-0000-4000-8000-000000000010', code: 'DEMO10', name: 'Synthetic Test Campus',
};

before(async () => {
  rules = await initializeTestEnvironment({ projectId: demoProjectId, firestore: {
    host: '127.0.0.1', port: 18080,
    rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8'),
  } });
  await rules.clearFirestore(); // Dedicated demo project only; runner refuses real projects.
  await seedDemo();
  const batch = db.batch();
  for (const id of [campusId, otherCampusId]) {
    batch.set(db.doc(`campuses/${id}/students/${studentId}`), {
      id: studentId, campusId: id, fullName: 'Synthetic Test Student', normalizedName: 'synthetic test student',
      gradeLevel: 'Grade 10', classification: 'gospel_friend', active: true,
      qrToken: 'A'.repeat(43), version: 1, createdAt: '2026-12-03T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z',
    });
    batch.set(db.doc(`campuses/${id}/meetings/${meetingId}`), { id: meetingId, campusId: id, title: 'Synthetic Fixture Meeting', status: 'closed', meetingDate: '2026-12-03', createdBy: adminAccount.uid, version: 1, createdAt: '2026-12-03T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z' });
    batch.set(db.doc(`campuses/${id}/meeting_slots/2026-12-03`),{meetingId});
    batch.set(db.doc(`campuses/${id}/meetings/${meetingId}/attendance/${studentId}`), {
      campusId: id, studentId, meetingId, voidedAt: null, timeIn: '2026-12-03T04:00:00.000Z',
      studentClassificationSnapshot: 'gospel_friend',
    });
    batch.set(db.doc(`campuses/${id}/audit_logs/test-event`), { action: 'synthetic', entityId: studentId });
    batch.set(db.doc(`campuses/${id}/sync_changes/test-change`), { sequence: 1, entityPath: `campuses/${id}` });
    batch.set(db.doc(`campuses/${id}/sync_metadata/current`), { lastSequence: 1, schemaVersion: 1 });
  }
  batch.set(db.doc('qr_tokens/test-secret'), { studentId, campusId });
  await batch.commit();
});

const registration = (name: string, id = randomUUID()) => ({ action: 'register', operationId: randomUUID(), campusId,
  originDeviceId: volunteerAccount.deviceId, observedAt: '2026-12-03T01:00:00.000Z', acknowledgeDuplicate: false,
  student: { id, campusId, fullName: name, gradeLevel: 'Grade 11', contactNumber: '+63 900 000 0000', classification: 'gospel_friend', brotherSister: 'brother' } });

const meetingSetup = (date:string) => ({action:'create' as const,operationId:randomUUID(),campusId,
  originDeviceId:leaderAccount.deviceId,observedAt:'2026-12-03T00:00:00.000Z',
  meeting:{id:randomUUID(),campusId,title:'Synthetic Weekly Campus Meeting',meetingDate:date}});
test('scanner cache pages are bounded, include inactive state, omit contacts and enforce current campus/device authorization',async()=>{
  const first=await scanStudentPage(db,principal(volunteerAccount),{campusId});assert.equal(first.students.length,1);assert.equal(first.next,null);
  assert.equal('contactNumber' in first.students[0],false);assert.equal(first.students[0].qrToken,'A'.repeat(43));
  await assert.rejects(scanStudentPage(db,undefined,{campusId}));await assert.rejects(scanStudentPage(db,principal(leaderAccount),{campusId:otherCampusId}));
  await assert.rejects(scanStudentPage(db,{...principal(volunteerAccount),claims:{...principal(volunteerAccount).claims,deviceId:randomUUID()}},{campusId}));
  await assert.rejects(scanStudentPage(db,principal(volunteerAccount),{campusId,limit:10000}));
  const documents=Array.from({length:101},(_,i)=>({id:`90000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,active:i!==0}));
  const batch=db.batch();for(const row of documents)batch.set(db.doc(`campuses/${campusId}/students/${row.id}`),{...first.students[0],...row,fullName:'Synthetic Cache Page',contactNumber:'+63 900 000 0000'});await batch.commit();
  try{const a=await scanStudentPage(db,principal(volunteerAccount),{campusId});assert.equal(a.students.length,100);assert.ok(a.next);assert.equal(a.students.find(s=>s.id===documents[0].id)?.active,false);
    const b=await scanStudentPage(db,principal(volunteerAccount),{campusId,after:a.next});assert.equal(b.students.length,2);assert.equal(b.next,null);assert.equal(new Set([...a.students,...b.students].map(s=>s.id)).size,102);
  }finally{const cleanup=db.batch();for(const row of documents)cleanup.delete(db.doc(`campuses/${campusId}/students/${row.id}`));await cleanup.commit();}
});
test('concurrent meeting setups reserve one canonical date and replay without duplicate changes',async()=>{
  const a=meetingSetup('2027-03-01'),b=meetingSetup('2027-03-01');
  const results=await Promise.all([meetingCommand(db,principal(leaderAccount),a),meetingCommand(db,principal(leaderAccount),b)]);
  assert.deepEqual(results.map(r=>r.status).sort(),['conflict','saved']);assert.equal(results[0].meeting.id,results[1].meeting.id);
  assert.deepEqual(await meetingCommand(db,principal(leaderAccount),a),results[0]);
  await assert.rejects(meetingCommand(db,principal(leaderAccount),{...a,meeting:{...a.meeting,title:'Changed retry'}}));
  const page=await listMeetings(db,principal(volunteerAccount),{campusId,from:'2027-03-01',to:'2027-03-01',limit:1});
  assert.equal(page.meetings.length,1);assert.equal(page.next,null);
  assert.equal((await resolveMeeting(db,principal(volunteerAccount),{campusId,date:'2027-03-01'})).meeting?.id,results[0].meeting.id);
});
test('meeting lifecycle requires current version and preserves cancelled date reservation',async()=>{
  const setup=meetingSetup('2027-03-02');let result=await meetingCommand(db,principal(leaderAccount),setup);
  for(const action of ['edit','close','reopen','cancel'] as const){const previous=result.meeting.version;
    const input={action,operationId:randomUUID(),campusId,meetingId:result.meeting.id,expectedVersion:previous,reason:'Synthetic lifecycle check',...(action==='edit'?{title:'Synthetic Edited Meeting'}:{})};
    await assert.rejects(meetingCommand(db,principal(leaderAccount),input));
    result=await meetingCommand(db,principal(adminAccount),input);assert.equal(result.meeting.version,previous+1);
    await assert.rejects(meetingCommand(db,principal(leaderAccount),{...input,operationId:randomUUID()}));
  }
  assert.equal(result.meeting.status,'cancelled');
  await assert.rejects(meetingCommand(db,principal(leaderAccount),{action:'reopen',operationId:randomUUID(),campusId,meetingId:result.meeting.id,expectedVersion:result.meeting.version,reason:'Synthetic terminal check'}));
  assert.equal((await meetingCommand(db,principal(leaderAccount),meetingSetup('2027-03-02'))).status,'conflict');
  const audit=await db.collection(`campuses/${campusId}/audit_logs`).where('entityId','==',result.meeting.id).get();assert.equal(audit.size,6);
});
test('meeting access is role/campus scoped and online pages have stable bounded cursors',async()=>{
  await meetingCommand(db,principal(volunteerAccount),{...meetingSetup('2025-03-03'),originDeviceId:volunteerAccount.deviceId});
  await assert.rejects(listMeetings(db,principal(leaderAccount),{campusId:otherCampusId}));
  await assert.rejects(meetingCommand(db,{...principal(leaderAccount),claims:{...principal(leaderAccount).claims,authorizationVersion:0}},meetingSetup('2027-03-03')));
  await meetingCommand(db,principal(leaderAccount),meetingSetup('2027-03-04'));await meetingCommand(db,principal(leaderAccount),meetingSetup('2027-03-05'));
  const first=await listMeetings(db,principal(volunteerAccount),{campusId,status:'open',from:'2027-03-04',to:'2027-03-05',limit:1});assert.ok(first.next);
  const second=await listMeetings(db,principal(volunteerAccount),{campusId,status:'open',from:'2027-03-04',to:'2027-03-05',limit:1,before:first.next});
  assert.equal(second.meetings.length,1);assert.notEqual(second.meetings[0].id,first.meetings[0].id);assert.equal(second.next,null);
  assert.equal((await resolveMeeting(db,principal(volunteerAccount),{campusId,date:'2027-03-06'})).meeting,null);
  await assertFails(setDoc(doc(client(leaderAccount),`campuses/${campusId}/meetings/${randomUUID()}`),{title:'Direct write'}));
});

test('QR retrieval reuses canonical tokens, reveals only print fields and enforces campus/device access', async () => {
  const input = registration('Synthetic QR Reprint');
  await studentCommand(db, principal(volunteerAccount), input);
  const request = { campusId, studentIds: [input.student.id] };
  const first = await getQrBatch(db, principal(volunteerAccount), request);
  assert.deepEqual(await getQrBatch(db, principal(volunteerAccount), request), first);
  assert.deepEqual(Object.keys(first.records[0]).sort(), ['fullName', 'id', 'qrToken', 'version']);
  assert.equal((await db.doc(`campuses/${campusId}/students/${input.student.id}`).get()).data()?.version, 1);
  await assert.rejects(getQrBatch(db, principal(demoAccounts[3]), request));
  await assert.rejects(getQrBatch(db, undefined, request));
  await assert.rejects(getQrBatch(db, principal(volunteerAccount), { ...request, studentIds: [input.student.id, input.student.id] }));
});
test('replacement atomically revokes the old mapping, preserves history and is idempotent under concurrent retry', async () => {
  const input = registration('Synthetic QR Replacement'); await studentCommand(db, principal(volunteerAccount), input);
  const path = `campuses/${campusId}/students/${input.student.id}`;
  const before = (await getQrBatch(db, principal(volunteerAccount), { campusId, studentIds: [input.student.id] })).records[0];
  const command = { operationId: randomUUID(), campusId, studentId: input.student.id, expectedVersion: 1, reason: 'Synthetic compromised sticker test' };
  await assert.rejects(replaceQr(db, principal(volunteerAccount), command));
  await assert.rejects(replaceQr(db, principal(demoAccounts[3]), command));
  await assert.rejects(replaceQr(db, principal(adminAccount), { ...command, reason: '' }));
  const results = await Promise.all([replaceQr(db, principal(adminAccount), command), replaceQr(db, principal(adminAccount), command)]);
  assert.deepEqual(results, [{ replaced: true }, { replaced: true }]);
  const after = (await getQrBatch(db, principal(volunteerAccount), { campusId, studentIds: [input.student.id] })).records[0];
  assert.notEqual(after.qrToken, before.qrToken); assert.equal(after.version, 2);
  const hash = (value: string) => createHash('sha256').update(value).digest('hex');
  assert.ok((await db.doc(`qr_tokens/${hash(before.qrToken)}`).get()).data()?.revokedAt instanceof Timestamp);
  assert.equal((await db.doc(`qr_tokens/${hash(after.qrToken)}`).get()).data()?.revokedAt, null);
  assert.equal((await db.collection(`${path}/classification_history`).get()).size, 1);
  const audit = (await db.doc(`campuses/${campusId}/audit_logs/${command.operationId}`).get()).data()!;
  assert.equal(audit.reason, command.reason); assert.ok(!JSON.stringify(audit).includes(before.qrToken));
  assert.equal((await db.doc(`campuses/${campusId}/sync_changes/${command.operationId}`).get()).data()?.action, 'qr_replaced');
  await assert.rejects(replaceQr(db, principal(adminAccount), { ...command, reason: 'Changed payload' }));
  await assert.rejects(replaceQr(db, principal(adminAccount), { ...command, operationId: randomUUID() }));
});
test('offline generated tokens survive upload and retry; collisions reject without partial registration', async () => {
  const token = encodeQrRandomBytes(new Uint8Array(32).fill(17));
  const input = { ...registration('Synthetic Offline QR'), qrToken: token };
  await studentCommand(db, principal(volunteerAccount), input);
  await studentCommand(db, principal(volunteerAccount), input);
  const result = await getQrBatch(db, principal(volunteerAccount), { campusId, studentIds: [input.student.id] });
  assert.equal(result.records[0].qrToken, token);
  const conflict = { ...registration('Synthetic Token Collision'), qrToken: token };
  await assert.rejects(studentCommand(db, principal(volunteerAccount), conflict));
  assert.equal((await db.doc(`campuses/${campusId}/students/${conflict.student.id}`).get()).exists, false);
  assert.equal((await db.doc(`campuses/${campusId}/processed_sync_operations/${conflict.operationId}`).get()).exists, false);
});
test('archived or revoked QR records and overlarge print batches fail closed', async () => {
  const input = registration('Synthetic QR Archive'); await studentCommand(db, principal(volunteerAccount), input);
  const path = `campuses/${campusId}/students/${input.student.id}`;
  await studentCommand(db, principal(adminAccount), { action: 'archive', operationId: randomUUID(), campusId,
    studentId: input.student.id, expectedVersion: 1, reason: 'Synthetic archive test' });
  await assert.rejects(getQrBatch(db, principal(volunteerAccount), { campusId, studentIds: [input.student.id] }));
  await assert.rejects(getQrBatch(db, principal(volunteerAccount), { campusId, studentIds: Array.from({ length: 101 }, () => randomUUID()) }));
  assert.equal((await db.doc(path).get()).exists, true);
});

test('student registration is idempotent, reserves one private token and warns without merging duplicate names', async () => {
  const command = registration('Synthetic Registration Alpha');
  const actor = principal(volunteerAccount);
  const outcomes = await Promise.all([studentCommand(db, actor, command), studentCommand(db, actor, command)]);
  assert.deepEqual(outcomes[0], outcomes[1]);
  assert.equal(outcomes[0].status, 'saved');
  assert.equal('qrToken' in (outcomes[0] as { student: object }).student, false);
  const path = `campuses/${campusId}/students/${command.student.id}`;
  const token = (await db.doc(path).get()).data()?.qrToken;
  assert.equal(typeof token, 'string'); assert.equal(token.length, 43);
  assert.equal((await db.collection(`${path}/classification_history`).get()).size, 1);
  assert.equal((await db.collection(`campuses/${campusId}/audit_logs`).where('entityId', '==', command.student.id).get()).size, 1);
  const duplicate = registration('  SYNTHETIC   Registration Alpha ');
  assert.equal((await studentCommand(db, actor, duplicate)).status, 'duplicate');
  assert.equal((await db.doc(`campuses/${campusId}/students/${duplicate.student.id}`).get()).exists, false);
  assert.equal((await studentCommand(db, actor, { ...duplicate, acknowledgeDuplicate: true })).status, 'saved');
  await assert.rejects(studentCommand(db, actor, { ...command, student: { ...command.student, fullName: 'Conflicting payload' } }));
  await assertFails(getDoc(doc(client(), 'qr_tokens', token)));
});

test('student mutations enforce campus/role, optimistic version and immutable classification history without changing attendance', async () => {
  const command = registration('Synthetic Classification Beta');
  const created = await studentCommand(db, principal(volunteerAccount), command);
  assert.equal(created.status, 'saved');
  const path = `campuses/${campusId}/students/${command.student.id}`;
  const beforeAttendance = (await db.doc(`campuses/${campusId}/meetings/${meetingId}/attendance/${studentId}`).get()).data();
  const classify = { action: 'classify', operationId: randomUUID(), campusId, studentId: command.student.id,
    expectedVersion: 1, classification: 'student_saint', reason: 'Synthetic authorized classification review' };
  await assert.rejects(studentCommand(db, principal(volunteerAccount), classify));
  await assert.rejects(studentCommand(db, principal(demoAccounts[3]), classify));
  await assert.rejects(studentCommand(db, principal(adminAccount), { ...classify, reason: '' }));
  const changed = await studentCommand(db, principal(adminAccount), classify);
  assert.equal(changed.status, 'saved');
  const history = await classificationHistory(db, principal(volunteerAccount), { campusId, studentId: command.student.id });
  assert.equal(history.events.length, 2);
  const event = history.events.find(e => e.kind === 'changed')!;
  assert.equal(event.previousClassification, 'gospel_friend'); assert.equal(event.classification, 'student_saint');
  assert.equal(event.reason, classify.reason); assert.equal(event.changedBy, adminAccount.uid);
  await assert.rejects(studentCommand(db, principal(adminAccount), { ...classify, operationId: randomUUID(), classification: 'gospel_friend' }));
  const edit = { action: 'edit', operationId: randomUUID(), campusId, studentId: command.student.id, expectedVersion: 2,
    details: { fullName: 'Synthetic Classification Beta Edited', gradeLevel: 'Grade 12' }, acknowledgeDuplicate: false };
  await studentCommand(db, principal(leaderAccount), edit);
  assert.equal((await db.doc(path).get()).data()?.contactNumber, undefined);
  const archive = { action: 'archive', operationId: randomUUID(), campusId, studentId: command.student.id,
    expectedVersion: 3, reason: 'Synthetic archive review' };
  await studentCommand(db, principal(adminAccount), archive);
  assert.equal((await db.doc(path).get()).data()?.active, false);
  assert.equal((await db.collection(`${path}/classification_history`).get()).size, 2);
  assert.deepEqual((await db.doc(`campuses/${campusId}/meetings/${meetingId}/attendance/${studentId}`).get()).data(), beforeAttendance);
  await assertFails(setDoc(doc(client(leaderAccount), `${path}/classification_history/${event.id}`), { reason: 'Tampering' }));
});

test('student queries use combined filters, prefix and stable cursor through identical names; access stays campus scoped', async () => {
  for (let i = 0; i < 3; i++) await studentCommand(db, principal(volunteerAccount), {
    ...registration('Synthetic Pagination Gamma'), acknowledgeDuplicate: true,
  });
  const query = { campusId, prefix: 'synthetic pagination', classification: 'gospel_friend', gradeLevel: 'Grade 11', limit: 2 };
  const first = await listStudents(db, principal(volunteerAccount), query);
  const second = await listStudents(db, principal(volunteerAccount), { ...query, cursor: first.next });
  assert.equal(first.students.length, 2); assert.equal(second.students.length, 1); assert.equal(second.next, null);
  assert.equal(new Set([...first.students, ...second.students].map(s => s.id)).size, 3);
  await assert.rejects(listStudents(db, principal(demoAccounts[3]), query));
  await assert.rejects(listStudents(db, principal(volunteerAccount), { ...query, limit: 51 }));
  const archived = await listStudents(db, principal(leaderAccount), { campusId, active: false, prefix: 'synthetic classification' });
  assert.equal(archived.students.length, 1);
});

test('concurrent student edits preserve one winner, unique campus sequence and the losing version conflict', async () => {
  const command = registration('Synthetic Concurrent Delta');
  await studentCommand(db, principal(volunteerAccount), command);
  const edits = ['One', 'Two'].map(suffix => ({ action: 'edit', operationId: randomUUID(), campusId,
    studentId: command.student.id, expectedVersion: 1,
    details: { fullName: `Synthetic Concurrent Delta ${suffix}`, gradeLevel: 'Year 1' }, acknowledgeDuplicate: false }));
  const results = await Promise.allSettled(edits.map(input => studentCommand(db, principal(leaderAccount), input)));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(results.filter(r => r.status === 'rejected').length, 1);
  const changes = await db.collection(`campuses/${campusId}/sync_changes`).get();
  const sequences = changes.docs.map(d => d.data().sequence);
  assert.equal(new Set(sequences).size, sequences.length);
});

after(async () => { await rules?.cleanup(); await deleteApp(app); });

test('Hosting serves the existing CampusLife web foundation', async () => {
  const response = await fetch('http://127.0.0.1:15000/');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /<title>CampusLife<\/title>/u);
});

test('Rules deny unauthenticated reads of students, attendance and profiles', async () => {
  const unauth = rules.unauthenticatedContext().firestore();
  for (const path of [`campuses/${campusId}/students/${studentId}`,
    `campuses/${campusId}/meetings/${meetingId}/attendance/${studentId}`, `profiles/${volunteerAccount.uid}`]) {
    await assertFails(getDoc(doc(unauth, path)));
  }
});

test('Rules allow assigned campus and deny another campus for serving ones/leaders', async () => {
  for (const account of [volunteerAccount, leaderAccount]) {
    const session = client(account);
    await assertSucceeds(getDoc(doc(session, `campuses/${campusId}/students/${studentId}`)));
    await assertFails(getDoc(doc(session, `campuses/${otherCampusId}/students/${studentId}`)));
    await assertSucceeds(getDoc(doc(session, `campuses/${campusId}/meetings/${meetingId}/attendance/${studentId}`)));
    await assertFails(getDoc(doc(session, `campuses/${otherCampusId}/meetings/${meetingId}/attendance/${studentId}`)));
  }
  await assertSucceeds(getDoc(doc(client(demoAccounts[3]), `campuses/${otherCampusId}`)));
});

test('Rules bound queries; name queries stay campus-scoped; cross-campus groups fail', async () => {
  const session = client();
  await assertSucceeds(getDocs(query(collection(session, `campuses/${campusId}/students`),
    where('active', '==', true), orderBy('normalizedName'), limit(25))));
  await assertFails(getDocs(collection(session, `campuses/${campusId}/students`)));
  await assertFails(getDocs(query(collection(session, `campuses/${campusId}/students`), limit(101))));
  await assertFails(getDocs(query(collectionGroup(session, 'attendance'), limit(20))));
  await assertSucceeds(getDocs(query(collection(session, `campuses/${campusId}/sync_changes`),
    where('sequence', '>', 0), orderBy('sequence'), limit(50))));
});

test('Rules deny canonical writes, role/assignment escalation and secrets for every client role', async () => {
  for (const account of [volunteerAccount, leaderAccount, adminAccount]) {
    const session = client(account);
    for (const path of [`profiles/${account.uid}`, `profiles/${account.uid}/campuses/${otherCampusId}`,
      `devices/${account.deviceId}`, `campuses/${campusId}/students/${studentId}`,
      `campuses/${campusId}/meetings/${meetingId}/attendance/${studentId}`,
      `campuses/${campusId}/audit_logs/forged`, `campuses/${campusId}/processed_sync_operations/forged`]) {
      await assertFails(setDoc(doc(session, path), { role: 'super_admin', active: true }));
    }
    await assertFails(getDoc(doc(session, 'qr_tokens/test-secret')));
    await assertFails(getDoc(doc(session, `campuses/${campusId}/processed_sync_operations/forged`)));
  }
});

test('Rules restrict profile and audit reads while administrator can inspect campuses', async () => {
  await assertFails(getDoc(doc(client(), `profiles/${adminAccount.uid}`)));
  await assertSucceeds(getDoc(doc(client(), `profiles/${volunteerAccount.uid}`)));
  await assertFails(getDoc(doc(client(leaderAccount), `campuses/${campusId}/audit_logs/test-event`)));
  await assertSucceeds(getDoc(doc(client(adminAccount), `campuses/${campusId}/audit_logs/test-event`)));
  await assertSucceeds(getDoc(doc(client(adminAccount), `campuses/${otherCampusId}/students/${studentId}`)));
});

test('Rules reject forged/stale claims, missing or another user device', async () => {
  const path = `campuses/${campusId}/students/${studentId}`;
  for (const claims of [{ role: 'super_admin' }, { authorizationVersion: 2 }, { deviceId: 'missing-device' },
    { deviceId: adminAccount.deviceId }]) {
    await assertFails(getDoc(doc(client(volunteerAccount, claims), path)));
  }
  const missing = rules.authenticatedContext(volunteerAccount.uid, { role: 'volunteer', authorizationVersion: 1 }).firestore();
  await assertFails(getDoc(doc(missing, path)));
});

test('Rules immediately reject inactive profile, removed assignment, revoked/expired device', async () => {
  const profileRef = db.doc(`profiles/${volunteerAccount.uid}`);
  const assignmentRef = db.doc(`profiles/${volunteerAccount.uid}/campuses/${campusId}`);
  const deviceRef = db.doc(`devices/${volunteerAccount.deviceId}`);
  for (const [ref, patch, restore] of [
    [profileRef, { active: false }, { active: true }],
    [assignmentRef, { active: false }, { active: true }],
    [deviceRef, { revokedAt: Timestamp.now() }, { revokedAt: null }],
    [deviceRef, { authorizationExpiresAt: Timestamp.fromMillis(0) }, { authorizationExpiresAt: Timestamp.fromMillis(Date.now() + 3600000) }],
  ] as const) {
    await ref.update(patch);
    try { await assertFails(getDoc(doc(client(), `campuses/${campusId}/students/${studentId}`))); }
    finally { await ref.update(restore); }
  }
});

test('Functions service independently rejects missing auth and wrong campus despite Admin SDK', async () => {
  await assert.rejects(getCampusContext(db, undefined, { campusId }));
  await assert.rejects(getCampusContext(db, principal(volunteerAccount), { campusId: otherCampusId }));
  const result = await getCampusContext(db, principal(volunteerAccount), { campusId });
  assert.equal(result.code, 'KNHS');
  for (const account of [volunteerAccount, leaderAccount]) {
    await assert.rejects(createCampus(db, principal(account), command));
  }
  assert.equal((await db.doc(`campuses/${command.campusId}`).get()).exists, false);
});

test('Functions service rechecks current profile, assignment and device inside transaction', async () => {
  const cases = [
    [db.doc(`profiles/${volunteerAccount.uid}`), { active: false }, { active: true }],
    [db.doc(`profiles/${volunteerAccount.uid}/campuses/${campusId}`), { active: false }, { active: true }],
    [db.doc(`devices/${volunteerAccount.deviceId}`), { revokedAt: Timestamp.now() }, { revokedAt: null }],
  ] as const;
  for (const [ref, patch, restore] of cases) {
    await ref.update(patch);
    try { await assert.rejects(getCampusContext(db, principal(volunteerAccount), { campusId })); }
    finally { await ref.update(restore); }
  }
  const stale = principal(volunteerAccount);
  stale.claims.authorizationVersion = 999;
  await assert.rejects(getCampusContext(db, stale, { campusId }));
});

test('campus transaction is idempotent under concurrent/repeated operations and retains audit', async () => {
  const [a, b] = await Promise.all([createCampus(db, principal(), command), createCampus(db, principal(), command)]);
  assert.deepEqual(a, b);
  assert.deepEqual(await createCampus(db, principal(), command), a);
  assert.equal((await db.collection(`campuses/${command.campusId}/audit_logs`).get()).size, 1);
  assert.equal((await db.collection(`campuses/${command.campusId}/processed_sync_operations`).get()).size, 1);
  assert.equal((await db.doc(`campuses/${command.campusId}/sync_metadata/current`).get()).data()?.lastSequence, 1);
  await assert.rejects(createCampus(db, principal(), { ...command, name: 'Different payload' }));
  await assert.rejects(createCampus(db, principal(), { ...command, operationId: '50000000-0000-4000-8000-000000000002' }));
});

test('campus code reservation prevents competing IDs and rolls back rejected writes', async () => {
  const attempts = [20, 21].map((n) => ({ ...command,
    campusId: `10000000-0000-4000-8000-0000000000${n}`,
    operationId: `50000000-0000-4000-8000-0000000000${n}`, code: 'UNIQUE_TEST' }));
  const results = await Promise.allSettled(attempts.map((input) => createCampus(db, principal(), input)));
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  const rejected = results.findIndex((result) => result.status === 'rejected');
  assert.equal((await db.doc(`campuses/${attempts[rejected].campusId}`).get()).exists, false);
});

test('seed reruns preserve edited campus data and stable IDs without adding students', async () => {
  const countBefore = (await db.collectionGroup('students').count().get()).data().count;
  await db.doc(`campuses/${campusId}`).update({ name: 'Synthetic Edited Campus' });
  await seedDemo();
  assert.equal((await db.doc(`campuses/${campusId}`).get()).data()?.name, 'Synthetic Edited Campus');
  assert.equal((await db.doc(`campus_codes/KNHS`).get()).data()?.campusId, campusId);
  assert.equal((await db.collectionGroup('students').count().get()).data().count, countBefore);
  await db.doc(`campuses/${campusId}`).update({ name: demoCampuses[0].name });
});

test('actual Auth + callable emulator rejects missing/forged credentials and enforces campus scope', async () => {
  const url = `http://127.0.0.1:15001/${demoProjectId}/us-central1/getAuthorizedCampus`;
  const request = (token?: string, targetCampusId: string = campusId) => fetch(url, { method: 'POST', headers: {
    'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }, body: JSON.stringify({ data: { campusId: targetCampusId } }) });
  assert.equal((await request()).status, 401);
  // The new identity boundary rejects this before campus authorization.
  const forged = await request('forged-token');
  assert.equal(forged.status, 401);
  assert.equal(z.object({ error: z.object({ status: z.string() }) })
    .parse(await forged.json()).error.status, 'UNAUTHENTICATED');
  const login = await fetch('http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      email: `${volunteerAccount.uid}@example.invalid`, password: 'LocalDemoOnly-2026!', returnSecureToken: true,
    }),
  });
  assert.equal(login.status, 200);
  const bootstrap = z.object({ idToken: z.string() }).parse(await login.json());
  assert.equal((await request(bootstrap.idToken)).status, 403);
  const enrollment = await fetch(`http://127.0.0.1:15001/${demoProjectId}/us-central1/enrollSession`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bootstrap.idToken}` }, body: JSON.stringify({ data: {} }),
  });
  assert.equal(enrollment.status, 200);
  const { result: { customToken } } = z.object({ result: z.object({ customToken: z.string() }) }).parse(await enrollment.json());
  const exchange = await fetch('http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-key', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: customToken, returnSecureToken: true }),
  });
  assert.equal(exchange.status, 200);
  const { idToken } = z.object({ idToken: z.string() }).parse(await exchange.json());
  const reEnroll = await fetch(`http://127.0.0.1:15001/${demoProjectId}/us-central1/enrollSession`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ data: {} }),
  });
  assert.equal(reEnroll.status, 403); // custom-token sessions cannot self-enroll more devices
  const firestoreRead = (id: string) => fetch(`http://127.0.0.1:18080/v1/projects/${demoProjectId}/databases/(default)/documents/campuses/${id}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  assert.equal((await firestoreRead(campusId)).status, 200);
  assert.equal((await firestoreRead(otherCampusId)).status, 403);
  const response = await request(idToken);
  assert.equal(response.status, 200);
  assert.equal((await request(idToken, otherCampusId)).status, 403);
  assert.equal(z.object({ result: z.object({ code: z.string() }) }).parse(await response.json()).result.code, 'KNHS');
});

test('actual session transport supports two devices, restart, independent revocation and stale-account denial', async () => {
  const config = { projectId: demoProjectId, useEmulators: 'true', host: '127.0.0.1', authPort: '19099', firestorePort: '18080', functionsPort: '15001', region: 'us-central1' };
  const store = memoryCredentialStore();
  const first = new SessionClient(config, store, true);
  const second = new SessionClient(config, memoryCredentialStore(), true);
  const email = `${leaderAccount.uid}@example.invalid`;
  await Promise.all([first.signIn(email, 'LocalDemoOnly-2026!'), second.signIn(email, 'LocalDemoOnly-2026!')]);
  assert.equal(first.state.status, 'online'); assert.equal(second.state.status, 'online');
  assert.notEqual(first.state.grant?.deviceId, second.state.grant?.deviceId);
  assert.deepEqual(first.state.grant?.campuses.map(c => c.id), [campusId]);
  const restarted = new SessionClient(config, store, true); await restarted.restore();
  assert.equal(restarted.state.status, 'online');
  const id = restarted.state.grant!.deviceId;
  await db.doc(`devices/${id}`).update({ revokedAt: Timestamp.now() });
  await assert.rejects(restarted.verify()); assert.equal(await store.read(), null);
  await second.verify(); assert.equal(second.state.status, 'online');
  await db.doc(`profiles/${leaderAccount.uid}/campuses/${campusId}`).update({ active: false });
  await second.verify(); assert.equal(second.state.grant?.campuses.length, 0);
  await db.doc(`profiles/${leaderAccount.uid}/campuses/${campusId}`).update({ active: true });
  await db.doc(`profiles/${leaderAccount.uid}`).update({ authorizationVersion: 2 });
  await assert.rejects(second.verify()); assert.equal(second.state.status, 'locked');
  await db.doc(`profiles/${leaderAccount.uid}`).update({ authorizationVersion: 1 });
  const disabled = new SessionClient(config, memoryCredentialStore(), true);
  await disabled.signIn(email, 'LocalDemoOnly-2026!');
  await getAuth(app).updateUser(leaderAccount.uid, { disabled: true });
  await assert.rejects(disabled.verify());
  await getAuth(app).updateUser(leaderAccount.uid, { disabled: false });
});

async function syncFixture(){
  const input={...registration(`Synthetic Synchronization Student ${randomUUID()}`),qrToken:randomBytes(32).toString('base64url')};
  const saved=await studentCommand(db,principal(volunteerAccount),input);assert.equal(saved.status,'saved');if(saved.status!=='saved')throw Error('Fixture registration failed');
  const now=new Date().toISOString();const meeting=await meetingCommand(db,principal(leaderAccount),meetingSetup(toManilaMeetingDate(now)));
  const {contactNumber:ignored,...view}=saved.student;void ignored;
  const envelope=observationEnvelopeSchema.parse({schemaVersion:1,operationId:randomUUID(),actorUid:volunteerAccount.uid,
    attendance:{id:randomUUID(),campusId,meetingId:meeting.meeting.id,studentId:input.student.id,meetingDate:meeting.meeting.meetingDate,meetingStatus:'open',status:'present',studentClassificationSnapshot:'gospel_friend',timeIn:now,observedDeviceTime:now,receivedAt:null,deviceId:volunteerAccount.deviceId,voidedAt:null},
    meetingSnapshot:meeting.meeting,studentSnapshot:{...view,qrToken:input.qrToken},provisionalMeeting:false,registrationOperationId:input.operationId,authorizationIssuedAt:Date.now(),clockTrusted:false,classificationProvisional:true});
  return{input,envelope,meeting:meeting.meeting};
}
test('two devices upload distinct observations idempotently; reviewed earliest valid time converges to one canonical attendance',async()=>{
  const f=await syncFixture();const secondDevice=randomUUID();await db.doc(`devices/${secondDevice}`).set({...((await db.doc(`devices/${volunteerAccount.deviceId}`).get()).data()),ownerUid:volunteerAccount.uid});
  const secondPrincipal={...principal(volunteerAccount),claims:{...principal(volunteerAccount).claims,deviceId:secondDevice}};
  const later=new Date(Date.parse(f.envelope.attendance.timeIn)+1).toISOString();const second={...f.envelope,operationId:randomUUID(),attendance:{...f.envelope.attendance,id:randomUUID(),deviceId:secondDevice,timeIn:later,observedDeviceTime:later}};
  const firstRequest={envelope:f.envelope,canonicalMeetingId:f.meeting.id},secondRequest={envelope:second,canonicalMeetingId:f.meeting.id};
  const results=await Promise.all([uploadObservation(db,principal(volunteerAccount),firstRequest),uploadObservation(db,secondPrincipal,secondRequest)]);assert.ok(results.every(r=>r.status==='review'));
  assert.equal((await db.doc(`campuses/${campusId}/meetings/${f.meeting.id}/attendance/${f.input.student.id}`).get()).exists,false);
  assert.deepEqual(await uploadObservation(db,principal(volunteerAccount),firstRequest),results[0]);
  await assert.rejects(uploadObservation(db,principal(volunteerAccount),{...firstRequest,envelope:{...f.envelope,authorizationIssuedAt:1}}));
  const laterReview={decision:'accept',operationId:randomUUID(),campusId,observationId:second.operationId,expectedVersion:1,timeIn:later,classification:'gospel_friend',reason:'Synthetic verified later capture'};
  await reviewObservation(db,principal(adminAccount),laterReview);
  const earlierReview={...laterReview,operationId:randomUUID(),observationId:f.envelope.operationId,timeIn:f.envelope.attendance.timeIn,reason:'Synthetic verified earliest capture'};
  const accepted=await reviewObservation(db,principal(adminAccount),earlierReview);assert.equal(accepted.status,'accepted');assert.deepEqual(await reviewObservation(db,principal(adminAccount),earlierReview),accepted);
  const canonical=(await db.doc(`campuses/${campusId}/meetings/${f.meeting.id}/attendance/${f.input.student.id}`).get()).data()!;assert.equal(canonical.timeIn,f.envelope.attendance.timeIn);assert.equal(canonical.version,2);assert.equal(canonical.winningObservationId,f.envelope.operationId);
  const audit=(await db.doc(`campuses/${campusId}/audit_logs/${earlierReview.operationId}`).get()).data()!;assert.equal(audit.after.observation.approvedTimeIn,f.envelope.attendance.timeIn);assert.equal(audit.before.attendance.timeIn,later);
  assert.equal((await db.collection(`campuses/${campusId}/canonical_attendance`).where('studentId','==',f.input.student.id).get()).size,1);
});
test('concurrent approvals serialize one canonical meeting/student document and preserve both reviewed observations',async()=>{
  const f=await syncFixture(),one=f.envelope,two={...f.envelope,operationId:randomUUID(),attendance:{...f.envelope.attendance,id:randomUUID()}};
  await Promise.all([uploadObservation(db,principal(volunteerAccount),{envelope:one,canonicalMeetingId:f.meeting.id}),uploadObservation(db,principal(volunteerAccount),{envelope:two,canonicalMeetingId:f.meeting.id})]);
  await Promise.all([one,two].map(e=>reviewObservation(db,principal(adminAccount),{decision:'accept',operationId:randomUUID(),campusId,observationId:e.operationId,expectedVersion:1,timeIn:e.attendance.timeIn,classification:'gospel_friend',reason:'Synthetic concurrent time approval'})));
  const value=(await db.doc(`campuses/${campusId}/meetings/${f.meeting.id}/attendance/${f.input.student.id}`).get()).data()!;assert.equal(value.winningObservationId,[one.operationId,two.operationId].sort()[0]);
  assert.equal((await db.collection(`campuses/${campusId}/canonical_attendance`).where('studentId','==',f.input.student.id).get()).size,1);
  for(const e of [one,two])assert.equal((await db.doc(`campuses/${campusId}/sync_observations/${e.operationId}`).get()).data()?.status,'accepted');
});
test('sync enforces identity, campus and current role; invalid time/classification and stale review versions never confirm attendance',async()=>{
  const f=await syncFixture(),request={envelope:f.envelope,canonicalMeetingId:f.meeting.id};
  await assert.rejects(uploadObservation(db,undefined,request));await assert.rejects(uploadObservation(db,principal(leaderAccount),request));
  await assert.rejects(uploadObservation(db,principal(volunteerAccount),{...request,canonicalMeetingId:randomUUID()}));
  const uploaded=await uploadObservation(db,principal(volunteerAccount),request);
  const review={decision:'accept',operationId:randomUUID(),campusId,observationId:uploaded.operationId,expectedVersion:1,timeIn:f.envelope.attendance.timeIn,classification:'gospel_friend',reason:'Synthetic time review'};
  await assert.rejects(reviewObservation(db,principal(volunteerAccount),review));await assert.rejects(reviewObservation(db,principal(adminAccount),{...review,classification:'student_saint'}));
  await assert.rejects(reviewObservation(db,principal(adminAccount),{...review,timeIn:'2027-12-03T00:00:00.000Z'}));await assert.rejects(reviewObservation(db,principal(adminAccount),{...review,reason:''}));
  await reviewObservation(db,principal(adminAccount),{decision:'reject',operationId:randomUUID(),campusId,observationId:uploaded.operationId,expectedVersion:1,reason:'Synthetic evidence could not be verified'});
  await assert.rejects(reviewObservation(db,principal(adminAccount),review));
  await assert.rejects(listTimeReviews(db,principal(volunteerAccount),{campusId}));await assert.rejects(pullChanges(db,principal(leaderAccount),{campusId:otherCampusId,after:0}));
  await assertFails(getDoc(doc(client(leaderAccount),`campuses/${campusId}/sync_observations/${uploaded.operationId}`)));
  assert.equal((await db.doc(`campuses/${campusId}/meetings/${f.meeting.id}/attendance/${f.input.student.id}`).get()).exists,false);
});
test('delayed closed-meeting capture preserves historical membership; cancellation recalculates first valid meeting with bounded jobs',async()=>{
  const f=await syncFixture();await uploadObservation(db,principal(volunteerAccount),{envelope:f.envelope,canonicalMeetingId:f.meeting.id});
  await reviewObservation(db,principal(adminAccount),{decision:'accept',operationId:randomUUID(),campusId,observationId:f.envelope.operationId,expectedVersion:1,timeIn:f.envelope.attendance.timeIn,classification:'gospel_friend',reason:'Synthetic today review'});
  const oldTime='2026-12-03T04:00:00.000Z';const fixtureMeeting=(await db.doc(`campuses/${campusId}/meetings/${meetingId}`).get()).data()!;
  const old=observationEnvelopeSchema.parse({...f.envelope,operationId:randomUUID(),meetingSnapshot:fixtureMeeting,attendance:{...f.envelope.attendance,id:randomUUID(),meetingId,meetingDate:'2026-12-03',timeIn:oldTime,observedDeviceTime:oldTime}});
  await uploadObservation(db,principal(volunteerAccount),{envelope:old,canonicalMeetingId:meetingId});await reviewObservation(db,principal(adminAccount),{decision:'accept',operationId:randomUUID(),campusId,observationId:old.operationId,expectedVersion:1,timeIn:oldTime,classification:'gospel_friend',reason:'Synthetic verified offline capture before closure and registration upload'});
  for(let i=0;i<30;i++)if(!(await processHistoryJob(db,principal(volunteerAccount),{campusId})).worked)break;
  assert.equal((await db.doc(`campuses/${campusId}/history_metadata/${f.input.student.id}`).get()).data()?.firstMeetingId,meetingId);
  await meetingCommand(db,principal(adminAccount),{action:'cancel',operationId:randomUUID(),campusId,meetingId,expectedVersion:fixtureMeeting.version,reason:'Synthetic cancellation history reconciliation'});
  assert.equal((await pullChanges(db,principal(volunteerAccount),{campusId,after:0})).historyPending,true);
  for(let i=0;i<30;i++)if(!(await processHistoryJob(db,principal(volunteerAccount),{campusId})).worked)break;
  const history=(await db.doc(`campuses/${campusId}/history_metadata/${f.input.student.id}`).get()).data()!;assert.equal(history.firstMeetingId,f.meeting.id);assert.equal(history.pending,false);
  assert.equal((await db.doc(`campuses/${campusId}/meetings/${meetingId}/attendance/${f.input.student.id}`).get()).exists,true);
});
test('incremental sequence pages are contiguous and private; expired checkpoints require explicit bootstrap',async()=>{
  let after=0,count=0;for(let i=0;i<30;i++){const page=await pullChanges(db,principal(volunteerAccount),{campusId,after});assert.ok(page.through>=after);assert.equal(page.resetRequired,false);count+=page.items.length;after=page.through;if(!page.hasMore)break;}assert.ok(count>0);
  const adminPage=await pullChanges(db,principal(adminAccount),{campusId,after:0});assert.equal(adminPage.items.some(item=>item.kind==='observation'),false);
  await db.doc(`campuses/${campusId}/sync_metadata/current`).set({minRetainedSequence:after},{merge:true});try{
    assert.equal((await pullChanges(db,principal(volunteerAccount),{campusId,after:0})).resetRequired,true);
    const bootstrap=await bootstrapPage(db,principal(volunteerAccount),{campusId,kind:'students'});assert.equal(bootstrap.base,after);assert.ok(bootstrap.items.length<=50);assert.ok(bootstrap.items.every(item=>item.kind!=='student'||!('contactNumber'in item.value)));
    const statuses=await bootstrapPage(db,principal(volunteerAccount),{campusId,kind:'sync_observations'});assert.ok(statuses.items.some(item=>item.kind==='observation'&&item.value.status==='rejected'));
    assert.equal((await bootstrapPage(db,principal(adminAccount),{campusId,kind:'sync_observations'})).items.length,0);
  }finally{await db.doc(`campuses/${campusId}/sync_metadata/current`).set({minRetainedSequence:0},{merge:true});}
});
import { listCampuses,editCampus,listDirectory,meetingStats,listRecords,overview,listAudit,listDevices,revokeDevice } from '../src/administration';
import { migrateServingOnes } from '../scripts/migrate-serving-ones';
import { manageAccount,accountDetails,finishAccount } from '../src/serving-ones';

test('web administration is bounded and current-role/campus guarded; private operations remain Rules denied',async()=>{
  assert.ok((await listCampuses(db,principal(),{})).rows.length<=50);
  await assert.rejects(listCampuses(db,principal(leaderAccount),{}));
  await assert.rejects(listDirectory(db,principal(volunteerAccount),{campusId}));
  await assert.rejects(listDirectory(db,principal(leaderAccount),{campusId:otherCampusId}));
  await assert.rejects(listDirectory(db,principal(leaderAccount),{campusId}));const directory=await listDirectory(db,principal(adminAccount),{campusId});assert.ok(directory.rows.every(r=>r.uid!==demoAccounts[3].uid));
  await assert.rejects(listAudit(db,principal(leaderAccount),{campusId}));
  await assertFails(setDoc(doc(client(),`admin_operations/${randomUUID()}`),{status:'complete'}));
  await assertFails(getDocs(collection(client(),'admin_audit')));
});
test('campus editing uses versions, immutable codes and replay-safe audit',async()=>{
  const id=randomUUID();await createCampus(db,principal(),{operationId:randomUUID(),campusId:id,code:`T${id.slice(0,8).toUpperCase()}`,name:'Synthetic Administration Campus'});
  const input={operationId:randomUUID(),campusId:id,expectedVersion:1,name:'Synthetic Renamed Campus',active:false,reason:'Synthetic rename and closure'};
  const saved=await editCampus(db,principal(),input);assert.equal(saved.version,2);assert.equal(saved.active,false);assert.deepEqual(await editCampus(db,principal(),input),saved);
  await assert.rejects(editCampus(db,principal(),{...input,operationId:randomUUID()}));
  assert.equal((await listAudit(db,principal(),{campusId:id})).rows.filter(r=>r.action==='campus_updated').length,1);
});
test('role migration preserves both assignments, rejects old claims and reruns without another version change', async () => {
  const uid = 'legacy-' + randomUUID();
  const auth = getAuth(app);
  await auth.createUser({uid, email: uid + '@example.invalid', disabled: true});
  await auth.setCustomUserClaims(uid, {role: 'campus_leader', authorizationVersion: 4});
  const profile = db.doc('profiles/' + uid);
  await profile.set({displayName: 'Synthetic migration', active: false, role: 'campus_leader', authorizationVersion: 4});
  for (const id of [campusId, otherCampusId]) await profile.collection('campuses').doc(id).set({active: true});
  const session = new SessionClient({projectId: demoProjectId, useEmulators: 'true', host: '127.0.0.1',
    authPort: '19099', firestorePort: '18080', functionsPort: '15001', region: 'us-central1'}, memoryCredentialStore(), false);
  try {
    await session.signIn(adminAccount.uid + '@example.invalid', 'LocalDemoOnly-2026!');
    assert.deepEqual(await migrateServingOnes(session), {converted: 1, resumed: 0, pending: 0});
    assert.deepEqual(await migrateServingOnes(session), {converted: 0, resumed: 0, pending: 0});
    const updated = await auth.getUser(uid);
    assert.equal(updated.disabled, true);
    assert.deepEqual(updated.customClaims, {role: 'volunteer', authorizationVersion: 5});
    const details = await accountDetails(db, principal(), {uid});
    assert.equal(details.authorizationVersion, 5);
    assert.deepEqual(details.campusIds.sort(), [campusId, otherCampusId].sort());
    await assertFails(getDoc(doc(client(volunteerAccount, {role: 'campus_leader'}), `campuses/${campusId}`)));
    await assert.rejects(listStudents(db, {...principal(volunteerAccount), claims: {...principal(volunteerAccount).claims,
      role: 'campus_leader'}}, {campusId}));
  } finally { await session.signOut(); }
});

test('account provisioning sets compact server claims, supports replay and revokes stale profile authority',async()=>{
  const op=randomUUID(),input={action:'create',operationId:op,email:`synthetic-${op}@example.invalid`,password:'SyntheticOnly-2026!',displayName:'Synthetic Serving One',role:'volunteer',active:true,campusIds:[campusId],reason:'Synthetic account verification'};
  await assert.rejects(manageAccount(db,getAuth(app),principal(leaderAccount),input));
  const result=await manageAccount(db,getAuth(app),principal(),input);assert.equal(result.active,true);assert.equal(result.authorizationVersion,1);
  assert.deepEqual(await manageAccount(db,getAuth(app),principal(),input),result);
  assert.deepEqual((await getAuth(app).getUser(result.uid)).customClaims,{role:'volunteer',authorizationVersion:1});
  assert.deepEqual((await accountDetails(db,principal(),{uid:result.uid})).campusIds,[campusId]);
  await assert.rejects(manageAccount(db,getAuth(app),principal(),{action:'update',operationId:randomUUID(),uid:adminAccount.uid,expectedVersion:1,displayName:'Self',role:'volunteer',active:false,campusIds:[],reason:'Synthetic self guard'}));
  const update={action:'update',operationId:randomUUID(),uid:result.uid,expectedVersion:1,displayName:result.displayName,role:'volunteer',active:false,campusIds:[otherCampusId],reason:'Synthetic reassignment'};
  const changed=await manageAccount(db,getAuth(app),principal(),update);assert.equal(changed.authorizationVersion,2);assert.equal(changed.active,false);assert.equal((await getAuth(app).getUser(result.uid)).disabled,true);
  await assert.rejects(manageAccount(db,getAuth(app),principal(),{...update,operationId:randomUUID()}));
  const operation=(await db.doc(`admin_operations/${op}`).get()).data()!;assert.equal('password'in operation,false);assert.equal('password'in operation.desired,false);
});
test('interrupted Auth setup stays inactive and can resume without storing credentials',async()=>{
  const op=randomUUID(),input={action:'create',operationId:op,email:`synthetic-recovery-${op}@example.invalid`,password:'SyntheticOnly-2026!',displayName:'Synthetic Recoverable Account',role:'volunteer',active:true,campusIds:[campusId],reason:'Synthetic recovery test'};
  const auth=getAuth(app);const faulty=new Proxy(auth,{get(target,key){if(key==='setCustomUserClaims')return async()=>{throw Error('Synthetic Auth failure');};const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;}});
  await assert.rejects(manageAccount(db,faulty,principal(),input));
  const uid=`serving-${op}`,pending=await accountDetails(db,principal(),{uid});assert.equal(pending.active,false);assert.equal(pending.pendingOperationId,op);
  const resumed=await finishAccount(db,auth,principal(),{operationId:op});assert.equal(resumed.active,true);assert.equal((await accountDetails(db,principal(),{uid})).pendingOperationId,null);
  const audit=await listAudit(db,principal(),{});assert.ok(audit.rows.every(row=>!row.details.includes(input.password)));
});
test('web attendance aggregates cover the whole meeting and records preserve snapshots with bounded filters',async()=>{
  const f=await syncFixture();await uploadObservation(db,principal(volunteerAccount),{envelope:f.envelope,canonicalMeetingId:f.meeting.id});
  await reviewObservation(db,principal(adminAccount),{decision:'accept',operationId:randomUUID(),campusId,observationId:f.envelope.operationId,expectedVersion:1,timeIn:f.envelope.attendance.timeIn,classification:'gospel_friend',reason:'Synthetic web record verification'});
  for(let i=0;i<30;i++)if(!(await processHistoryJob(db,principal(volunteerAccount),{campusId})).worked)break;
  const stats=await meetingStats(db,principal(volunteerAccount),{campusId,meetingId:f.meeting.id});assert.ok(stats.total>=1);assert.equal(stats.studentSaints+stats.gospelFriends,stats.total);
  const rows=await listRecords(db,principal(volunteerAccount),{campusId,meetingId:f.meeting.id,prefix:f.input.student.fullName,classification:'gospel_friend'});assert.equal(rows.rows.length,1);assert.equal(rows.rows[0].record.studentId,f.input.student.id);assert.ok(rows.scanned<=50);
  const reversed=await listRecords(db,principal(),{campusId,meetingId:f.meeting.id,direction:'desc'});assert.ok(reversed.rows.length<=50);
  await assert.rejects(listRecords(db,principal(volunteerAccount),{campusId:otherCampusId,meetingId:f.meeting.id}));
  const dashboard=await overview(db,principal(volunteerAccount),{campusId});assert.ok(dashboard.meetings.length<=5);assert.equal(dashboard.meetings.find(r=>r.meeting.id===f.meeting.id)!.stats.total,stats.total);
  await db.doc(`campuses/${campusId}/history_state/current`).set({pendingMeetingJobs:1});try{assert.equal((await meetingStats(db,principal(),{campusId,meetingId:f.meeting.id})).newOnes,null);}finally{await db.doc(`campuses/${campusId}/history_state/current`).set({pendingMeetingJobs:0});}
  const cancelled=await meetingStats(db,principal(),{campusId,meetingId});assert.equal(cancelled.cancelled,true);assert.equal(cancelled.total,0);
});
test('admin device revocation is idempotent and audits redact QR/contact values',async()=>{
  const id=randomUUID();await db.doc(`devices/${id}`).set({ownerUid:volunteerAccount.uid,revokedAt:null,authorizationExpiresAt:Timestamp.fromMillis(Date.now()+60000)});
  assert.ok((await listDevices(db,principal(),{uid:volunteerAccount.uid})).rows.some(r=>r.id===id));
  await assert.rejects(listDevices(db,principal(leaderAccount),{uid:volunteerAccount.uid}));
  const command={operationId:randomUUID(),deviceId:id,reason:'Synthetic revoke verification'};await revokeDevice(db,principal(),command);await revokeDevice(db,principal(),command);assert.ok((await db.doc(`devices/${id}`).get()).data()!.revokedAt);
  const auditId=randomUUID();await db.doc(`campuses/${campusId}/audit_logs/${auditId}`).set({action:'synthetic_redaction',actorUid:adminAccount.uid,entityId:studentId,reason:'Synthetic privacy test',recordedAt:Timestamp.now(),after:{qrToken:'synthetic-private-token',contactNumber:'synthetic-private-contact',nested:{password:'synthetic-private-password'}}});
  const event=(await listAudit(db,principal(),{campusId})).rows.find(r=>r.id===auditId)!;assert.ok(event);assert.equal(event.details.includes('synthetic-private'),false);
});
import { importPreview,importStudent,reportPage,rosterPage,authorizeExport } from '../src/import-reports';
import { summarizeReport } from '@campuslife/shared';
test('Excel import is assigned-campus scoped, validates campus, warns on duplicates and replays without overwriting',async()=>{
  const input=registration(`Synthetic Imported Student ${randomUUID()}`);input.originDeviceId=leaderAccount.deviceId;
  await assert.rejects(importStudent(db,principal(volunteerAccount),input));
  const before=await importPreview(db,principal(leaderAccount),{campusId,rows:[{row:2,fullName:input.student.fullName}]});assert.equal(before.matches[0].count,0);
  const saved=await importStudent(db,principal(leaderAccount),input);assert.equal(saved.status,'saved');assert.deepEqual(await importStudent(db,principal(leaderAccount),input),saved);
  const again=await importPreview(db,principal(leaderAccount),{campusId,rows:[{row:2,fullName:input.student.fullName}]});assert.equal(again.matches[0].count,1);
  const duplicate=await importStudent(db,principal(leaderAccount),{...input,operationId:randomUUID(),student:{...input.student,id:randomUUID()}});assert.equal(duplicate.status,'duplicate');
  await assert.rejects(importStudent(db,principal(leaderAccount),{action:'edit',operationId:randomUUID(),campusId,studentId:input.student.id,expectedVersion:1,details:{fullName:'Overwrite attempt',gradeLevel:'Grade 12'},acknowledgeDuplicate:true}));
  await assert.rejects(importPreview(db,principal(leaderAccount),{campusId:otherCampusId,rows:[{row:2,fullName:input.student.fullName}]}));
  assert.ok((await getQrBatch(db,principal(leaderAccount),{campusId,studentIds:[input.student.id]})).records[0].qrToken);
  assert.equal((await db.doc(`campuses/${campusId}/audit_logs/${input.operationId}`).get()).data()?.source,'excel_import');
});
test('reports use confirmed historical membership and all-history New/Returning; revisions reject concurrent changes',async()=>{
  const f=await syncFixture();await uploadObservation(db,principal(volunteerAccount),{envelope:f.envelope,canonicalMeetingId:f.meeting.id});
  await reviewObservation(db,principal(adminAccount),{decision:'accept',operationId:randomUUID(),campusId,observationId:f.envelope.operationId,expectedVersion:1,timeIn:f.envelope.attendance.timeIn,classification:'gospel_friend',reason:'Synthetic report review'});
  const input={operationId:randomUUID(),campusId,from:f.meeting.meetingDate,to:f.meeting.meetingDate};
  await assert.rejects(reportPage(db,principal(leaderAccount),input));
  for(let i=0;i<50;i++)if(!(await processHistoryJob(db,principal(leaderAccount),{campusId})).worked)break;
  const student=(await db.doc(`campuses/${campusId}/students/${f.input.student.id}`).get()).data()!;
  await studentCommand(db,principal(adminAccount),{action:'classify',operationId:randomUUID(),campusId,studentId:f.input.student.id,expectedVersion:student.version,classification:'student_saint',reason:'Synthetic report preserves membership snapshot'});
  const page=await reportPage(db,principal(leaderAccount),input);assert.ok(page.scanned<=50);assert.equal(page.rows.find(row=>row.studentId===f.input.student.id)?.classification,'gospel_friend');assert.equal(page.rows.find(row=>row.studentId===f.input.student.id)?.attendanceClass,'first_time');
  const totals=summarizeReport(page.rows);assert.equal(totals.studentSaints+totals.gospelFriends,totals.entries);assert.equal(totals.newOnes+totals.returningOnes,totals.entries);
  const filtered=await reportPage(db,principal(leaderAccount),{...input,grade:'Nonexistent grade'});assert.equal(filtered.rows.length,0);
  await reportPage(db,principal(volunteerAccount),input);await assert.rejects(reportPage(db,principal(leaderAccount),{...input,campusId:otherCampusId}));
  await studentCommand(db,principal(volunteerAccount),registration(`Synthetic Concurrent Change ${randomUUID()}`));
  await assert.rejects(reportPage(db,principal(leaderAccount),{...input,revision:page.revision}));
  await assert.rejects(authorizeExport(db,principal(leaderAccount),{operationId:randomUUID(),campusId,kind:'attendance_excel',revision:page.revision}));
});
test('report cursors scan bounded source pages including empty filtered pages and reject stale revisions',async()=>{
  const base=`campuses/${campusId}`,f=await syncFixture();for(let i=0;i<50;i++)if(!(await processHistoryJob(db,principal(leaderAccount),{campusId})).worked)break;
  const paginationMeeting=(await meetingCommand(db,principal(leaderAccount),meetingSetup('2020-01-01'))).meeting;const batch=db.batch();for(let i=0;i<55;i++){const sid=randomUUID(),r={...f.envelope.attendance,id:randomUUID(),studentId:sid,meetingId:paginationMeeting.id,meetingDate:'2020-01-01',version:1,winningObservationId:randomUUID()};batch.set(db.doc(`${base}/canonical_attendance/${r.meetingId}_${sid}`),r);batch.set(db.doc(`${base}/students/${sid}`),{...f.envelope.studentSnapshot,id:sid,fullName:`Synthetic Paginated Report ${i}`,gradeLevel:'Grade 11'});batch.set(db.doc(`${base}/history_metadata/${sid}`),{pending:false,firstMeetingId:r.meetingId});}await batch.commit();
  const query={operationId:randomUUID(),campusId,from:'2020-01-01',to:'2020-01-01',grade:'No matching grade'};const first=await reportPage(db,principal(),query);assert.equal(first.scanned,50);assert.equal(first.rows.length,0);assert.ok(first.next);const second=await reportPage(db,principal(),{...query,after:first.next,revision:first.revision});assert.equal(second.scanned,5);assert.equal(second.next,null);
  await assert.rejects(reportPage(db,principal(),{...query,after:first.next}));
});
test('export authorization rechecks scope/revision, is audited/idempotent and roster omits tokens/contact by default',async()=>{
  const roster=await rosterPage(db,principal(leaderAccount),{campusId});assert.ok(roster.rows.length<=50);assert.ok(roster.rows.every(row=>!('contactNumber'in row)&&!('qrToken'in row)));
  const contacts=await rosterPage(db,principal(),{campusId,includeContacts:true});assert.ok(contacts.rows.some(row=>row.contactNumber));
  const input={operationId:randomUUID(),campusId,revision:roster.revision,kind:'students_excel'};assert.deepEqual(await authorizeExport(db,principal(leaderAccount),input),{authorized:true});assert.deepEqual(await authorizeExport(db,principal(leaderAccount),input),{authorized:true});
  assert.equal((await db.doc(`campuses/${campusId}/audit_logs/${input.operationId}`).get()).data()?.action,'export_authorized');
  await assert.rejects(authorizeExport(db,principal(demoAccounts[3]),input));await assert.rejects(rosterPage(db,principal(leaderAccount),{campusId:otherCampusId}));
  await assertFails(getDoc(doc(client(),`campuses/${campusId}/export_operations/${input.operationId}`)));
});


test('inactive campus denies direct student/history/meeting reads for every role while administrators retain campus management metadata',async()=>{
  const campus=db.doc(`campuses/${campusId}`);await campus.update({active:false});try{
    for(const account of [adminAccount,leaderAccount,volunteerAccount]){
      for(const path of [`campuses/${campusId}/students/${studentId}`,`campuses/${campusId}/students/${studentId}/classification_history/synthetic`,`campuses/${campusId}/meetings/${meetingId}`,`campuses/${campusId}/meetings/${meetingId}/attendance/${studentId}`])await assertFails(getDoc(doc(client(account),path)));
      await assertFails(getDocs(query(collection(client(account),`campuses/${campusId}/students`),limit(25))));
      await assert.rejects(getCampusContext(db,principal(account),{campusId}));
    }
    await assertSucceeds(getDoc(doc(client(adminAccount),`campuses/${campusId}`)));await assertFails(getDoc(doc(client(volunteerAccount),`campuses/${campusId}`)));
  }finally{await campus.update({active:true});}
});
test('Hosting blocks framing and unused browser permissions and does not cache the administration document',async()=>{
  const response=await fetch('http://127.0.0.1:15000/');assert.equal(response.headers.get('x-frame-options'),'DENY');assert.ok(response.headers.get('permissions-policy')?.includes('camera=()'));assert.equal(response.headers.get('cache-control'),'no-store');
});

test('Brother/Sister registration, filtering and legacy editing preserve QR and Time In', async () => {
  const actor = principal(volunteerAccount);
  const base = `campuses/${campusId}`;
  const attendanceRef = db.doc(`${base}/meetings/${meetingId}/attendance/${studentId}`);
  const tokenHash = createHash('sha256').update('A'.repeat(43)).digest('hex');
  await db.doc(`qr_tokens/${tokenHash}`).set({ studentId, campusId, revokedAt: null });
  const qrBefore = await getQrBatch(db, actor, { campusId, studentIds: [studentId] });
  const attendanceBefore = await assertSucceeds(getDoc(doc(client(), attendanceRef.path)));
  const legacy = await listStudents(db, actor, { campusId, prefix: 'Synthetic Test Student', brotherSister: 'unspecified' });
  assert.equal(legacy.students[0].id, studentId);
  assert.equal(legacy.students[0].brotherSister, undefined);

  const command = registration('Synthetic Explicit Classification');
  await assert.rejects(studentCommand(db, actor, { ...command, student: { ...command.student, brotherSister: undefined } }),
    { code: 'invalid-argument' });
  await assert.rejects(studentCommand(db, actor, { ...command, student: { ...command.student, brotherSister: 'unspecified' } }),
    { code: 'invalid-argument' });
  const saved = await studentCommand(db, actor, command);
  assert.equal(saved.status, 'saved');
  if (saved.status !== 'saved') throw Error('Expected registration receipt');
  assert.equal(saved.student.brotherSister, 'brother');
  assert.equal(saved.student.classification, 'gospel_friend');

  const edit = { action: 'edit', operationId: randomUUID(), campusId, studentId,
    expectedVersion: legacy.students[0].version,
    details: { fullName: legacy.students[0].fullName, gradeLevel: legacy.students[0].gradeLevel, brotherSister: 'sister' },
    acknowledgeDuplicate: false };
  const edited = await studentCommand(db, actor, edit);
  assert.deepEqual(await studentCommand(db, actor, edit), edited);
  const filtered = await listStudents(db, actor, { campusId, brotherSister: 'sister', classification: 'gospel_friend', direction: 'desc' });
  assert.ok(filtered.students.some(student => student.id === studentId));
  assert.equal((await listStudents(db, actor, { campusId, prefix: 'Synthetic Test Student', brotherSister: 'unspecified' })).students.length, 0);
  assert.equal((await listStudents(db, actor, { campusId, prefix: 'Synthetic Test Student', brotherSister: 'sister',
    classification: 'student_saint' })).students.length, 0);
  const qrAfter = await getQrBatch(db, actor, { campusId, studentIds: [studentId] });
  assert.equal(qrAfter.records[0].qrToken, qrBefore.records[0].qrToken);
  assert.ok(!('brotherSister' in qrAfter.records[0]));
  const attendanceAfter = await assertSucceeds(getDoc(doc(client(), attendanceRef.path)));
  assert.deepEqual(attendanceAfter.data(), attendanceBefore.data());
  await assertFails(setDoc(doc(client(), `${base}/students/${studentId}`), { brotherSister: 'brother' }, { merge: true }));

  // Convert previously queued payloads even if the original response was lost.
  const replay = registration('Synthetic Legacy Receipt');
  const { brotherSister: selected, ...legacyStudent } = replay.student;
  const original = { ...replay, student: legacyStudent };
  const result = { ...legacyStudent, active: true, version: 1, createdAt: replay.observedAt, updatedAt: replay.observedAt };
  await db.doc(`${base}/processed_sync_operations/${replay.operationId}`).create({
    actorUid: volunteerAccount.uid, deviceId: replay.originDeviceId, result,
    digest: createHash('sha256').update(JSON.stringify(studentCommandSchema.parse(original))).digest('hex'),
  });
  assert.deepEqual(await studentCommand(db, actor, { ...original, student: { ...legacyStudent, brotherSister: selected } }),
    { status: 'saved', student: result });
  await assert.rejects(studentCommand(db, actor, { ...replay, student: { ...replay.student, fullName: 'Different payload' } }),
    { code: 'already-exists' });
});
