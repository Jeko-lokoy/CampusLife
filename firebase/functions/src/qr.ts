import { createHash, randomBytes } from 'node:crypto';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { qrBatchInputSchema, qrPrintRecordSchema, replaceQrSchema, studentSchema } from '@campuslife/shared';
import { authorize, type Principal } from './authorization';
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export async function getQrBatch(db: Firestore, principal: Principal | undefined, raw: unknown) {
  const input = qrBatchInputSchema.safeParse(raw);
  if (!input.success) throw new HttpsError('invalid-argument', 'Invalid print selection.');
  return db.runTransaction(async tx => {
    await authorize(db, tx, principal, 'generate_qr_stickers', input.data.campusId);
    const base = `campuses/${input.data.campusId}`;
    if ((await tx.get(db.doc(base))).data()?.active !== true) throw new HttpsError('permission-denied', 'Campus is inactive.');
    const documents = await tx.getAll(...input.data.studentIds.map(id => db.doc(`${base}/students/${id}`)));
    const records = documents.map(document => {
      const data = document.data();
      if (!data || data.active !== true) throw new HttpsError('failed-precondition', 'A selected student is unavailable.');
      return qrPrintRecordSchema.parse({ id: document.id, fullName: data.fullName, qrToken: data.qrToken, version: data.version });
    });
    const mappings = await tx.getAll(...records.map(record => db.doc(`qr_tokens/${hash(record.qrToken)}`)));
    for (let i = 0; i < records.length; i++) {
      const mapping = mappings[i].data();
      if (mapping?.studentId !== records[i].id || mapping.campusId !== input.data.campusId || mapping.revokedAt !== null)
        throw new HttpsError('failed-precondition', 'QR mapping is unavailable.');
    }
    return { records };
  });
}

export async function replaceQr(db: Firestore, principal: Principal | undefined, raw: unknown) {
  const parsed = replaceQrSchema.safeParse(raw);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid replacement.');
  const input = parsed.data; const base = `campuses/${input.campusId}`;
  const digest = hash(JSON.stringify(input)); const token = randomBytes(32).toString('base64url'); const newHash = hash(token);
  return db.runTransaction(async tx => {
    await authorize(db, tx, principal, 'replace_qr_token', input.campusId);
    if ((await tx.get(db.doc(base))).data()?.active !== true) throw new HttpsError('permission-denied', 'Campus is inactive.');
    const receiptRef = db.doc(`${base}/processed_sync_operations/${input.operationId}`);
    const receipt = await tx.get(receiptRef);
    if (receipt.exists) {
      const value = receipt.data()!;
      if (value.actorUid !== principal!.uid || value.deviceId !== principal!.claims.deviceId || value.digest !== digest)
        throw new HttpsError('already-exists', 'Operation identifier is in use.');
      return { replaced: true };
    }
    const ref = db.doc(`${base}/students/${input.studentId}`);
    const document = await tx.get(ref); const data = document.data();
    if (!data) throw new HttpsError('not-found', 'Student unavailable.');
    const student = studentSchema.parse(Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'normalizedName')));
    if (!student.active || student.version !== input.expectedVersion) throw new HttpsError('aborted', 'Reload the student before replacement.');
    const oldHash = hash(student.qrToken);
    const oldRef = db.doc(`qr_tokens/${oldHash}`); const nextRef = db.doc(`qr_tokens/${newHash}`);
    const [oldMapping, nextMapping, metadata] = await tx.getAll(oldRef, nextRef, db.doc(`${base}/sync_metadata/current`));
    if (oldMapping.data()?.studentId !== student.id || oldMapping.data()?.campusId !== input.campusId || oldMapping.data()?.revokedAt !== null || nextMapping.exists)
      throw new HttpsError('failed-precondition', 'QR mapping cannot be replaced.');
    const sequence = (metadata.data()?.lastSequence ?? 0) + 1; const now = new Date().toISOString();
    tx.update(ref, { qrToken: token, version: student.version + 1, updatedAt: now });
    tx.update(oldRef, { revokedAt: FieldValue.serverTimestamp(), replacedByHash: newHash });
    tx.create(nextRef, { studentId: student.id, campusId: input.campusId, revokedAt: null });
    tx.create(receiptRef, { actorUid: principal!.uid, deviceId: principal!.claims.deviceId, digest, result: { replaced: true }, committedAt: FieldValue.serverTimestamp() });
    tx.create(db.doc(`${base}/audit_logs/${input.operationId}`), { action: 'qr_replaced', entityId: student.id,
      actorUid: principal!.uid, deviceId: principal!.claims.deviceId, reason: input.reason,
      before: { tokenHash: oldHash, version: student.version }, after: { tokenHash: newHash, version: student.version + 1 }, recordedAt: FieldValue.serverTimestamp(), schemaVersion: 1 });
    tx.create(db.doc(`${base}/sync_changes/${input.operationId}`), { action: 'qr_replaced', sequence, entityPath: ref.path,
      revokedTokenHash: oldHash, version: student.version + 1, tombstone: false, committedAt: FieldValue.serverTimestamp(), schemaVersion: 1 });
    tx.set(db.doc(`${base}/sync_metadata/current`), { lastSequence: sequence, schemaVersion: 1 });
    return { replaced: true };
  });
}
