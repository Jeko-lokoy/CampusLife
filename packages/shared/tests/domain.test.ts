import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  attendanceCorrectionSchema, attendanceSchema, authorizationContextSchema,
  canPerform, checkAttendanceEligibility, classificationChangeSchema,
  classifyAttendance, findPossibleDuplicateStudents, formatQrPayload, getGreeting,
  meetingDateSchema, meetingSchema, parseQrPayload, recalculateAttendanceClassifications,
  roleLabels, stickerSpecifications, studentClassificationLabels, studentRegistrationSchema,
  studentSchema, summarizeAttendance, toManilaMeetingDate,
} from '../src/index';
import type { AttendanceHistoryEntry, AuthorizationContext, Meeting, Student, SummaryRow } from '../src/index';

// Synthetic fixtures only. Fixed IDs/tokens are not production generation examples.
const campusId = '10000000-0000-4000-8000-000000000001';
const otherCampus = '10000000-0000-4000-8000-000000000002';
const studentId = '20000000-0000-4000-8000-000000000001';
const otherStudent = '20000000-0000-4000-8000-000000000002';
const firstMeeting = '30000000-0000-4000-8000-000000000001';
const secondMeeting = '30000000-0000-4000-8000-000000000002';
const deviceId = '40000000-0000-4000-8000-000000000001';
const eventId = '50000000-0000-4000-8000-000000000001';
const time = '2026-12-03T04:00:00.000Z';
const token = 'A'.repeat(43); // Deliberately non-random shape-valid test token.
const registration = { id: studentId, campusId, fullName: 'Synthetic Student Alpha',
  gradeLevel: 'Grade 10', classification: 'gospel_friend' as const, brotherSister: 'sister' as const };
const student: Student = { ...registration, qrToken: token, active: true,
  version: 1, createdAt: time, updatedAt: time };
const meeting: Meeting = { id: firstMeeting, campusId, title: 'Synthetic Campus Meeting',
  meetingDate: '2026-12-03', status: 'open', createdBy: 'synthetic-serving-one',
  version: 1, createdAt: time, updatedAt: time };
const actor: AuthorizationContext = { userId: 'synthetic-serving-one', role: 'volunteer',
  claimRole: 'volunteer', authorizationVersion: 1, claimVersion: 1,
  active: true, deviceAuthorized: true, campusIds: [campusId] };
const history = (patch: Partial<AttendanceHistoryEntry> = {}): AttendanceHistoryEntry => ({
  meetingId: firstMeeting, studentId, meetingDate: '2026-11-26',
  meetingStatus: 'closed', voidedAt: null, ...patch,
});
const summaryRow = (patch: Partial<SummaryRow> = {}): SummaryRow => ({
  meetingId: firstMeeting, studentId, meetingStatus: 'closed', voidedAt: null,
  studentClassificationSnapshot: 'gospel_friend', attendanceClassification: 'first_time', ...patch,
});

test('registration trims names, keeps contact strings and requires explicit classification', () => {
  const result = studentRegistrationSchema.parse({ ...registration, fullName: '  Synthetic Alpha  ',
    contactNumber: '0912 000 0000' });
  assert.equal(result.fullName, 'Synthetic Alpha');
  assert.equal(result.brotherSister, 'sister');
  assert.equal(result.classification, 'gospel_friend');
  assert.equal(studentRegistrationSchema.safeParse({ ...registration, brotherSister: undefined }).success, false);
  assert.equal(studentRegistrationSchema.safeParse({ ...registration, brotherSister: 'unspecified' }).success, false);
  assert.equal(result.contactNumber, '0912 000 0000');
  assert.equal(studentRegistrationSchema.safeParse({ ...registration, contactNumber: 9120000000 }).success, false);
  assert.equal(studentRegistrationSchema.safeParse({ ...registration, classification: undefined }).success, false);
});

test('registration rejects privilege/history injection and invalid identifiers', () => {
  for (const patch of [{ role: 'super_admin' }, { active: true }, { qrToken: token },
    { id: '../student' }, { fullName: ' ' }, { fullName: 'Alpha\u0000Beta' },
    { classification: 'returning' }, { gradeLevel: '' }]) {
    assert.equal(studentRegistrationSchema.safeParse({ ...registration, ...patch }).success, false);
  }
});

test('record schemas reject invalid timestamps, dates, status and extra fields', () => {
  assert.ok(studentSchema.safeParse(student).success);
  assert.ok(meetingSchema.safeParse(meeting).success);
  assert.equal(studentSchema.safeParse({ ...student, updatedAt: '2026-01-01T00:00:00.000Z' }).success, false);
  assert.equal(meetingSchema.safeParse({ ...meeting, meetingDate: '2026-02-30' }).success, false);
  assert.equal(meetingSchema.safeParse({ ...meeting, status: 'prepared' }).success, false);
  assert.equal(meetingDateSchema.safeParse('2026-2-03').success, false);
  assert.equal(meetingDateSchema.safeParse('2028-02-29').success, true);
});

test('attendance supports Present only and preserves historical membership snapshot', () => {
  const attendance = { id: eventId, meetingId: firstMeeting, studentId, campusId,
    meetingDate: '2026-12-03', meetingStatus: 'open', status: 'present',
    studentClassificationSnapshot: 'student_saint', timeIn: time,
    observedDeviceTime: time, receivedAt: null, deviceId, voidedAt: null };
  assert.ok(attendanceSchema.safeParse(attendance).success);
  for (const status of ['absent', 'late', 'excused', 'time_out']) {
    assert.equal(attendanceSchema.safeParse({ ...attendance, status }).success, false);
  }
  assert.equal(attendanceSchema.safeParse({ ...attendance, studentClassificationSnapshot: 'first_time' }).success, false);
});

test('correction commands require a reason and time changes require timeIn', () => {
  const base = { meetingId: firstMeeting, studentId, campusId, reason: 'Synthetic correction reason' };
  for (const action of ['add', 'correct_time', 'void', 'restore']) {
    const input = { ...base, action, ...(['add', 'correct_time'].includes(action) ? { timeIn: time } : {}) };
    assert.ok(attendanceCorrectionSchema.safeParse(input).success);
    assert.equal(attendanceCorrectionSchema.safeParse({ ...input, reason: '  ' }).success, false);
  }
  assert.equal(attendanceCorrectionSchema.safeParse({ ...base, action: 'correct_time' }).success, false);
  assert.equal(attendanceCorrectionSchema.safeParse({ ...base, action: 'void', changedBy: 'forged' }).success, false);
});

test('classification changes require before/after, actor, effective time and reason', () => {
  const change = { id: eventId, studentId, campusId, previousClassification: 'gospel_friend',
    classification: 'student_saint', effectiveAt: time, recordedAt: time,
    changedBy: actor.userId, reason: 'Synthetic approved change' };
  assert.ok(classificationChangeSchema.safeParse(change).success);
  assert.equal(classificationChangeSchema.safeParse({ ...change, reason: '' }).success, false);
  assert.equal(classificationChangeSchema.safeParse({ ...change, classification: 'gospel_friend' }).success, false);
});

test('Serving One permissions are limited to assigned campuses', () => {
  for (const permission of ['register_student', 'record_attendance', 'generate_qr_stickers', 'synchronize', 'edit_student', 'generate_reports', 'create_meeting'] as const) {
    assert.equal(canPerform(actor, permission, campusId), true);
    assert.equal(canPerform(actor, permission, otherCampus), false);
    assert.equal(canPerform(actor, permission), false);
  }
  for (const permission of ['change_student_classification', 'correct_attendance',
    'start_meeting', 'replace_qr_token', 'manage_serving_ones', 'view_audit_logs'] as const) {
    assert.equal(canPerform(actor, permission, campusId), false);
  }
});

test('Removed legacy role cannot authorize actions even with matching claims', () => {
  const leader = { ...actor, role: 'campus_leader', claimRole: 'campus_leader' };
  for (const permission of ['change_student_classification', 'correct_attendance',
    'start_meeting', 'close_meeting', 'replace_qr_token', 'generate_reports'] as const) {
    assert.equal(canPerform(leader, permission, campusId), false);
    assert.equal(canPerform(leader, permission, otherCampus), false);
  }
  assert.equal(canPerform(leader, 'manage_campuses'), false);
  assert.equal(canPerform(leader, 'view_audit_logs', campusId), false);
});

test('System Administrator accesses valid campuses and global administration', () => {
  const admin = { ...actor, role: 'super_admin', claimRole: 'super_admin', campusIds: [] };
  assert.equal(canPerform(admin, 'manage_campuses'), true);
  assert.equal(canPerform(admin, 'record_attendance', otherCampus), true);
  assert.equal(canPerform(admin, 'record_attendance', '../campus'), false);
  assert.equal(canPerform(admin, 'record_attendance'), false);
});

test('invalid, inactive, revoked and stale auth evidence fails closed', () => {
  for (const context of [null, {}, { ...actor, role: 'unknown' }, { ...actor, active: false },
    { ...actor, deviceAuthorized: false }, { ...actor, claimVersion: 2 },
    { ...actor, claimRole: 'super_admin' }, { ...actor, authorizationVersion: 0 }]) {
    assert.equal(canPerform(context, 'record_attendance', campusId), false);
  }
  assert.equal(authorizationContextSchema.safeParse({ ...actor, userId: '../account' }).success, false);
});

test('eligibility requires active same-campus student, open meeting and no duplicate', () => {
  const input = { student, meeting, alreadyRecorded: false };
  assert.deepEqual(checkAttendanceEligibility(input), { eligible: true });
  assert.deepEqual(checkAttendanceEligibility({ ...input, student: { ...student, campusId: otherCampus } }),
    { eligible: false, reason: 'wrong_campus' });
  assert.deepEqual(checkAttendanceEligibility({ ...input, student: { ...student, active: false } }),
    { eligible: false, reason: 'inactive_student' });
  for (const status of ['closed', 'cancelled']) {
    assert.deepEqual(checkAttendanceEligibility({ ...input, meeting: { ...meeting, status } }),
      { eligible: false, reason: 'meeting_not_open' });
  }
  assert.deepEqual(checkAttendanceEligibility({ ...input, alreadyRecorded: true }),
    { eligible: false, reason: 'duplicate_attendance' });
});

test('New/Returning follows meeting chronology, not input order or future history', () => {
  const target = { studentId, meetingId: secondMeeting, meetingDate: '2026-12-03', historyComplete: true };
  assert.deepEqual(classifyAttendance({ ...target, history: [] }), { classification: 'first_time', provisional: false });
  assert.deepEqual(classifyAttendance({ ...target, history: [history()] }), { classification: 'returning', provisional: false });
  assert.equal(classifyAttendance({ ...target, history: [history({ meetingDate: '2026-12-10' })] }).classification, 'first_time');
  assert.equal(classifyAttendance({ ...target, history: [history({ studentId: otherStudent })] }).classification, 'first_time');
});

test('current attendance cannot make itself Returning; incomplete cache is provisional', () => {
  const input = { studentId, meetingId: firstMeeting, meetingDate: '2026-11-26',
    history: [history()], historyComplete: false };
  assert.deepEqual(classifyAttendance(input), { classification: 'first_time', provisional: true });
});

test('voided and cancelled history does not make a student Returning', () => {
  const input = { studentId, meetingId: secondMeeting, meetingDate: '2026-12-03', historyComplete: true };
  for (const entry of [history({ voidedAt: time }), history({ meetingStatus: 'cancelled' })]) {
    assert.equal(classifyAttendance({ ...input, history: [entry] }).classification, 'first_time');
  }
});

test('history corrections recompute earliest valid attendance without mutating input', () => {
  const old = history();
  const newer = history({ meetingId: secondMeeting, meetingDate: '2026-12-03' });
  const rows = [newer, old];
  assert.deepEqual(recalculateAttendanceClassifications(rows).map((row) => row.classification), ['first_time', 'returning']);
  assert.equal(rows[0], newer);
  assert.deepEqual(recalculateAttendanceClassifications([newer, { ...old, voidedAt: time }]),
    [{ meetingId: secondMeeting, studentId, classification: 'first_time' }]);
  assert.equal(recalculateAttendanceClassifications([old, old]).length, 1);
  assert.throws(() => recalculateAttendanceClassifications([old, { ...old, meetingDate: '2026-11-25' }]));
});

test('same-day meetings have a deterministic order independent of clocks/input order', () => {
  const older = history({ meetingDate: '2026-12-03' });
  const newer = history({ meetingId: secondMeeting, meetingDate: '2026-12-03' });
  assert.deepEqual(recalculateAttendanceClassifications([newer, older]), recalculateAttendanceClassifications([older, newer]));
});

test('summaries keep dimensions independent and use historical snapshots', () => {
  const rows = [summaryRow({ studentClassificationSnapshot: 'student_saint' }), summaryRow({ studentId: otherStudent }),
    summaryRow({ meetingId: secondMeeting, attendanceClassification: 'returning', studentClassificationSnapshot: 'student_saint' }),
    summaryRow({ meetingId: secondMeeting, studentId: otherStudent, attendanceClassification: 'returning' })];
  const summary = summarizeAttendance(rows);
  assert.deepEqual(summary, { totalGathered: 4, uniqueStudents: 2, studentSaints: 2,
    gospelFriends: 2, newOnes: 2, returningOnes: 2, newStudentSaints: 1,
    returningStudentSaints: 1, newGospelFriends: 1, returningGospelFriends: 1 });
  assert.equal(summary.studentSaints + summary.gospelFriends, summary.totalGathered);
  assert.equal(summary.newOnes + summary.returningOnes, summary.totalGathered);
  assert.deepEqual(summarizeAttendance([...rows, rows[0]]), summary);
});

test('summaries exclude void/cancelled data, handle empty and reject conflicting snapshots', () => {
  assert.equal(summarizeAttendance([]).totalGathered, 0);
  assert.equal(summarizeAttendance([summaryRow({ voidedAt: time }),
    summaryRow({ meetingId: secondMeeting, meetingStatus: 'cancelled' })]).totalGathered, 0);
  assert.throws(() => summarizeAttendance([summaryRow(), summaryRow({ studentClassificationSnapshot: 'student_saint' })]));
  assert.throws(() => summarizeAttendance([summaryRow(), summaryRow({ voidedAt: time })]));
});

test('duplicate name warnings are campus-scoped and do not merge or alter records', () => {
  const existing = [{ id: otherStudent, campusId, fullName: 'SYNTHETIC   STUDENT ALPHA' }];
  assert.deepEqual(findPossibleDuplicateStudents(registration, existing), [otherStudent]);
  assert.deepEqual(findPossibleDuplicateStudents({ ...registration, campusId: otherCampus }, existing), []);
  assert.deepEqual(findPossibleDuplicateStudents(registration, [registration]), []);
  assert.equal(existing[0].fullName, 'SYNTHETIC   STUDENT ALPHA');
});

test('QR formatting reuses only an existing opaque token', () => {
  const payload = formatQrPayload(token);
  assert.equal(payload, `CL1:${token}`);
  assert.deepEqual(parseQrPayload(payload), { token });
  assert.equal(formatQrPayload(token), payload);
  assert.equal(payload.includes(student.fullName), false);
  assert.equal(payload.includes(student.classification), false);
});

test('QR parser rejects PII, versions, whitespace, padding and noncanonical tokens', () => {
  for (const invalid of [null, {}, '', `CL2:${token}`, ` CL1:${token}`, `CL1:${token}\n`,
    `CL1:${token}=`, 'CL1:Synthetic Student Alpha', `CL1:${'B'.repeat(43)}`, 'https://example.test/qr']) {
    assert.equal(parseQrPayload(invalid), null);
  }
  assert.throws(() => formatQrPayload('Synthetic Student Alpha'));
});

test('Manila date conversion handles UTC day boundary and leap day', () => {
  assert.equal(toManilaMeetingDate('2026-12-02T15:59:59.999Z'), '2026-12-02');
  assert.equal(toManilaMeetingDate('2026-12-02T16:00:00.000Z'), '2026-12-03');
  assert.equal(toManilaMeetingDate('2028-02-28T16:00:00.000Z'), '2028-02-29');
  assert.throws(() => toManilaMeetingDate('2026-12-03'));
});

test('terminology, neutral greeting and sticker constants preserve requirements', () => {
  assert.equal(roleLabels.volunteer, 'Serving One');
  assert.equal(studentClassificationLabels.gospel_friend, 'Gospel Friend');
  assert.equal(getGreeting(), 'Grace to you!');
  assert.equal(getGreeting('brother'), 'Grace to you, Brother!');
  assert.equal(getGreeting('sister'), 'Grace to you, Sister!');
  assert.deepEqual(stickerSpecifications.default, { widthMm: 25, heightMm: 30, qrAreaMm: 25 });
  assert.equal(stickerSpecifications.minimumQuietZoneModules, 4);
});
