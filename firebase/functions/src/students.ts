import { createHash, randomBytes } from 'node:crypto';
import { FieldPath, FieldValue, type Firestore, type Query } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { classificationEventSchema, historyQuerySchema, normalizeStudentName, studentCommandSchema,
  studentPageSchema, studentQuerySchema, studentSchema, studentViewSchema, type Permission, type StudentView, type StudentCommand } from '@campuslife/shared';
import { authorize, type Principal } from './authorization';

function commandDigest(input: StudentCommand) {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

// A legacy draft can acquire the new field after the original response was lost.
// Match every original field with the same actor and device before replaying that receipt.
function matchesLegacyRegistration(input: StudentCommand, digest: unknown) {
  if (input.action !== 'register' || !input.student.brotherSister) return false;
  const student = { ...input.student };
  delete student.brotherSister;
  return commandDigest({ ...input, student }) === digest;
}

export async function studentCommand(db: Firestore, principal: Principal | undefined, raw: unknown, requiredPermission?: Permission) {
  const parsed = studentCommandSchema.safeParse(raw);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid student command.');
  const input = parsed.data;
  const permission: Permission = input.action === 'register' ? 'register_student' : input.action === 'edit' ? 'edit_student'
    : input.action === 'archive' ? 'archive_student' : 'change_student_classification';
  const base = `campuses/${input.campusId}`;
  const studentId = input.action === 'register' ? input.student.id : input.studentId;
  const digest = commandDigest(input);
  // Stable through transaction retries; never exposed in the public student DTO.
  const token = input.action === 'register' && input.qrToken ? input.qrToken : randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  return db.runTransaction(async tx => {
    await authorize(db, tx, principal, requiredPermission ?? permission, input.campusId);
    const campus = await tx.get(db.doc(base));
    if (campus.data()?.active !== true) throw new HttpsError('permission-denied', 'Campus is inactive.');
    const receiptRef = db.doc(`${base}/processed_sync_operations/${input.operationId}`);
    const receipt = await tx.get(receiptRef);
    const originDeviceId = input.action === 'register' ? input.originDeviceId : principal!.claims.deviceId;
    if (receipt.exists) {
      const value = receipt.data()!;
      if (value.actorUid !== principal!.uid || value.deviceId !== originDeviceId || (value.digest !== digest && !matchesLegacyRegistration(input, value.digest)))
        throw new HttpsError('already-exists', 'Operation identifier is already in use.');
      return { status: 'saved' as const, student: studentViewSchema.parse(value.result) };
    }
    if (input.action === 'register') {
      if (!input.student.brotherSister) throw new HttpsError('invalid-argument', 'Choose Brother or Sister for new students.');
      const origin = await tx.get(db.doc(`devices/${input.originDeviceId}`));
      // Current authorization permits submission; capture-device evidence alone grants nothing.
      if (origin.data()?.ownerUid !== principal!.uid) throw new HttpsError('permission-denied', 'Registration owner does not match.');
    }
    const studentRef = db.doc(`${base}/students/${studentId}`);
    const existing = await tx.get(studentRef);
    if (input.action === 'register' && existing.exists) throw new HttpsError('already-exists', 'Student identifier already exists.');
    if (input.action !== 'register' && !existing.exists) throw new HttpsError('not-found', 'Student not found.');
    const previous = existing.exists ? studentSchema.parse(Object.fromEntries(Object.entries(existing.data()!).filter(([key]) => key !== 'normalizedName'))) : null;
    if (input.action !== 'register' && previous!.version !== input.expectedVersion)
      throw new HttpsError('aborted', 'Student changed. Reload before editing.');
    if (input.action !== 'register' && !previous!.active) throw new HttpsError('failed-precondition', 'Student is archived.');
    if (input.action === 'register' || input.action === 'edit') {
      const name = normalizeStudentName(input.action === 'register' ? input.student.fullName : input.details.fullName);
      const matches = await tx.get(db.collection(`${base}/students`).where('normalizedName', '==', name).limit(12));
      const count = matches.docs.filter(d => d.id !== studentId).length;
      if (count && !input.acknowledgeDuplicate) return { status: 'duplicate' as const, matches: Math.min(count, 10), truncated: count > 10 };
    }
    const metadataRef = db.doc(`${base}/sync_metadata/current`);
    const metadata = await tx.get(metadataRef);
    if (input.action === 'register' && (await tx.get(db.doc(`qr_tokens/${tokenHash}`))).exists)
      throw new HttpsError('already-exists', 'Token reservation collision.');
    const now = new Date().toISOString();
    let record;
    if (input.action === 'register') record = studentSchema.parse({ ...input.student, qrToken: token, active: true, version: 1, createdAt: now, updatedAt: now });
    else {
      record = studentSchema.parse({ ...previous, ...(input.action === 'edit' ? input.details : {}),
        ...(input.action === 'edit' && !input.details.contactNumber ? { contactNumber: undefined } : {}),
        ...(input.action === 'classify' ? { classification: input.classification } : {}),
        active: input.action !== 'archive', version: previous!.version + 1, updatedAt: now });
      if (input.action === 'classify' && previous!.classification === input.classification)
        throw new HttpsError('failed-precondition', 'Classification is unchanged.');
    }
    const result = studentViewSchema.parse(Object.fromEntries(Object.entries(record).filter(([key, value]) => key !== 'qrToken' && value !== undefined)));
    const before: StudentView | null = previous ? studentViewSchema.parse(Object.fromEntries(Object.entries(previous).filter(([key]) => key !== 'qrToken'))) : null;
    const sequence = (metadata.data()?.lastSequence ?? 0) + 1;
    // Omit undefined values explicitly; omission clears a removed contact on replacement.
    tx.set(studentRef, { ...Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined)), normalizedName: normalizeStudentName(record.fullName) });
    if (input.action === 'register') tx.create(db.doc(`qr_tokens/${tokenHash}`), { studentId, campusId: input.campusId, revokedAt: null });
    if (input.action === 'register' || input.action === 'classify') {
      const event = classificationEventSchema.parse({ id: input.operationId, studentId, campusId: input.campusId,
        studentVersion: record.version,
        kind: input.action === 'register' ? 'registered' : 'changed', previousClassification: previous?.classification ?? null,
        classification: record.classification, effectiveAt: now, recordedAt: now, changedBy: principal!.uid,
        reason: input.action === 'register' ? 'Initial registration' : input.reason });
      tx.create(db.doc(`${studentRef.path}/classification_history/${input.operationId}`), event);
    }
    tx.create(db.doc(`${base}/audit_logs/${input.operationId}`), { action: `student_${input.action}`, source: requiredPermission === 'edit_student' && input.action === 'register' ? 'excel_import' : 'application', entityId: studentId,
      actorUid: principal!.uid, deviceId: principal!.claims.deviceId, originDeviceId,
      before, after: result, reason: 'reason' in input ? input.reason : null,
      observedAt: input.action === 'register' ? input.observedAt : null, recordedAt: FieldValue.serverTimestamp(), schemaVersion: 1 });
    tx.create(receiptRef, { actorUid: principal!.uid, deviceId: originDeviceId, digest,
      result: Object.fromEntries(Object.entries(result).filter(([, value]) => value !== undefined)), committedAt: FieldValue.serverTimestamp() });
    tx.create(db.doc(`${base}/sync_changes/${input.operationId}`), { sequence, entityPath: studentRef.path,
      version: record.version, tombstone: !record.active, committedAt: FieldValue.serverTimestamp(), schemaVersion: 1 });
    tx.set(metadataRef, { lastSequence: sequence, schemaVersion: 1 });
    return { status: 'saved' as const, student: result };
  });
}

const view = (data: Record<string, unknown>) => studentViewSchema.parse(Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'qrToken' && key !== 'normalizedName')));
export async function listStudents(db: Firestore, principal: Principal | undefined, raw: unknown) {
  const parsed = studentQuerySchema.safeParse(raw);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid student query.');
  const input = parsed.data;
  return db.runTransaction(async tx => {
    await authorize(db, tx, principal, 'view_students', input.campusId);
    if ((await tx.get(db.doc(`campuses/${input.campusId}`))).data()?.active !== true)
      throw new HttpsError('permission-denied', 'Campus is inactive.');
    let query: Query = db.collection(`campuses/${input.campusId}/students`).where('active', '==', input.active);
    if (input.classification) query = query.where('classification', '==', input.classification);
    // Firestore equality queries omit missing fields. Page the existing ordered query for legacy records.
    const includeUnspecified = input.brotherSister === 'unspecified';
    if (input.brotherSister && !includeUnspecified) query = query.where('brotherSister', '==', input.brotherSister);
    if (input.gradeLevel) query = query.where('gradeLevel', '==', input.gradeLevel);
    const prefix = input.prefix ? normalizeStudentName(input.prefix) : '';
    if (prefix) query = query.where('normalizedName', '>=', prefix).where('normalizedName', '<=', `${prefix}\uf8ff`);
    query = query.orderBy('normalizedName',input.direction).orderBy(FieldPath.documentId(),input.direction);
    if (input.cursor) query = query.startAfter(input.cursor.name, input.cursor.id);
    const page = await tx.get(query.limit(input.limit + 1));
    const rows = page.docs.slice(0, input.limit);
    const last = rows.at(-1);
    return studentPageSchema.parse({ students: rows.filter(d => !includeUnspecified || d.get('brotherSister') === undefined).map(d => view(d.data())), next: page.size > input.limit && last
      ? { name: last.data().normalizedName, id: last.id } : null });
  });
}
export async function classificationHistory(db: Firestore, principal: Principal | undefined, raw: unknown) {
  const parsed = historyQuerySchema.safeParse(raw);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid history query.');
  const input = parsed.data;
  return db.runTransaction(async tx => {
    await authorize(db, tx, principal, 'view_students', input.campusId);
    if ((await tx.get(db.doc(`campuses/${input.campusId}`))).data()?.active !== true)
      throw new HttpsError('permission-denied', 'Campus is inactive.');
    let query: Query = db.collection(`campuses/${input.campusId}/students/${input.studentId}/classification_history`)
      .orderBy('studentVersion', 'desc').orderBy(FieldPath.documentId(), 'desc');
    if (input.before) query = query.startAfter(input.before.version, input.before.id);
    const page = await tx.get(query.limit(26)); const rows = page.docs.slice(0, 25); const last = rows.at(-1);
    return { events: rows.map(d => classificationEventSchema.parse(d.data())),
      next: page.size > 25 && last ? { version: last.data().studentVersion, id: last.id } : null };
  });
}
